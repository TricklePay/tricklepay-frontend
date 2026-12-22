# Print styles

Printing a stream page produces a plain, light record of the stream. The rules
are in the `@media print` block at the end of `app/globals.css`.

## What changes when printing

- **Light background, dark text**, whatever theme is on screen. The neutral
  colour ramp is re-pointed to its light values, the same ones as `:root.light`.
- **Hidden:** the header and navigation, the footer, alert banners, the skip
  link, and every `<button>` (back, share, copy, duplicate, add to calendar,
  withdraw, cancel, export, and so on).
- **Kept:** the stream id and status, the key figures (vested, locked,
  withdrawable, total), the progress bar, the schedule, the vesting projection
  and the event history.
- **External links** show their address after the text, because a link cannot
  be clicked on paper.

To hide something else when printing, add `data-print-hide` to it (or use a
`<button>`); no new CSS is needed.

## How to check it

1. Run the app (`npm run dev`) and open a stream page, for example
   `/streams/1`.
2. Print preview: `Ctrl + P` (`Cmd + P` on macOS). In browser dev tools you can
   also open the command menu and run "Emulate CSS media type: print".
3. Check that the page has a white background with dark text, with no header,
   footer or buttons.
4. Check that the stream id, status, amounts, schedule and event history are all
   still there and that the progress bar fill is visible.
5. Switch the app to the dark theme and repeat. The result should look the same.
