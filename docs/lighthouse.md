# Lighthouse check

The `lighthouse` job in [`ci.yml`](../.github/workflows/ci.yml) runs Lighthouse
against a production build that serves mock data, so no backend or wallet is
needed.

## What is measured

The dashboard (`/`) and the create page (`/create`), with a desktop profile.
The run is configured in
[`.github/lighthouse/config.json`](../.github/lighthouse/config.json).

## Thresholds

[`.github/lighthouse/check-lighthouse.mjs`](../.github/lighthouse/check-lighthouse.mjs)
holds them in `CATEGORY_FLOORS`:

| Category | Minimum score |
| --- | --- |
| Accessibility | 90 |
| Best practices | 90 |
| Performance | 50 |

These audits (`REQUIRED_AUDITS`) must also pass or not apply:
`color-contrast`, `label`, `button-name`, `link-name`, `image-alt`,
`html-has-lang` and `document-title`.

## Running it locally

You need Chrome installed. In a POSIX shell, build and start the app:

```bash
npm ci --ignore-scripts
NEXT_PUBLIC_MOCK_API=true \
NEXT_PUBLIC_NETWORK=testnet \
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8000/soroban/rpc \
NEXT_PUBLIC_CONTRACT_ID=CA3D5KRYM6CB7OWQ6TWYRR3Z4T7GNZLKERYNZGGA5SOAOPIFY6YQGAXE \
npm run build
npm run start -- --port 3000
```

Then, in a second terminal:

```bash
mkdir -p lighthouse-reports
npx --yes lighthouse@13.6.0 http://127.0.0.1:3000/ \
  --config-path=.github/lighthouse/config.json \
  --output=json --output=html \
  --output-path=lighthouse-reports/dashboard \
  --chrome-flags="--headless=new"
npx --yes lighthouse@13.6.0 http://127.0.0.1:3000/create \
  --config-path=.github/lighthouse/config.json \
  --output=json --output=html \
  --output-path=lighthouse-reports/create \
  --chrome-flags="--headless=new"
node .github/lighthouse/check-lighthouse.mjs
```

## Reading the uploaded report

Each CI run uploads a `lighthouse-reports` artifact, kept for 14 days. Download
it from the run page, unzip it and open `dashboard.report.html` or
`create.report.html` in a browser. Start with the category that scored below its
minimum; its failing audits are listed first, each with the affected elements
and a link to guidance. The check's own output names the page, the category or
audit, and the score.
