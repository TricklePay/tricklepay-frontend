# Upcoming withdrawals

The dashboard shows a collapsed "Upcoming withdrawals, next 30 days" list above the stream sections. It lists the next cliffs and ends of your incoming streams, with the amount you could withdraw at each date.

## The window

- The window is the next 30 days from now (`TIMELINE_DAYS` in `lib/withdrawal-timeline.ts`).
- An entry whose time has already passed, or is more than 30 days away, is left out.
- Entries are sorted earliest first.

## Which streams are included

- Only incoming streams, where the connected wallet is the recipient. Outgoing streams are never listed.
- Only streams that are `pending` or `streaming`. Completed and cancelled streams do not appear.
- A stream adds up to two entries: a **Cliff** (only when its cliff time differs from its start time) and an **Ends** entry.
- Only streams already loaded on the dashboard are considered, so streams behind **Load more** are not listed until they are loaded.

## How amounts are projected

Each entry shows the projected withdrawable amount at that date. It comes from `projectVesting` in `lib/vesting-projection.ts`, the same vesting math the stream page projection uses:

- Nothing has vested before the start or the cliff.
- The amount vests linearly between the start and the end, and is the full amount after the end.
- The withdrawable amount is the vested amount minus what has already been withdrawn, so withdrawing before that date lowers the figure the next time the list is built.

## When a stream is cancelled

A cancelled stream has the status `cancelled`, so it drops out of the list once the dashboard loads its new status. A cancelled stream is also never projected above the amount that had vested when it was cancelled.

## Calendar export

The **Download as calendar (.ics)** button under the list saves every listed entry in one calendar file, using the same builder as the **Add to calendar** button on the stream page.
