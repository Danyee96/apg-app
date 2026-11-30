# APG App

This folder is the standalone project. Copy the whole folder to move the app, including your login, customers, goods, vouchers and historical ledger data. It does not need any other folder in APG.

## GitHub source checkout

The GitHub repository contains application code and documentation. The working database, administrator login, customer records, ledger data, backups and deployment ZIPs are excluded from Git.

After cloning, securely copy the current `storage/app.sqlite` from your existing installation into `storage/` before starting. A source checkout alone cannot run the populated app. `schema.sql` is a reference and does not rebuild the recovered data. Keep database copies and data-inclusive upload packages private.

## Start locally

Double-click **Start.command**, or run:

```sh
php -S 127.0.0.1:8890 -t public
```

Open http://127.0.0.1:8890 and use your existing login. PHP 8.2+ with PDO SQLite, mbstring and sessions is required. Keep the server terminal open while using the app.

## Included files

- `public/` — the browser interface, API and public web-server settings.
- `bootstrap.php` — database connection and application helpers.
- `storage/app.sqlite` — the complete working database, login and all recovered historical records. This is required; do not omit it when moving the app.
- `storage/data-manifest.json` — source-table counts and verification information.
- `storage/.htaccess` — additional protection for private storage.
- `schema.sql` — database schema for development reference. Do not use it to replace the populated database.
- `Start.command` — macOS local launcher.
- `create_upload_package.py` — creates a consistent data-inclusive ZIP in this folder’s `releases/` directory. Requires Python 3 only when packaging.

No Oracle installation, source RAR backups, reference photos, viewer, migration files or external data files are needed. Historical tables already inside app.sqlite are retained because the app uses them for ledgers, account groups and the imported-data browser.

## Prepare an upload

Run `python3 create_upload_package.py`. The ZIP includes deployment instructions. Only the contents of `public/` belong in the public document root. Keep `bootstrap.php` and `storage/` one directory above it. PHP must have write access to private storage. Use HTTPS and verify hosting supports PDO SQLite.

On later code updates, do not overwrite a live database with an older local copy; doing so loses records entered on the live site. Copy or back up the latest database consistently before moving it. Hostinger deployment is not yet verified.

## Current scope

This is a functional review app. Goods and deliveries do not yet create automatic accounting vouchers. Five Financial Reports cards are explicitly awaiting implementation. Historical balances still require reconciliation; older Urdu font text may require conversion. All 21 recovered tables and 705,476 original ledger entries remain in the database, including incomplete source records accessible through Workspace settings → Browse imported backup.

## Hostinger GitHub deployment

The recommended document root is `public/`. If Hostinger publishes the entire repository into `public_html/`, the root `.htaccess` routes the domain to the public app and denies access to all other project paths. Redeploy the latest `main` commit after adding this file. PHP must support Apache-compatible rewrite rules, PDO SQLite, mbstring and sessions.

GitHub intentionally does not contain the working database. For the first deployment, use Hostinger File Manager or SFTP to securely upload your current local `storage/app.sqlite` to the deployed `storage/` directory. If the repository is in `public_html/`, this is `public_html/storage/app.sqlite`; the root and storage access rules deny web access to it. Prefer private storage outside the document root when your hosting configuration allows it, using `APG_STORAGE` to point PHP to that directory. Ensure PHP can write to the database and its directory. Never commit the database to this public repository.

After deployment, open the domain and sign in with the existing login. A 403 at the domain with a working `/public/` page indicates the wrong document root or missing root rewrite configuration. An API 500 after the page loads requires checking PHP error logs: a missing database, SQLite support or storage permissions are possible causes. Keep the existing live database on subsequent code deployments.

## Workspace upgrade — November 2026

