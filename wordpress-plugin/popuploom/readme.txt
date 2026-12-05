=== PopupLoom Popup Builder Embeds ===
Contributors: shailu016
Tags: popup, popup builder, exit intent, lead capture, email signup
Requires at least: 6.0
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 1.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Add a PopupLoom popup to WordPress with one widget ID. No account connection, no tracking, no per-view fee.

== Description ==

This plugin prints the PopupLoom widget mount point and the hosted runtime in your site footer. You design the popup in the PopupLoom studio, save it, and paste the widget ID here. The popup configuration stays on PopupLoom, so changing the offer or design does not require editing the theme again.

**What it does**

* Adds one widget ID field under Settings > PopupLoom.
* Validates the ID against the PopupLoom format (starts with `wan_`).
* Loads `https://popuploom.com/embed/1.6.0/popuploom.js` in the site footer.
* Prints the mount element only when a valid ID is saved.

**What it does not do**

* It does not connect to your PopupLoom account or store an API key.
* It does not send email, SMS or notifications.
* It does not add WordPress tracking, cookies or analytics.
* It does not read cart, order or customer data.
* It does not bypass the popup's own targeting and frequency rules.

PopupLoom is free. There is no pageview cap and no paid upgrade inside the product. A free PopupLoom account is required to save a widget and get its ID.

== Installation ==

1. Upload the `popuploom` folder to `/wp-content/plugins/`, or install the ZIP through Plugins > Add New > Upload Plugin.
2. Activate the plugin.
3. Open Settings > PopupLoom.
4. Create and save a popup at https://popuploom.com/studio.html, then copy the widget ID from the Publish screen.
5. Paste the ID, save, and test the published site in a private window.

== Frequently Asked Questions ==

= Do I need a PopupLoom account? =

Yes. A free account is required to save a popup and get its widget ID. Designing and previewing as a guest does not issue install code.

= Will the popup appear in the WordPress editor? =

No. The runtime loads on the published site, not inside the editor or the block preview.

= Does it work with caching plugins? =

Usually, but purge the page cache after saving the ID. Some security or optimization plugins remove footer scripts; check the published page source if the popup does not appear.

= Can I show different popups on different pages? =

This plugin is intentionally one site-wide widget. For page-specific popups, use a Custom HTML block with the PopupLoom install code on that page, or use PopupLoom's own URL targeting on the saved widget.

= Is any visitor data sent to PopupLoom? =

The embedded runtime requests the saved popup configuration and records views and form submissions according to the popup's settings. See https://popuploom.com/privacy.html.

== Screenshots ==

1. The PopupLoom studio on popuploom.com, where you design the popup before pasting its widget ID into this plugin.
2. The PopupLoom lead inbox (sample rows), with CSV export and signed webhooks.

== Changelog ==

= 1.1.0 =

Loads PopupLoom popup release 1.6.0 instead of 1.1.0. Your widget ID and the saved popup, targeting and frequency settings carry over, but the popup looks and behaves differently, so check it on desktop and phone after updating.

* **Action may be needed: popup event names changed.** Window events are now `popuploom:view`, `popuploom:open`, `popuploom:close` and `popuploom:submit`, and `dataLayer` events are `popuploom_view`, `popuploom_open`, `popuploom_close` and `popuploom_submit`. The names sent before are no longer sent, so update any analytics trigger or script that listens for popup events.
* Custom code that uses a mount attribute or JavaScript object from before the product was named PopupLoom no longer works. Use `data-popuploom` and `window.PopupLoom`.
* Popups have a new design: spacing, type, buttons, badges and animations. Check any custom CSS that restyles them.
* Centred and full-screen popups now work as keyboard dialogs: focus moves into the popup when it opens, Tab stays inside it, and focus returns when it closes. Bars and slide-ins do not take focus.
* On screens up to 640px wide, bar popups hide the body text and keep the headline and button.
* If you have not set your own, the confirmation message is now "Thank you. Your response has been saved." with a check mark.
* Form fields use 16px text, copy-code and choice buttons work from the keyboard, and reduced-motion settings are respected.
* Purge your page cache after updating so visitors get the new release.

= 1.0.2 =
* Display name is now "PopupLoom Popup Builder Embeds"; the redundant "Free" is dropped from the name and the header.
* Contributors lists shailu016, the account that owns the submission.

= 1.0.1 =
* Match the text domain to the approved plugin slug.
* Enqueue the hosted runtime through the WordPress script API instead of printing a raw script tag.

= 1.0.0 =
* First release. Single widget ID, footer output, validation, settings link.

== Upgrade Notice ==

= 1.1.0 =
New popup design and keyboard behaviour. Popup event names are now popuploom:* and popuploom_*, so update any analytics trigger that listens for them, then check your popup on desktop and phone.
