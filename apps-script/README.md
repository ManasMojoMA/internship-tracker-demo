# Certificate uploads via Apps Script

## Why not the service account

A Google service account has **no Drive storage quota of its own**. On a personal
Google account it therefore cannot create or upload a file at all — not even into
a folder explicitly shared with it. Google's own error:

> Service Accounts do not have storage quota. Leverage shared drives, or use
> OAuth delegation instead.

Shared Drives require Workspace. So the service account is used only for the
**Sheets mirror** (writing to a file someone else owns is fine), and certificate
PDFs go through this Apps Script web app, which runs as the account owner and
uses their quota.

## Deploying

1. **script.google.com** → New project
2. Paste the contents of `Code.gs` (copy `Code.example.gs` and fill it in if you
   are starting fresh)
3. **Deploy → New deployment → Web app**
   - **Execute as: Me** — this is the point; it runs with your Drive quota
   - **Who has access: Anyone**
4. Authorise: the "Google hasn't verified this app" warning is expected for an
   unpublished personal script — Advanced → Go to (project) → Allow
5. Copy the `/exec` URL into `GOOGLE_APPS_SCRIPT_URL`

## Verifying

```
npx tsx scripts/check-appsscript.ts
```

Checks the guardrails, not just the happy path: an unauthenticated call, a wrong
secret, and a folder outside the allowlist must all be refused before the upload
and delete are exercised. The endpoint is only safe to expose while those three
hold, so they are worth re-running after any change to the script.

## Rotating the secret

Change `SHARED_SECRET` in the script, redeploy (**Deploy → Manage deployments →
edit → New version**), and set the same value as `GOOGLE_APPS_SCRIPT_SECRET`
wherever the app runs. Re-run the check afterwards.
