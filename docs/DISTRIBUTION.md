# Distribution assets

Everything here is zero-cost. Nothing is submitted automatically; the rows marked
**owner** need an account action that cannot be performed from the repository.

## WordPress plugin

Location: `wordpress-plugin/popuploom/`

| File | Purpose |
|---|---|
| `popuploom.php` | Settings page, ID validation, footer output, plugin action link |
| `readme.txt` | WordPress.org readme format, FAQ, changelog |
| `uninstall.php` | Deletes the single option; no other data is stored |

Build the upload ZIP:

```powershell
Compress-Archive -Path wordpress-plugin\popuploom -DestinationPath wordpress-plugin\popuploom-1.0.1.zip -Force
```

Status: **approved and live** (2026-11-24). Public page: <https://wordpress.org/plugins/popuploom>.
History: submitted 2026-11-12 as 1.0.1; pended 2026-11-17 (drop "Free" from the name, list the owner as
Contributor); 1.0.2 uploaded 2026-11-21; pended 2026-11-24 for an ownership check, cleared by adding the
DNS TXT record `wordpressorg-shailu016-verification` at the popuploom.com root (keep it in Cloudflare DNS);
approved the same day. Version 1.0.2 was committed to SVN (revision 3819647) in `trunk` and `tags/1.0.2`.
Version 1.1.0 (loads embed 1.6.0) was released on 2026-12-05 (revision 3845729) in `trunk` and `tags/1.1.0`.
To release a new version: bump `Version` and `Stable tag`, copy to `trunk`, `svn copy trunk tags/X.Y.Z`,
then commit with the SVN password from the WordPress.org profile (Account & Security). Never share it.

Plugin Check evidence: run against a local WordPress 7.1 + SQLite install with the
official Plugin Check plugin. Final result: **no errors found**. Two findings were
fixed before submission:

- raw `<script src>` output → `wp_enqueue_script()` on `wp_enqueue_scripts`;
- readme `Tested up to` updated to 7.1.

The initial slug was `popuploom-free-popup-builder-embeds`; that produced a
text-domain mismatch in the automated scan. The slug was changed to `popuploom`
(free), matching the text domain, and version 1.0.1 was uploaded for review.

Lint before shipping:

```powershell
php -l wordpress-plugin\popuploom\popuploom.php
php -l wordpress-plugin\popuploom\uninstall.php
```

Submission (owner): <https://wordpress.org/plugins/developers/add/>. Review is not
5 days; plan for weeks and expect revision requests. A plugin that only wraps a
hosted service is acceptable only if the readme is honest about the dependency,
the account requirement and the data flow. Do not add tracking, upsells or
undisclosed remote calls to speed up review.

Checklist before submitting:

- [ ] Plugin header, GPL license and `Requires PHP` are correct.
- [ ] No `wp_remote_*` calls, no phone-home, no hidden option writes.
- [ ] Widget ID is validated on save and escaped on output.
- [ ] Readme discloses that a free PopupLoom account is required.
- [ ] Readme privacy section links `/privacy.html`.
- [ ] ZIP contains one top-level `popuploom/` folder.
- [ ] Tested on a clean WordPress install with a default theme.
- [ ] Uninstall removes the option.

## Embed helper package

Location in this repository: `integrations/popuploom-embed/`  
Public repository: <https://github.com/Shailu016/popuploom-embed> (MIT)

Dependency-free ESM helper plus React, Vue and Astro wrappers. Tests:
`npm test --prefix integrations/popuploom-embed`.

The public repository was created on 2026-11-12. The copy inside this private
repository is the source of truth for review; keep the two in sync when the
helper changes:

```powershell
$tmp = Join-Path $env:TEMP "opencode\popuploom-embed"
Copy-Item -Recurse -Force integrations\popuploom-embed\* $tmp
Push-Location $tmp
git add .
git commit -m "Sync embed helpers"
git push
Pop-Location
```

Published on npm as <https://www.npmjs.com/package/popuploom-embed>; 1.0.2
(loads embed 1.6.0) was released on 2026-12-05. To release: bump `version` in
`package.json`, run the tests, run `npm publish` from
`integrations/popuploom-embed` (the owner approves it in the browser), then sync
the public repository.

## Tag Manager template

Location in this repository: `integrations/gtm-template/`  
Public repository: <https://github.com/Shailu016/popuploom-gtm-template> (Apache 2.0)

Imported into a container by hand; not listed in the Community Template Gallery.
It loads embed 1.6.0 since 2026-12-05. To release: change `template.tpl` in the
public repository, commit, then add that commit's sha to `metadata.yaml` in a
second commit, and copy both files back here. Containers keep their imported copy
until the owner imports the new one.

## Optional brand credit

Studio: **Design → “Popup by PopupLoom” credit** (off by default).

- Runtime key: `credit: true` in the saved config.
- Renders one small link under the popup content, with
  `utm_source=popuploom-widget&utm_medium=badge&utm_campaign=embed`.
- No forced branding, no paid removal, no effect on targeting.
- It is a **referral channel, not an SEO backlink**: the link is injected by
  JavaScript and search engines generally do not count it as a link.

Measurement: Cloudflare's free analytics shows referral hosts, not campaign
parameters. To measure badge clicks you need either a first-party redirect
endpoint with a counter or an analytics tool that reads UTM parameters. That is a
deliberate later decision, not part of this change.
