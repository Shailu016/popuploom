# Frozen embed releases

Each folder holds the exact runtime bytes published at `/embed/<version>/`.
A published version is immutable: customers may pin it with SRI or verify it
against `SHA256SUMS`, and browsers cache it for a year. Never edit these files.
A new runtime ships as a new version directory built from `popuploom.js`
(see `scripts/build-cf.cjs`).

- `1.1.0/popuploom.js` - byte-identical to the live release on 2026-11-18
  (sha256 d452116065ed9181726309d96306665ae1d6c95dce9bffe5ea22922ab6e50ac5).
- `1.2.0/popuploom.js` - byte-identical to the live release on 2026-12-04
  (sha256 8175fdf518edf03fc53281fa10769f55f30e229dde65b300922a577d024c8446).
  Install snippets still point here.
- `1.3.0/popuploom.js` - released 2026-12-04, adds `window.POPUPLOOM_WIDGETS`
  for sandboxed tag managers (sha256
  6027944846007e2265c1094b7e8cf58399daf6a65910b6b8b66c68bc989ef083).
- `1.5.0/popuploom.js` - current. Adds `window.PopupLoom.unmount(node)` so an app
  can take a popup down again (sha256
  35c76ac3e3a5bb28899845e56b9062c8f64a322e7ab6aecfeb6f3f605c346070).
- `1.4.0/popuploom.js` - Also mounts queued ids when an older copy is
  already on the page. `popuploom.js` must match it, or the build fails.
