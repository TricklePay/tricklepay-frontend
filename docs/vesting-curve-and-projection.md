# Vesting curve and projection calculator

The stream detail page draws a vesting curve (`components/vesting-curve.tsx`)
and offers a projection calculator (`components/vesting-projection.tsx`). Both
use the same schedule and the same arithmetic as the contract
(`lib/vesting.ts`), and both read the client's own clock and time zone.

## The curve

The points come from `vestingCurvePoints` in `lib/vesting-curve.ts`. The x axis
runs from one second before the start to the end time. The y axis runs from 0
to the stream total.

The curve always contains these anchor points:

| Point | Vested amount |
| --- | --- |
| start − 1 s | 0 |
| start | 0 |
| cliff − 1 s (only when there is a cliff) | 0 |
| cliff (only when there is a cliff) | the linear amount at that time |
| end | the full total |

Between the anchors, 60 evenly spaced points follow the linear schedule
`total × (time − start) / (end − start)`, rounded down to a whole base unit.

### The cliff step

A stream has a cliff when its cliff time is later than its start time. Nothing
vests before the cliff. At the cliff the curve jumps up to the linear amount
for that moment, so the cliff shows as a vertical step instead of a diagonal
line. The region between the start and the cliff is lightly shaded. A stream
whose cliff time equals its start time has no cliff and no shaded region.

### The now marker

The dashed vertical line labelled "now" marks the current time. It moves once
per second. It is drawn only while the current time is inside the chart's x
range, so it is hidden before the stream starts and after it ends.

## The projection calculator

The calculator takes a date and time and shows the vested and withdrawable
amounts at that moment (`projectVesting` in `lib/vesting-projection.ts`):

- Before the start or the cliff, vested is 0.
- At or after the end, vested is the full total.
- In between, vested follows the linear schedule.
- Withdrawable is vested minus what was already withdrawn, never below 0.

The context line tells you which of these cases applied.

## Time source and time zone

- **Time source.** The now marker uses the browser's clock (`Date.now()`
  through the `useNow` hook). It is not synchronised with the ledger or the
  server, so a wrong device clock moves the marker. The calculator does not
  read the clock at all: it only uses the date you type.
- **Time zone.** The date field is a `datetime-local` input, so the value is
  read as local time in the browser's time zone, then converted to Unix
  seconds. The dates on the curve axis and in the screen reader summary are
  also shown in the browser's locale and time zone. The schedule itself is
  stored as Unix seconds, so the same instant is used whatever the zone.

## Cancelled streams

A cancelled stream stops vesting when it is cancelled, so the vested amount is
frozen at that value:

- The curve is capped at the frozen vested amount instead of climbing to the
  total, and the screen reader summary says the stream was cancelled and
  vesting is frozen.
- The calculator never shows more than the frozen vested amount, and its
  context line says the stream was cancelled.
- The now marker still follows the clock.