The redesigned interface includes a daily dashboard with actual seven-day goods movement, a station delivery queue, task and customer-ledger search (`Ctrl+K`, or `Command+Shift+K` on Mac Chrome; `Command+K` is also supported where the browser does not intercept it), responsive navigation, improved entry forms and login, and safeguards for unsaved dialog changes. Global `Alt/Option+H`, `Alt/Option+I`, `Alt/Option+D`, `Alt/Option+E`, `Alt/Option+B`, and `Alt/Option+C` shortcuts open Home, Incoming goods, Delivery goods, Daily expense, Bookings, and the Cash In Hand Cash Book. Dashboard dates now default to today in Asia/Karachi. Large lists keep their own horizontal scrolling on mobile.

Financial Reports now includes calculated Trial Balance and Customer Balances, Day Book accounting lines, original/new Journal lines, and new-app Voucher lines. These support dates, search, pagination, account-ledger drill-down, current-page printing and CSV export. Totals cover all matching results. Historical balances still require reconciliation; undated and unassigned legacy entries cannot form complete dated account balances. The remaining five dedicated reports are marked awaiting implementation.

This release keeps PHP/SQLite and the existing data format. No database migration, replacement upload or frontend build is needed. Deploy the latest code from `main` and preserve your existing `storage/app.sqlite`. Versioned asset URLs ensure browsers load the matching interface files. The application and database support current PHP hosting; a future Laravel/MySQL migration should be planned and verified separately.

### Verification

Run `python3 tests/integration.py` with PHP and the private database available. It creates a consistent temporary database copy, substitutes an isolated test login, starts a temporary local PHP server, exercises financial totals, ledger postings, access controls, search, pagination and deployment errors, then removes the copy. It does not change the working database. A browser is not needed for this test.

## Users, roles and profiles

Your original account remains the protected **Super admin**, with the same username and password. Open **My profile** to add a photo, full name, job title, email, phone and bio, or change your password. Photos are cropped and re-encoded as 256px JPEGs, stored privately inside the database; PHP GD is required for photo changes.

Open **Users & permissions → Add user** to create staff logins. Manager, Accountant, Operations, Viewer and Custom are starting presets; the individually checked permissions determine actual access. Eighteen controls cover dashboard summaries, incoming goods, bookings, deliveries, customers, vouchers, ledgers, account creation, financial reports, settings/audit, stations, backups and imported data. Creation permissions also grant their required viewing permissions. Only the super admin can create users, change access, deactivate accounts or reset another user's password. The protected super admin cannot be disabled, demoted or reset through user management.

Permissions are enforced in the API on every request. Restricted dashboards and lookup responses avoid disclosing unassigned business data. Permission revocation applies immediately; deactivation and password resets invalidate existing sessions. Users can edit their own profile and change their password with the current password, but cannot alter their own role or permissions. Access and profile changes are audited. Usernames remain stable so audit identities do not drift. Concurrent user-management edits use version checks.

On the first request after deployment, an idempotent transaction adds the profile/access columns to the existing `users` table and marks the original account as super admin. It preserves its password hash and supports its existing session. **Keep the live database; do not upload a replacement.** Deploy `access.php` alongside `bootstrap.php` and the `public/` files. A consistent private server backup should be retained before deployment. The upload packager includes the new access module.

Run `python3 tests/access.py` for isolated user-lifecycle and authorization checks, in addition to `python3 tests/integration.py` for accounting/report regressions. Both use disposable database copies and local HTTP servers; neither changes the working database.

## Personal navigation home

Navigation now appears above Dashboard and opens first after sign-in. It brings all permitted workspace tabs and quick actions into one searchable directory. The welcome area uses the signed-in profile name/photo, role, the current date, and a morning/afternoon/evening greeting in Asia/Karachi. Press `/` on this page to focus its search. Dashboard remains available as its own tab, and existing role restrictions apply throughout.

## Thermal slip printing

All existing print buttons now open a thermal preview. Delivery receipts, incoming/booking bilties, shipment sheets, receipt/payment/journal vouchers, account ledgers, financial reports and the chart of accounts use black-and-white receipt layouts with stacked details, dashed separators and clear totals. Wide desktop tables are never sent to the printer.

