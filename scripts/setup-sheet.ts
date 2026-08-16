/**
 * Provisions the Google Sheet: creates every tab the mirror writes to, with the
 * right header row, and repairs any tab that is missing columns.
 *
 * Safe to run repeatedly — it only adds what is absent and never removes or
 * reorders a column someone added by hand.
 *
 * Run with:  npx tsx scripts/setup-sheet.ts
 */
import 'dotenv/config';
import { JWT } from 'google-auth-library';
import { GoogleSpreadsheet } from 'google-spreadsheet';
import {
  googlePrivateKey,
  googleServiceAccountEmail,
  googleSheetId,
  isGoogleConfigured,
} from '../server/services/google-auth';
import { ensureSheetStructure } from '../server/services/sheet-bootstrap';
import { SHEET_TABS } from '../server/services/sheet-schema';

async function main() {
  if (!isGoogleConfigured()) {
    console.log('  Google is not configured — nothing to do.');
    return;
  }

  const jwt = new JWT({
    email: googleServiceAccountEmail(),
    key: googlePrivateKey(),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const doc = new GoogleSpreadsheet(googleSheetId()!, jwt);
  const { created, repaired } = await ensureSheetStructure(doc);

  console.log(`  sheet: "${doc.title}"`);
  console.log(`  tabs required: ${Object.keys(SHEET_TABS).length}`);
  console.log(`  created  : ${created.length ? created.join(', ') : 'none'}`);
  console.log(`  repaired : ${repaired.length ? repaired.join(', ') : 'none'}`);

  await doc.loadInfo();
  const now = doc.sheetsByIndex.map((s) => s.title);
  const missing = Object.keys(SHEET_TABS).filter((t) => !now.includes(t));
  console.log(`\n  tabs now present: ${now.length}`);
  console.log(missing.length ? `  STILL MISSING: ${missing.join(', ')}` : '  all required tabs present');
}

main().catch((e) => {
  console.log(`  FAIL  ${String(e?.message || e).split('\n')[0]}`);
  process.exit(1);
});
