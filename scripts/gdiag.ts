import 'dotenv/config';
import { JWT } from 'google-auth-library';
import {
  googlePrivateKey,
  googleServiceAccountEmail,
  googleSheetId,
} from '../server/services/google-auth';

(async () => {
  const jwt = new JWT({
    email: googleServiceAccountEmail(),
    key: googlePrivateKey(),
    scopes: ['https://www.googleapis.com/auth/drive'],
  });
  const token = (await jwt.getAccessToken()).token;
  const H = { Authorization: `Bearer ${token}` };

  const r: any = await (
    await fetch(
      'https://www.googleapis.com/drive/v3/files?fields=files(id,name,mimeType)&pageSize=50&q=trashed%3Dfalse',
      { headers: H },
    )
  ).json();

  const files = r.files || [];
  console.log(`  shared with ${googleServiceAccountEmail()}:`);
  if (!files.length) console.log('    (nothing)');
  files.forEach((f: any) => {
    const kind = f.mimeType.includes('spreadsheet')
      ? 'SHEET '
      : f.mimeType.includes('folder')
        ? 'FOLDER'
        : 'file  ';
    console.log(`    ${kind}  ${f.name}`);
    console.log(`              ${f.id}`);
  });

  const wanted = googleSheetId();
  const match = files.find((f: any) => f.id === wanted);
  console.log(
    `\n  the Sheet ID in .env (${wanted?.slice(0, 14)}…) is ${match ? 'PRESENT' : 'NOT among these'}`,
  );
})();
