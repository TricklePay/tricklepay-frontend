# Content-Security-Policy

`middleware.ts` sets a `Content-Security-Policy` header on every page response.
It builds the policy per request with `buildCsp` in `lib/csp.ts`, because each
response carries a fresh nonce. `next.config.ts` still sets the static headers
`X-Frame-Options`, `Referrer-Policy` and `X-Content-Type-Options`. The wallet
signing flows the policy protects are not confined to one page, so it applies
to every route except static assets and prefetches.

## Nonce, theme script hash and `strict-dynamic`

In production `script-src` is `'self'`, a nonce, a hash and `'strict-dynamic'`:

- **Nonce.** The middleware creates a new random nonce for every request, puts it
  in the policy as `'nonce-<value>'` and passes it to Next.js in the `x-nonce`
  request header. Next.js stamps it on the scripts it renders, such as the
  hydration data. This makes every page dynamically rendered.
- **Theme script hash.** The theme bootstrap in `app/layout.tsx` must run before
  any bundle loads, so it cannot carry the per-request nonce. Instead the policy
  allows it by `'sha256-<hash>'`, the SHA-256 of `THEME_INIT_SCRIPT` in
  `lib/theme.ts`. The middleware computes the hash once and reuses it. Changing
  that script changes the hash automatically.
- **`strict-dynamic`.** Scripts loaded by an allowed script are trusted too, so
  the Next.js bundles it loads need no listing. Host sources and
  `'unsafe-inline'` are ignored by browsers that support it.

In development `script-src` is `'self' 'unsafe-inline' 'unsafe-eval'`, because
Fast Refresh evaluates updated modules and the dev overlay injects inline
scripts. Neither is sent in production.

## Directives

| Directive | Value | Why |
| --- | --- | --- |
| `default-src` | `'self'` | Anything not listed below can only load from the app's own origin. |
| `script-src` | Production: `'self'`, a per-request nonce, the theme script hash and `'strict-dynamic'`. Development: `'self' 'unsafe-inline' 'unsafe-eval'` | See the section above. No `'unsafe-inline'` is sent in production. |
| `style-src` | `'self' 'unsafe-inline'` | `components/progress-bar.tsx` sets its fill width through an inline `style` attribute, which `style-src` governs like a `<style>` tag. |
| `img-src` | `'self' data:` | Local images and inline data URIs. |
| `font-src` | `'self' data:` | Local fonts and inline data URIs. |
| `connect-src` | `'self'` plus the API and RPC origins | The app fetches the backend API and the Soroban RPC. See below. |
| `frame-src` | `'none'` | The app embeds no frames. |
| `frame-ancestors` | `'none'` | Stops the app being framed, so a cancel or withdraw button cannot be clickjacked. `X-Frame-Options: DENY` backs this up for older browsers. |
| `object-src` | `'none'` | No plugins. |
| `base-uri` | `'self'` | Blocks an injected `<base>` tag from redirecting relative URLs. |
| `form-action` | `'self'` | Forms can only submit to the app itself. |
| `upgrade-insecure-requests` | production only | A stray `http://` resource or API URL on an HTTPS deployment is upgraded to `https://` instead of being requested in clear text. Left out in development so `http://localhost` keeps working. |

## How the connect sources follow the environment

`connect-src` is built from the same variables the app reads at runtime, so a
deployment does not need the policy edited by hand:

- `NEXT_PUBLIC_API_URL`: its origin is added.
- `NEXT_PUBLIC_RPC_URL`: its origin is added.
- The public Soroban RPC defaults (`https://soroban-testnet.stellar.org` and
  `https://mainnet.sorobanrpc.com`) are always listed, so the app works when
  `NEXT_PUBLIC_RPC_URL` is unset.

An unset or malformed URL is skipped instead of throwing, because
`lib/csp.ts` is loaded by the middleware on every start. Duplicates are removed.

The origins are read when `lib/csp.ts` loads, so change the environment
variable and restart or rebuild to pick up a new origin.

## How to change it

1. To allow a new API or RPC host, set `NEXT_PUBLIC_API_URL` or
   `NEXT_PUBLIC_RPC_URL`. No code change is needed.
2. To allow another origin, for example a new service the app calls, add it to
   the `connectSrc` array in `lib/csp.ts`.
3. To change any other directive, edit the array returned by `buildCsp` in
   `lib/csp.ts` and explain the reason in a comment next to it.
4. Run the app and check the browser console for `Refused to ...` messages. A
   blocked request names the directive that blocked it.

If the app is embedded in another site, `frame-ancestors 'none'` and
`X-Frame-Options: DENY` must be relaxed together, otherwise browsers will
still refuse to frame it.

## Known compromises

- **`style-src 'unsafe-inline'`.** Needed for the progress bar's dynamic width.
  Path to remove it: drive the width with a CSS custom property set through a
  class or the CSSOM instead of an inline `style` attribute, or use a nonce.
- **Development `'unsafe-eval'`.** Only present outside production builds.