Choose **80 mm** (72 mm print area) or **58 mm** (48 mm print area), then **Print slip**. The paper choice is remembered in that browser. In the system print dialog select your thermal printer and matching paper width, use 100% scale and no margins, and disable browser headers/footers. The app cannot select a hardware printer or change its driver settings automatically. Long records flow onto additional slip pages, with generated page lengths capped at 500 mm. Paper width and usable area can still depend on the actual printer driver.

Ledger/report and paginated register slips explicitly identify the current-page record range. Their period totals still cover all matching records, as labelled. Goods and delivery slips preserve existing financial rules; printing creates no business records or accounting postings. Ordinary browser printing also uses the thermal layout and excludes editable forms. Photos, passwords and form fields are not part of the slip layouts.

`tests/printing.py` starts a disposable database/server and runs browser/PDF checks. With Playwright and a Chromium browser available, set `PLAYWRIGHT_MODULE` to your Playwright module path and, if needed, `CHROME_PATH` to the browser executable, then run `python3 tests/printing.py`. The test generates PDFs without submitting physical print jobs and verifies the 58/80 mm page widths. Set `APG_PRINT_OUTPUT` to a private temporary directory if you want to retain its PDF/screenshot artifacts; by default they are cleaned up with the test database. Physical hardware output has not been tested.

## Original-system print values

Goods print formulas and delivery field sources have now been traced to the retained original Oracle report files. Delivery print preview offers **Receipt slip · charges** (original R150) and **Cash summary · received** (R157). Historical receipts read the actual original delivery snapshot, rather than assuming its loading/Suzuki charges equal those on arrival. Incoming/booking print totals use the original component formulas instead of nullable imported totals. This is a read-only print correction; stored business transactions and ledger postings are unchanged.

See [LEGACY-PRINT-RULES.md](LEGACY-PRINT-RULES.md) for verified mappings, evidence hashes and remaining old-font rendering limits. Run `python3 tests/legacy_print.py` for independent source-data comparisons.

## System check and recovered totals

The 2 November system check found and corrected a missing-total import issue affecting goods views and valid delivery collection limits. Read APIs and validation now calculate totals from the verified component charges while preserving the original SQLite value as `stored_total`. No historical values are rewritten. Run `python3 tests/goods_totals.py` for the regression case and see [SYSTEM-CHECK.md](SYSTEM-CHECK.md) for checked behavior and remaining functional/data limits.

Saved incoming goods and bookings can be corrected by the super admin or users granted the matching **Edit incoming goods** / **Edit bookings** permission: open the entry, select **Edit entry**, update the shipment/bilty details, review and save. Existing bilty IDs, delivery links, recorded collections and original imported receipt snapshots are retained. Existing bilties cannot be removed through this editor; new bilties can be added. Each edit stores before/after JSON in `shipment_revisions` and logs the actor in `audit`. A version check prevents overwriting changes made after the editor was opened. Run `python3 tests/shipment_edit.py` to verify this workflow against a disposable database.

Delivery goods / counter cash supports multiple incoming bilties in one delivery: select **Deliver goods**, type an exact bilty number, choose the matching arrival and select **Add bilty**. Repeat for other bilties, enter per-bilty cash/discount/service charges, review combined totals and save once. Duplicate numbers show station, date, shipment and customer for choosing the right arrival. Adding/removing rows preserves other inputs. Up to 1,000 bilties can be saved per batch; already delivered bilties cannot be handed over again. Browser regression: `python3 tests/delivery_multi.py` with the same Playwright/Chrome environment used for print tests.

The edit permissions are independent of create permissions and include the matching view permission. Existing users do not gain edit permissions automatically; grant them in Users & permissions. The Manager preset includes both when applied.


### Operations incoming approval workflow

