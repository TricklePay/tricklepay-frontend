# Dashboard URL parameters

The dashboard keeps its view in the URL so a view survives a reload and can be shared as a link. The parameters are read in `app/page.tsx` with `useSearchParams()`.

## Parameters

| Parameter | Accepted values | Meaning |
| --- | --- | --- |
| `filter` | `streaming`, `pending`, `completed`, `cancelled` | Shows only streams with that status. No parameter means **All**. |
| `sort` | `end-soonest`, `amount-largest`, `progress-most-complete` | Orders the rows on screen. No parameter means the default order (the backend's, id descending). |
| `token` | a token contract id (`C...`) | Shows only streams of that token. No parameter means all tokens. |

Examples:

```text
/?filter=streaming
/?filter=completed&sort=amount-largest
/?filter=pending&token=CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM
```

The sort labels are **Ending soonest**, **Amount: largest first** and **Progress: most complete first**. Values are matched exactly, so `filter=Streaming` is not recognised.

## Unknown values

- An unknown `filter` falls back to **All**.
- An unknown `sort` falls back to the default order.
- A `token` value is not validated. A contract id with no loaded streams stays selected and matches no streams, so the lists come up empty.

Choosing **All**, the default order or **All tokens** removes the parameter instead of writing a value. Changing one parameter keeps the others. The URL is updated with `router.replace`, so it adds no browser history entries and does not scroll the page.

## What is not in the URL

- **Search.** The search box text lives in component state only. It is lost on reload and is not part of a shared link. See [dashboard-search.md](dashboard-search.md).
- **Page size.** The streams-per-page choice (10, 25, 50 or 100) is stored in `localStorage` under `tricklepay-page-size`, per browser. It is not part of a shared link either.

The filter and sort apply only to the rows already loaded, not to the whole account. See [persisted-client-state.md](persisted-client-state.md) for what else the client keeps in the browser.
