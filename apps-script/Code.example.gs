/**
 * TEMPLATE. The working copy is apps-script/Code.gs, which is gitignored
 * because it carries the shared secret.
 *
 * WHY THIS EXISTS
 * A Google service account owns no Drive storage, so on a personal Google
 * account it cannot create or upload a file at all — even into a folder shared
 * with it. Google's own error: "Service Accounts do not have storage quota.
 * Leverage shared drives, or use OAuth delegation instead." Shared Drives need
 * Workspace. An Apps Script web app is the documented way round it: it runs as
 * the owner, with the owner's quota.
 *
 * SECURITY
 * Deployed with "Who has access: Anyone", so it is a public URL that writes into
 * a personal Drive. Three things keep that safe, and scripts/check-appsscript.ts
 * tests all three:
 *
 *   1. SHARED_SECRET on every request.
 *   2. ALLOWED_FOLDERS — the only destinations it will ever write to, so a
 *      leaked secret still cannot reach the rest of the Drive.
 *   3. MAX_BYTES and MAX_PER_HOUR — size cap and hourly ceiling.
 *
 * To use: copy to Code.gs, fill in the secret and folder ids, then follow the
 * deployment steps in apps-script/README.md.
 */

var SHARED_SECRET = 'SET_ME';           // must equal GOOGLE_APPS_SCRIPT_SECRET
var ALLOWED_FOLDERS = ['MAIN_FOLDER_ID', 'NOC_FOLDER_ID', 'LOR_FOLDER_ID'];
var MAX_BYTES = 5 * 1024 * 1024;
var MAX_PER_HOUR = 60;

// ... the remainder is identical to Code.gs.