Users whose role is **Operations** and who have **Record incoming goods** prepare bilties, review and submit. Submissions are stored in `incoming_submissions`, separate from shipments/items, and appear under **Pending incoming goods**. Operations see only their own pending entries; the super admin sees all and can open **Review & approve**, correct details and choose **Approve & save incoming goods**. Approval creates the live shipment and marks the submission approved in one transaction. Repeated/concurrent approvals are rejected; the original submitted payload and submitting/approving users are retained for audit. Existing published goods are unchanged.

Operations can see individual bilty godown charges, correct bilty totals, and all delivery/counter-cash charges and totals (including bilty and delivery printouts). Only the incoming shipment’s **Godown charges total** metric is hidden from review and saved summaries. This is a display restriction: individual amounts and combined totals remain available. Prints retain per-bilty charges without a separate incoming godown aggregate. Financial ledger/report routes, raw archive and database backups remain restricted for this role. Direct editing of published incoming goods is unavailable to Operations even if an edit permission was assigned: corrections pass through super admin review. Other roles retain their assigned create/edit behavior. Pending entries cannot be selected for delivery until approved. The super admin can discard a pending entry after confirmation. It disappears from the pending queue; the submitted payload and discard audit record are retained. Operators can prepare a fresh submission if needed.

Checks: `python3 tests/incoming_approvals.py` and `python3 tests/incoming_approvals_browser.py` (the latter uses the Playwright/Chrome environment documented for print tests).

Incoming goods use the label **Truck delivery / amount (Rs)** and include separate **Labour Bonus (Rs)** and **Munshi Bonus (Rs)** fields. Bonuses are stored in integer paisa on the shipment, retained through Operations approval and admin edits, and shown in the review, saved details and incoming print sheet. They do not change bilty/godown totals or automatically post accounting entries. Older shipments and submissions default to zero bonuses. Booking truck-rent labels remain unchanged.

All print buttons offer **Normal printer · A4** or **Thermal printer · Narrow slip**. The A4 renderer offers portrait or landscape tables with repeated column headers and splits wide field sets into linked tables; thermal retains 58/80 mm layouts. The format preference is remembered locally and applies to native browser printing too. Preview scales to fit mobile; the printed A4 document uses physical 210 × 297 mm portrait or 297 × 210 mm landscape pages with 10 mm margins. Select the actual printer and matching paper in the browser print dialog; browsers do not expose installed printer selection to the app. Both formats use the same frozen, escaped source values and respect Operations restrictions.

For normal printers, **Page orientation** switches the preview and print layout between Portrait and Landscape. Orientation is remembered locally and does not affect thermal rolls.

**Backup / Restore** provides automatic and manual snapshot lists, super-admin restore confirmation and pre-restore safety copies. The daily midnight Pakistan schedule, retention and restore behavior are documented in [BACKUP-RESTORE.md](BACKUP-RESTORE.md).

Saved deliveries provide **Edit delivery** for the super admin and users granted **Edit deliveries**. Receiver/date/contact/remarks, discounts, bilty cash, service cash and service charges can be corrected with a revision snapshot and stale-edit protection. Original bilty membership, delivered statuses and incoming charge records are retained. Service-charge corrections are stored on delivery rows. Legacy receipt base charges remain sourced from the original GD record; corrected header/collections and service overrides appear on both A4 and thermal receipts. Grant this permission explicitly in Users & permissions; existing users are not automatically granted editing rights.


### Goods categories and quantity analytics

Incoming bilties use one searchable Goods type picker, like the customer picker. Selecting a subcategory assigns its main category automatically; choosing Other / custom reveals a separate custom-type text field. Main category IDs stay hidden during entry. Goods description remains separate. The initial main categories are Cotton, Bundle, Roll, Bag, Drumi and Packet, with the 24 supplied subcategories. **Goods categories** is available to the super admin for adding categories/subcategories; catalog writes are checked on the server. Other/custom entries are allowed and counted without silently creating shared catalog entries.

Classification IDs are separate from the original description and money. The migration classifies existing incoming items only when the trimmed description exactly matches one unambiguous catalog subcategory, ignoring letter case. Other historical descriptions remain intact under Uncategorised and can be classified when editing. No fuzzy matching or financial recalculation occurs.

