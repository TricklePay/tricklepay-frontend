# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Calendar download for a stream's cliff and end dates.
- Opt-in browser notification when a withdrawal is available.
- CSV export of a stream's event history.
- Account-wide stream counts on the dashboard.
- Open a stream by its id from the dashboard.
- Address labels kept in this browser, also matched by the dashboard search.
- Token filter on the dashboard.
- Withdraw all action, with a retry for failed streams and a warning before leaving.
- Upcoming withdrawals list with one calendar download.
- Button to clear the data stored in this browser.
- Error digest on the error page.

### Changed

- Scripts are limited with a nonce, and Permissions-Policy and HSTS headers are sent.
- Rate limited responses explain how long to wait.

### Fixed

- Amounts use the token's decimals in the CSV export, projection, vesting curve and withdrawal field.
- Projections and the vesting curve stop at the frozen amount of a cancelled stream.
- An in-app disconnect survives a reload.
- The stream Back button falls back to the dashboard.
- The dashboard keeps refreshing beyond 100 loaded streams.
- Focus moves into the mobile menu and the cancel dialog.

## [0.1.0] - 2026-06-18

### Added

- Initial Next.js client: wallet connection via Freighter, incoming/outgoing
  stream lists with card and table views, stream creation, withdrawal, and
  cancellation flows, and real-time balance accrual.
