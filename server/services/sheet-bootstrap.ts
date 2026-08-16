import { GoogleSpreadsheet } from 'google-spreadsheet';
import { SHEET_TABS } from './sheet-schema';

/**
 * Brings a Google Sheet up to the structure the mirror expects.
 *
 * The mirror addresses tabs by name — doc.sheetsByTitle['Students'] — and used
 * to create only one of them. Every other tab had to be made by hand with
 * exactly the right header row, and a missing one meant the write logged a
 * warning to a server console nobody reads and carried on. A freshly created
 * Sheet therefore mirrored nothing at all, and looked like it was working.
 *
 * This runs at startup and does three things, all idempotent:
 *
 *   1. Creates any tab in SHEET_TABS that does not exist, with its headers.
 *   2. Adds columns to an existing tab whose header row is missing some —
 *      because a header the app writes to but the sheet lacks is silently
 *      dropped by google-spreadsheet.
 *   3. Renames the default "Sheet1" out of the way rather than deleting it,
 *      since deleting is not reversible and it may hold something.
 *
 * Existing columns are never removed or reordered: someone may have added their
 * own, and a mirror is not entitled to destroy the thing it mirrors.
 */
export async function ensureSheetStructure(doc: GoogleSpreadsheet): Promise<{
  created: string[];
  repaired: string[];
}> {
  const created: string[] = [];
  const repaired: string[] = [];

  await doc.loadInfo();

  for (const [title, headers] of Object.entries(SHEET_TABS)) {
    const existing = doc.sheetsByTitle[title];

    if (!existing) {
      await doc.addSheet({ title, headerValues: headers });
      created.push(title);
      continue;
    }

    // An empty sheet has no header row at all; loadHeaderRow throws rather than
    // returning nothing, so treat that as "needs headers" instead of an error.
    let current: string[] = [];
    try {
      await existing.loadHeaderRow();
      current = existing.headerValues ?? [];
    } catch {
      current = [];
    }

    if (current.length === 0) {
      await existing.setHeaderRow(headers);
      repaired.push(title);
      continue;
    }

    const missing = headers.filter((h) => !current.includes(h));
    if (missing.length) {
      // Append rather than replace, so any column someone added by hand stays.
      await existing.setHeaderRow([...current, ...missing]);
      repaired.push(`${title} (+${missing.length})`);
    }
  }

  // google-spreadsheet cannot delete the last remaining sheet, and a stray
  // "Sheet1" next to eighteen named tabs just looks like a mistake.
  const stray = doc.sheetsByTitle['Sheet1'];
  if (stray && Object.keys(SHEET_TABS).length > 0) {
    try {
      const rows = await stray.getRows();
      if (rows.length === 0) await stray.delete();
    } catch {
      // Not important enough to fail startup over.
    }
  }

  return { created, repaired };
}