Review and saved incoming details include quantity and bilty counts by category/subcategory. Individual bilty details and printouts include the subcategory. **Goods analytics** shows approved incoming goods by category with status/date filters; pending submissions enter totals only after approval. Custom and uncategorised quantities are retained in reports. Operations can view quantity analytics without godown totals.

Checks: `python3 tests/goods_categories.py` and `python3 tests/goods_categories_browser.py` (browser environment as for print tests).

Incoming summary uses the original summary grid. The combined bilty/godown subtotal is labelled **Godown charges + Bilty charges**. The truck balance continues to use bilty amounts only, excluding godown, loading, Suzuki and bonuses.

Super admin can rename main goods categories and subcategories from Goods categories. Editing preserves category IDs and existing goods links, checks duplicate names and stale edits, and records the old/new name in the audit log. The seeded Packet subcategory is corrected to **Packet Pamper** by a one-time rename of its existing ID.

The language switcher offers **English**, **Urdu** (RTL), and **Roman Urdu** (LTR), with the choice remembered in this browser. Switching preserves unfinished forms; business names and entered descriptions remain as saved. See [LANGUAGES.md](LANGUAGES.md) for terminology, layout and regression checks.

Super admin shares all saved deliveries and operator submissions on the same installation. Shared admin views check for workspace changes every 20 seconds and when returning to the tab; refresh waits while editing, selecting goods, or viewing an open record/print preview. Deliveries includes a Refresh button, visible active-filter guidance with Clear filters, the recording username, and searches by delivery reference, receiver, mobile, bilty, party, or customer. Local and live installations have separate databases. Check: `python3 tests/shared_visibility.py` with the browser environment configured as for print tests.

### Operations cash approval

Operations users with Record deliveries save goods handovers immediately. Only their cash collections require approval. In Delivery Cash Receiving they enter full/partial/unpaid amounts per bilty and choose **Submit cash for approval**. The submission appears under **Pending cash collections**: Operations see their own entries; super admin sees all and can review/correct, approve or discard them. Customer balances, cash/bank accounts, vouchers and approved receipt history change only when admin approves. One pending collection per invoice prevents duplicate or conflicting collections. Original and approved values, collector, approver and audit records are retained. Super admin's direct cash receiving remains immediate.

Older Pending delivery goods entries remain reviewable by super admin at `?view=pending-deliveries`, but new Operations handovers no longer enter that queue and its old menu link is removed.

Checks: `python3 tests/cash_approvals.py`, `python3 tests/cash_approvals_browser.py` and `python3 tests/shared_visibility.py` (browser environment as for print tests).

### Delivery Cash Receiving

New delivery goods entries record handover only. Cash is collected separately by super admin in **Delivery Cash Receiving**, with operator cash collections posted only after admin approval. Each bilty/customer can be marked Paid in full, paid partly, or left unpaid. Outstanding amounts remain traceable by customer and Party to; later collections and customer credits are supported. The first collection confirmation creates linked customer-charge and cash-receipt vouchers, so actual customer and cash/bank ledgers update. Existing delivery receipts are unchanged. See [DELIVERY-CASH.md](DELIVERY-CASH.md) for accounting, snapshots, idempotency and verification details.

The sidebar uses permission-aware Incoming goods (incoming register and pending incoming) and Delivery goods (delivery register, cash receiving and pending cash collections (older goods approvals remain accessible through their existing view URL)) dropdowns. Dashboard is removed from navigation and home shortcuts; Overview remains available. Active groups expand automatically, empty groups are omitted, and each menu destination is rendered once. Check: `python3 tests/navigation_browser.py` with the browser environment used by print tests.

**Walk-in delivery:** choose this delivery type to open cash collection immediately after saving goods. Admin posts cash immediately; operator collections go to Pending cash collections and are labelled Walk-in delivery. Standard delivery retains the separate collect-later flow.
