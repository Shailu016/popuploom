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
  Older install snippets point here.
- `1.3.0/popuploom.js` - released 2026-12-04, adds `window.POPUPLOOM_WIDGETS`
  for sandboxed tag managers (sha256
  6027944846007e2265c1094b7e8cf58399daf6a65910b6b8b66c68bc989ef083).
- `1.4.0/popuploom.js` - released 2026-12-04, also mounts queued ids when an
  older copy is already on the page (sha256
  6e2a88dbd7772f327cb9fa1e301d51e7cf0d2adbce0194ca833a42ad2d6e7d03).
- `1.5.0/popuploom.js` - released 2026-12-04, adds `window.PopupLoom.unmount(node)` so an app
  can take a popup down again (sha256
  35c76ac3e3a5bb28899845e56b9062c8f64a322e7ab6aecfeb6f3f605c346070).
- `1.6.0/popuploom.js` - released 2026-12-05. The npm, WordPress and Tag
  Manager packages load it. Centred
  and full-screen popups behave as modal dialogs (focus moves in, Tab stays
  inside, focus returns on close); form inputs are 16px (sha256
  c5534a7032d20ab3e362d6ce6db0f7e510e43d08bb78846438e680dc3dbdf514).
- `1.7.0/popuploom.js` - released 2026-12-11. Older install snippets point here.
  Built-in texts in nine languages chosen from the popup or page language, owner
  overrides, and right-to-left layout (sha256
  21da94f93bd27f6445b40368fc5502984eccd557f8bf55c0ca07751b8b69de49).
- `1.8.0/popuploom.js` - current, and what install snippets point at. A centred
  or full-screen popup with an age question closes only when it is answered,
  scrolls when it is taller than the screen, and its frequency counts from the
  answer (sha256
  a3308efb8cf9233546157db65d4ec75161bb0034ff48ab9e3deb12784edbf847).
  `popuploom.js` must match it, or the build fails.
