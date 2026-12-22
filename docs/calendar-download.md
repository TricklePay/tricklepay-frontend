# Calendar reminder download

The **Add to calendar** button on a stream page downloads an `.ics` file (iCalendar, RFC 5545) named `stream-<id>.ics`. It lets a recipient set a reminder for when the stream unlocks or ends. The file is built by `streamToIcs` in `lib/calendar.ts`.

## What the file contains

One calendar (`VCALENDAR`, version 2.0, `PRODID:-//TricklePay//Stream//EN`) with up to two events:

| Event | Included when | `SUMMARY` |
| --- | --- | --- |
| Cliff | the cliff time differs from the start time | `Stream #<id> (<token>): cliff unlocks` |
| End | always | `Stream #<id> (<token>): stream ends` |

Each event has these fields:

| Field | Value |
| --- | --- |
| `UID` | `tricklepay-stream-<id>-cliff@tricklepay` or `tricklepay-stream-<id>-end@tricklepay` |
| `DTSTAMP` | the moment the file was downloaded, in UTC |
| `DTSTART` | the cliff or end time, in UTC |
| `SUMMARY` | as in the table above. The token is shown the same way as in the app |

There is no end time, description or alarm. Lines are joined with CRLF and folded at 75 characters.

## UTC times

Every time is written in UTC (the `Z` form, such as `20261231T180000Z`). The reminder lands on the same instant in any calendar app, which then shows it in the viewer's own timezone.

## The UID

The UID is made from the stream id and the event kind, so it is stable: downloading the file again for the same stream gives the same UIDs. Most calendar apps treat an event with a known UID as the same event, which avoids duplicates on a second import. The upcoming withdrawals list uses the same builder and the same UID format, with one event per listed entry.

## Limits

- The file is a snapshot of the stream when it was downloaded. It is never updated if the stream changes.
- A cancelled stream keeps its original cliff and end events in a calendar that already has them. Cancelling does not remove or move them, so delete them by hand.
- Nothing subscribes to the stream, so the calendar app gets no later changes.

## Importing the file

- **Google Calendar:** open Settings, choose Import & export, pick the `.ics` file and select the calendar to add it to.
- **Apple Calendar:** choose File, Import and pick the file, or double click the file.
- **Outlook:** choose File, Open & Export, Import/Export and import an iCalendar (`.ics`) file. In Outlook on the web, use Add calendar, then Upload from file.
