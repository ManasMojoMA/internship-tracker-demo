/**
 * Verifies the Google service-account setup end to end.
 *
 * Google auth failures are unhelpfully uniform — a malformed key, an unshared
 * file and a disabled API all surface as some flavour of "invalid credentials".
 * This separates them: authenticate first, then read the Sheet, then list the
 * folders the account can actually see.
 *
 * Uses the same scoped packages the app does (@googleapis/drive,
 * google-spreadsheet) rather than the full googleapis bundle, so that a passing
 * run here means the app's own code paths will work too.
 *
 * Run with:  npx tsx scripts/check-google.ts
 */
import 'dotenv/config';
import { JWT } from 'google-auth-library';
import { GoogleSpreadsheet } from 'google-spreadsheet';
import { drive_v3, auth as driveAuth } from '@googleapis/drive';
import {
  googlePrivateKey,
  googleServiceAccountEmail,
  googleSheetId,
  isGoogleConfigured,
} from '../server/services/google-auth';

async function main() {
  if (!isGoogleConfigured()) {
    console.log('  Google is not configured — Drive uploads and the Sheets mirror are off.');
    console.log('  Set GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY and GOOGLE_SHEET_ID.');
    return;
  }

  const key = googlePrivateKey()!;
  console.log(`  key parsed as PEM : ${key.startsWith('-----BEGIN') && key.includes('\n')}`);
  console.log(`  service account   : ${googleServiceAccountEmail()}`);

  const jwt = new JWT({
    email: googleServiceAccountEmail(),
    key,
    scopes: [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive',
    ],
  });

  await jwt.authorize();
  console.log('  PASS  authenticates with Google');

  const doc = new GoogleSpreadsheet(googleSheetId()!, jwt);
  await doc.loadInfo();
  console.log(`  PASS  Sheet reachable: "${doc.title}"`);
  console.log(
    `        tabs: ${doc.sheetsByIndex.map((s) => s.title).join(', ') || '(none)'}`,
  );

  const drive = new drive_v3.Drive({ auth: jwt as unknown as driveAuth.OAuth2Client });
  const res = await drive.files.list({
    q: "mimeType='application/vnd.google-apps.folder' and trashed=false",
    fields: 'files(id,name)',
    pageSize: 10,
  });
  const folders = res.data.files || [];
  console.log(`  folders visible to the service account: ${folders.length}`);
  folders.forEach((f) => console.log(`        ${f.name}  →  ${f.id}`));
  if (!folders.length) {
    console.log('        (none yet — share a Drive folder with the address above,');
    console.log('         then put its ID in GOOGLE_DRIVE_FOLDER_ID)');
  }
}

main().catch((e) => {
  console.log(`  FAIL  ${String(e?.message || e).split('\n')[0]}`);
  process.exit(1);
});
