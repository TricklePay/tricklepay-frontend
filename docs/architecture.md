# Architecture overview

How the pieces of the TricklePay frontend fit together: the browser app, the
Freighter wallet, the tricklepay-backend REST API and Soroban RPC. This page
is the map. Each detailed document is linked where it applies.

```mermaid
flowchart LR
    subgraph Browser
        UI["Pages and components<br/>(app/, components/)"]
        Hooks["Hooks<br/>use-stream-page, use-polling, use-accrual"]
        Api["lib/api.ts"]
        Contract["lib/contract*.ts"]
    end
    Wallet["Freighter wallet"]
    Backend["tricklepay-backend<br/>REST API"]
    RPC["Soroban RPC"]
    Chain[("Stellar network<br/>stream contract")]

    UI --> Hooks
    Hooks -->|"read path: GET, polled"| Api
    Api --> Backend
    Backend -.->|"indexes"| Chain
    UI -->|"write path: create, withdraw, cancel"| Contract
    Contract -->|"sign"| Wallet
    Contract -->|"simulate, send, poll"| RPC
    RPC --> Chain
```

## Read path

Stream lists and details come from the backend, not from the chain.

1. A page uses a hook such as `use-stream-page` or `use-stream-events`.
2. The hook calls `lib/api.ts`, which sends the request to the REST API with a
   deadline and a cancel signal. See [api-contract.md](api-contract.md) for the
   request and response shapes and [api-error-handling.md](api-error-handling.md)
   for how failures are shown.
3. Token symbols and decimals are read straight from the token contracts over
   Soroban RPC (`lib/contract-read.ts`) and cached. See [token-metadata.md](token-metadata.md).

## Polling

- The dashboard lists refresh every 15 seconds (`LIST_REFRESH_INTERVAL_MS` in
  `hooks/use-stream-page.ts`) through `hooks/use-polling.ts`, which pauses while
  the tab is hidden or the browser is offline and probes again when it comes back.
- Between fetches, balances advance in the browser from the same vesting maths
  as the contract, so no request is needed every second (`hooks/use-accrual.ts`).
- Slow or failing requests are described in [slow-network.md](slow-network.md).

## Write path

Create, withdraw and cancel go to the chain directly.

1. A form or action hook calls `invoke()` in `lib/contract-invoke.ts`.
2. The app checks that the wallet is on the expected network, builds the
   transaction and simulates it over Soroban RPC.
3. Freighter signs it. The app never holds a key.
4. The signed transaction is submitted and the app polls RPC until it confirms,
   or times out. A timeout does not mean failure; see [timeout-recovery.md](timeout-recovery.md).

The full sequence with every failure message is in
[transaction-write-path.md](transaction-write-path.md). Withdrawing from several
streams at once is covered in [withdraw-all.md](withdraw-all.md).

## Where to read next

| Topic | Document |
| --- | --- |
| Run it locally | [local-setup.md](local-setup.md) |
| Backend and contract versions that work together | [compatibility.md](compatibility.md) |
| Which origins the browser may call | [content-security-policy.md](content-security-policy.md) |
| What is stored in the browser | [persisted-client-state.md](persisted-client-state.md) |
| Component and hook rules | [component-conventions.md](component-conventions.md), [hook-conventions.md](hook-conventions.md) |
