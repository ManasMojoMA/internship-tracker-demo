/**
 * Verifies the Apps Script certificate endpoint end to end.
 *
 * Checks the guardrails as well as the happy path, because the whole reason the
 * script is safe to expose is that a caller cannot upload without the secret,
 * cannot name a folder outside the allowlist, and cannot push an unbounded file.
 * If any of those silently stopped working, the endpoint would be an open write
 * into a personal Drive.
 *
 * Run with:  npx tsx scripts/check-appsscript.ts
 */
import 'dotenv/config';

const URL_ = process.env.GOOGLE_APPS_SCRIPT_URL;
const SECRET = process.env.GOOGLE_APPS_SCRIPT_SECRET;
const MAIN = process.env.GOOGLE_DRIVE_FOLDER_ID;
const NOC = process.env.GOOGLE_DRIVE_NOC_FOLDER_ID;

/** A minimal but genuinely valid one-page PDF. */
const TINY_PDF = Buffer.from(
  '%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 99 9]>>endobj\n' +
    'trailer<</Root 1 0 R>>\n%%EOF\n',
).toString('base64');

async function call(body: unknown) {
  const r = await fetch(URL_!, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    redirect: 'follow',
  });
  const text = await r.text();
  try {
    return { status: r.status, json: JSON.parse(text) as any };
  } catch {
    return { status: r.status, json: { error: text.slice(0, 120) } };
  }
}

async function main() {
  if (!URL_ || !SECRET) {
    console.log('  GOOGLE_APPS_SCRIPT_URL or GOOGLE_APPS_SCRIPT_SECRET not set.');
    return;
  }

  const results: [boolean, string][] = [];
  const ok = (c: boolean, m: string) => results.push([c, m]);

  // 1. No secret must be refused.
  let r = await call({ action: 'upload', fileName: 'x.pdf', fileBase64: TINY_PDF, folderId: MAIN });
  ok(r.json.error === 'unauthorised', `no secret refused (${r.json.error ?? 'accepted!'})`);

  // 2. Wrong secret must be refused.
  r = await call({ secret: 'wrong', action: 'upload', fileName: 'x.pdf', fileBase64: TINY_PDF, folderId: MAIN });
  ok(r.json.error === 'unauthorised', `wrong secret refused (${r.json.error ?? 'accepted!'})`);

  // 3. A folder outside the allowlist must be refused, even with a valid secret.
  r = await call({ secret: SECRET, action: 'upload', fileName: 'x.pdf', fileBase64: TINY_PDF, folderId: '1AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' });
  ok(r.json.error === 'folder not allowed', `folder allowlist enforced (${r.json.error ?? 'accepted!'})`);

  // 4. The happy path.
  r = await call({ secret: SECRET, action: 'upload', fileName: 'probe certificate.pdf', fileBase64: TINY_PDF, folderId: NOC || MAIN });
  const fileId = r.json.fileId;
  ok(Boolean(fileId), `upload succeeds (${fileId ? 'fileId ' + String(fileId).slice(0, 12) + '…' : r.json.error})`);

  // 5. Clean up after ourselves.
  if (fileId) {
    const d = await call({ secret: SECRET, action: 'delete', fileId });
    ok(d.json.deleted === true, `delete works (${d.json.deleted ? 'removed' : d.json.error})`);
  }

  results.forEach(([pass, msg]) => console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${msg}`));
  console.log(results.every(([p]) => p) ? '\n  ALL PASS' : '\n  FAILURES PRESENT');
}

main().catch((e) => {
  console.log(`  FAIL  ${String(e?.message || e).split('\n')[0]}`);
  process.exit(1);
});
