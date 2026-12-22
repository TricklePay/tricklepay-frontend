# Wallet session: restore, watcher and disconnect

The wallet session is owned by `WalletProvider` in `components/wallet-provider.tsx`. It is mounted once in the root layout and read anywhere with `useWallet()`. It exposes `address`, `network`, `connecting`, `error`, `connect()` and `disconnect()`.

## Restore on load

On mount the provider tries to restore a session without prompting. Nothing is shown to the user, and every failure leaves the app disconnected.

1. If the disconnect flag is set (see [Disconnect](#disconnect)), stop. Freighter is not read at all.
2. `isConnected()`: stop if Freighter is not installed or not reachable.
3. `isAllowed()`: stop if the user has not authorized this app in Freighter.
4. `getAddress()`: stop on an error or an empty address.
5. `getNetwork()`: the network is stored when this call succeeds. If it fails, the address is still stored and the network stays `null`.

Restore runs once per page load. It never calls `requestAccess()`, so it never opens a Freighter popup.

## The 3 second watcher

While a session is open (`address` is not `null`), the provider starts a `WatchWalletChanges` watcher from `@stellar/freighter-api` with an interval of `WALLET_WATCH_INTERVAL_MS`, which is 3000 ms. Freighter emits no events, so polling is the only way to notice a switch.

- Each tick reports the current address and network. When the address is present it replaces the stored address, and a present network replaces the stored network (normalized to lowercase). This is how an account or network switch in Freighter reaches every component without a reload.
- A tick with an error or an empty address is ignored. It is not treated as a switch.
- The watcher is stopped when the session ends or the address changes, and it is started again for the new address.
- No watcher runs while the app is disconnected, so a switch made in Freighter after an in-app disconnect is not followed.

## What is read from Freighter, and when

| Call | When | Used for |
| --- | --- | --- |
| `isConnected()` | restore, `connect()` | whether Freighter is installed |
| `isAllowed()` | restore | whether this app is already authorized |
| `getAddress()` | restore | the address to restore |
| `requestAccess()` | `connect()` only | prompts the user to authorize and returns the address |
| `getNetwork()` | restore, `connect()` | the network name |
| watcher (address and network) | every 3 seconds while connected | following account and network switches |

## Locked wallet

- **Restore:** a locked wallet returns no address, so restore stops and the app stays disconnected. There is no error message. The user connects once the wallet is unlocked.
- **Watcher:** a locked wallet reports an empty address, which is ignored. The app keeps the last known address until the watcher reports a new one.
- **Connect:** if `requestAccess()` returns an error or no address, `error` is set to "Wallet access was denied." and the app stays disconnected.

## Disconnect

`disconnect()` ends the session inside the app only.

It does:

- set `address`, `network` and `error` to `null`, which updates every consumer at once,
- write the `tricklepay:wallet-disconnected` flag to `localStorage`, so the next page load does not restore the session,
- stop the watcher, because the session is no longer open.

It does not:

- revoke the app's authorization in Freighter,
- lock Freighter or sign the user out of it,
- clear any other data stored by the app.

An explicit `connect()` that succeeds removes the flag. If `localStorage` is unavailable the flag cannot be read or written, so restore is allowed on the next load.
