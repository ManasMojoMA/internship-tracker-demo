import 'dotenv/config';

/**
 * One place that reads the Google service-account credential.
 *
 * It was previously read in five files, and two of them disagreed about the
 * newline handling: drive.service.ts called .replace(/\\n/g, '\n') while
 * sheets.service.ts and sheets-sync.service.ts passed the raw value straight
 * through. A private key stored the normal way — one line with \n escapes, which
 * is how every environment-variable UI takes it — therefore worked for Drive
 * uploads and failed for the Sheets mirror, with an error that points at
 * authentication rather than at string escaping.
 *
 * Normalising once here removes the whole class of problem, and means a future
 * caller cannot get it wrong by forgetting the replace.
 */

/** True PEM, whatever escaping the environment applied. */
export function googlePrivateKey(): string | undefined {
  const raw = process.env.GOOGLE_PRIVATE_KEY;
  if (!raw) return undefined;

  // Some dashboards hand the value back wrapped in quotes.
  const unquoted = raw.replace(/^["']|["']$/g, '');

  // \n escapes -> real newlines. Already-real newlines pass through untouched.
  return unquoted.replace(/\\n/g, '\n');
}

export function googleServiceAccountEmail(): string | undefined {
  return process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
}

export function googleSheetId(): string | undefined {
  return process.env.GOOGLE_SHEET_ID;
}

/**
 * Whether the Google-backed features can run at all.
 *
 * Callers check this instead of assuming: an unset credential disables Drive
 * uploads and the Sheets mirror, and leaves the rest of the portal working.
 */
export function isGoogleConfigured(): boolean {
  return Boolean(
    googleServiceAccountEmail() && googlePrivateKey() && googleSheetId(),
  );
}
