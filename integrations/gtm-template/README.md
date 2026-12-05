# PopupLoom Popup: Google Tag Manager template

A Google Tag Manager community template that loads a popup you designed in
[PopupLoom](https://popuploom.com/), the free popup builder with no pageview
limits.

## Use it

1. Design and save a popup in the [PopupLoom studio](https://popuploom.com/studio.html?tpl=blank).
2. On the **Publish** tab, copy the widget ID from the install code. It looks
   like `wan_1a2b3c4d…`.
3. In Google Tag Manager, add a tag of type **PopupLoom Popup**, paste the
   widget ID and pick a trigger, usually **All Pages** or the pages where the
   popup should run.
4. Preview, then publish the container.

Until the template is listed in the Community Template Gallery, you can import
`template.tpl` yourself: **Templates → Tag Templates → New → ⋮ → Import**.

Edits you save in PopupLoom go live without changing the tag. Several
PopupLoom tags can run on the same page.

**Imported the template before 5 December 2026?** Your copy still loads release
1.4.0. Import the new `template.tpl` over it, accept the changed script URL in
the template's permissions, then preview and publish the container. Release
1.6.0 makes centred and full-screen popups behave as keyboard dialogs (focus
moves into the popup, Tab stays inside, focus returns on close) and uses 16px
text in form fields.

## What it does

- Adds the widget ID to `window.POPUPLOOM_WIDGETS`.
- Loads `https://popuploom.com/embed/1.6.0/popuploom.js`, an immutable
  release with a published SHA-256 at `/embed/1.6.0/SHA256SUMS`.

The runtime then creates a mount point for each queued ID, fetches the
popup's live settings and shows it. Permissions requested: inject that one
script URL, and read and write the single global `POPUPLOOM_WIDGETS`.

Consent: the runtime keeps when the popup was last shown or closed, and a
view count, in the visitor's localStorage (no cookies), and sends view and
form-submission events to PopupLoom. Fire the tag
on the consent state your site requires.

## Links

- Guide: <https://popuploom.com/guides/google-tag-manager-popup.html>
- Security: <https://popuploom.com/security.html>
- Issues: open one in this repository.

Licensed under the Apache License 2.0.
