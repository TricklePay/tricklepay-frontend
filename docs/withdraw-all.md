# Withdraw all

The dashboard can withdraw from several incoming streams in one go. It is a
queue: one wallet-signed transaction per stream, run one after another. This
document explains when the control appears, what each outcome means, and why
only one transaction runs at a time.

The code is `components/withdraw-all.tsx`, with the selection and totals in
`lib/withdraw-all.ts`.

## When the control appears

The "Withdraw all available (N)" button is shown on the dashboard when the
connected wallet is the recipient of at least one stream that is `streaming`
and has a withdrawable amount above zero (`withdrawableStreams`). With nothing
to withdraw, the control is not rendered.

Selecting the button opens a list of those streams with the amount for each and
the total per token. Nothing is sent until you press **Start**.

## What each outcome means

Each stream in the list shows one status:

| Status | Meaning |
| --- | --- |
| `queued` | Waiting for its turn. |
| `running` | Its withdrawal is being prepared, signed or confirmed. The wallet asks you to sign it. |
| `done` | The withdrawal was confirmed on-chain. |
| `skipped` | You pressed **Cancel queue** before this stream's turn. |
| `failed` | The transaction was rejected or did not confirm. The reason is shown next to it. |

A failed stream does not stop the rest of the queue. The next stream still runs.

**Cancel queue** takes effect between streams. The withdrawal already in
progress is not recalled, and every stream after it is marked `skipped`.

**Retry failed** queues only the failed streams that still have something to
withdraw. A failure caused by a confirmation timeout may have gone through, so
the app asks you to check the stream before it queues that one again. See
[timeout-recovery.md](timeout-recovery.md) for how to check.

**Close** clears the list once nothing is running.

## Why one runs at a time

Only one contract invocation can be in flight at once (`lib/contract-guard.ts`),
so a second withdrawal started while one is pending is refused instead of
double-submitted. Each withdrawal also needs its own signature from the wallet,
and transactions from one account use its sequence numbers in order, so
running them in parallel would collide. The queue therefore waits for each
stream to finish, whether it ends in `done` or `failed`, before it starts the
next.

## Related documentation

- [timeout-recovery.md](timeout-recovery.md): recovering a withdrawal whose confirmation timed out.
- [transaction-write-path.md](transaction-write-path.md): what happens inside each withdrawal.
