# Dashboard refresh schedule and failure handling

The incoming and outgoing lists each call `useStreamPage` in `hooks/use-stream-page.ts`, so each list refreshes and fails on its own.

## Constants

| Constant | Value | Purpose |
| --- | --- | --- |
| `LIST_REFRESH_INTERVAL_MS` | `15_000` | Delay between background refreshes. |
| `FIRST_PAGE_MAX_ATTEMPTS` | `2` | Tries for the first page: the first request plus one retry. |
| `FIRST_PAGE_RETRY_DELAY_MS` | `500` | Wait before that retry. |
| `CONSECUTIVE_REFRESH_FAILURES_THRESHOLD` | `3` | Failed background refreshes in a row before the warning shows. Exported. |
| `PAGE_SIZE` | `25` | Default rows per request. Exported. The dashboard passes the size the user picked. |

## What triggers a refresh

| Trigger | Behaviour |
| --- | --- |
| Opening the dashboard, connecting or switching wallet, changing the page size | Loads the first page from scratch and shows the loading state. |
| Every 15 seconds | A quiet background refresh. The next one is scheduled when the last one finishes, so the gap is 15 seconds after completion. |
| The window gaining focus | One background refresh now. |
| The tab becoming visible again | One background refresh now. |
| The **Refresh** or **Retry** button | Reloads from the first page and shows errors. |

A background refresh is skipped, and the timer re-armed, while the tab is hidden, while the first page is still loading, and while a `Retry-After` delay from the backend has not passed. After a response with `Retry-After`, refreshes wait for at least that long.

A background refresh asks for as many rows as are on screen (never fewer than the page size, never more than `MAX_PAGE_SIZE`), so a list the user has extended with **Load more** keeps its length.

## First page retry

If the first page fails, the hook waits `FIRST_PAGE_RETRY_DELAY_MS` (or the `Retry-After` delay if that is longer) and tries once more. Most failures are a single dropped request, so nothing is shown for the first failure. If the second attempt also fails, the list shows the error, the request id when there is one, and a **Retry** button. A cancelled request is not a failure.

## Failed background refreshes

A failed background refresh is silent: the rows already on screen stay. Each failure adds one to `consecutiveRefreshFailures`. When the count reaches `CONSECUTIVE_REFRESH_FAILURES_THRESHOLD` (3), `refreshWarning` becomes "Data may be out of date." and the list shows it as a status message with a **Retry** button. It is not shown while a first-page or load-more error is shown.

Any successful fetch (first page, background refresh or load more) resets the count and clears the warning, and so does a manual refresh. The "Updated ... ago" label is not reset by a failure, so it shows how old the data on screen is.
