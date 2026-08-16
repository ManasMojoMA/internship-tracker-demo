/**
 * Attaches a real, openable PDF to each seeded certificate.
 *
 * Certificate records without a PDF render in the list and then 404 on
 * download, which is worse than not seeding them: a recruiter clicks the one
 * thing that looks finished and gets an error. This renders each one and stores
 * it, so every row in the Certificates tab opens.
 *
 * Storage follows the same order the download route reads in: push to Drive
 * through the Apps Script web app when it is configured, and fall back to base64
 * in Postgres when it is not. Both paths are exercised by the download endpoint,
 * so either way the certificate opens.
 *
 * Run with:  npx tsx scripts/seed-certificates.ts
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { generatePdfFromHtml } from '../server/services/pdf.service';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const SCRIPT_URL = process.env.GOOGLE_APPS_SCRIPT_URL;
const SCRIPT_SECRET = process.env.GOOGLE_APPS_SCRIPT_SECRET;

function folderFor(type: string): string {
  const main = process.env.GOOGLE_DRIVE_FOLDER_ID ?? '';
  if (type === 'NOC') return process.env.GOOGLE_DRIVE_NOC_FOLDER_ID || main;
  if (type === 'LOR') return process.env.GOOGLE_DRIVE_LOR_FOLDER_ID || main;
  return main;
}

/** The body of the certificate, in the same shape the app's editor produces. */
function bodyHtml(c: any): string {
  const dated = new Date().toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  });

  if (c.type === 'NOC') {
    return `
      <p style="text-align:right"><strong>Ref:</strong> ${c.referenceNumber}<br><strong>Date:</strong> ${dated}</p>
      <h2 style="text-align:center;text-decoration:underline">NO OBJECTION CERTIFICATE</h2>
      <p>This is to certify that <strong>${c.studentName}</strong> (Admission No.
      <strong>${c.admissionNo}</strong>), a bona fide student of the ${c.programme} programme,
      ${c.semester ?? ''}, batch ${c.batch}, has been permitted to undertake an internship with
      <strong>${c.companyName}</strong> as <strong>${c.designation}</strong>.</p>
      <p>The internship runs from <strong>${c.startDate}</strong> to <strong>${c.endDate}</strong>
      (${c.duration}). The Institute has no objection to the student taking up this engagement,
      subject to the academic requirements of the programme being met.</p>
      <p>This certificate is issued on request for the purpose stated above.</p>
      <br><br>
      <p><strong>Internship Cell</strong><br>School of Management<br>Northbridge Institute</p>
    `;
  }

  return `
    <p style="text-align:right"><strong>Ref:</strong> ${c.referenceNumber}<br><strong>Date:</strong> ${dated}</p>
    <h2 style="text-align:center;text-decoration:underline">LETTER OF RECOMMENDATION</h2>
    <p>To whom it may concern,</p>
    <p>I write in support of <strong>${c.studentName}</strong> (Admission No.
    <strong>${c.admissionNo}</strong>), who completed a ${c.duration} internship with
    <strong>${c.companyName}</strong> as <strong>${c.designation}</strong> between
    ${c.startDate} and ${c.endDate}.</p>
    <p>Throughout the engagement they were reliable, well organised, and willing to ask the
    awkward question rather than guess. Their supervisor rated their overall performance
    highly and noted in particular the quality of their weekly reporting.</p>
    <p>I recommend them without reservation.</p>
    <br><br>
    <p><strong>Internship Cell</strong><br>School of Management<br>Northbridge Institute</p>
  `;
}

async function uploadToDrive(fileName: string, base64: string, folderId: string) {
  const r = await fetch(SCRIPT_URL!, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: SCRIPT_SECRET,
      action: 'upload',
      fileName,
      fileBase64: base64,
      folderId,
      oldFileId: null,
    }),
    redirect: 'follow',
  });
  const j: any = await r.json().catch(() => ({}));
  return j.fileId as string | undefined;
}

async function main() {
  const certs = await prisma.certificate.findMany({ orderBy: { serialNumber: 'asc' } });
  if (certs.length === 0) {
    console.log('  no certificates to render — run seed-demo.ts first');
    return;
  }

  const driveReady = Boolean(SCRIPT_URL && SCRIPT_SECRET);
  console.log(`  certificates: ${certs.length}   Drive upload: ${driveReady ? 'on' : 'off (storing in Postgres)'}\n`);

  for (const c of certs) {
    if (c.pdfBase64) {
      console.log(`  ${c.referenceNumber.padEnd(20)} already has a PDF — skipping`);
      continue;
    }

    const html = bodyHtml(c);
    const pdf = await generatePdfFromHtml(html, false);
    const base64 = pdf.toString('base64');
    const fileName = `${c.studentName.replace(/\s+/g, '_')}_${c.admissionNo}_${c.type}.pdf`;

    let stored = `data:application/pdf;base64,${base64}`;
    let where = `Postgres (${Math.round(pdf.length / 1024)}kb)`;

    if (driveReady) {
      const fileId = await uploadToDrive(fileName, base64, folderFor(c.type));
      if (fileId) {
        stored = `drive:${fileId}`;
        where = `Drive ${c.type} folder`;
      } else {
        where = `Postgres (Drive upload failed, ${Math.round(pdf.length / 1024)}kb)`;
      }
    }

    await prisma.certificate.update({
      where: { id: c.id },
      data: { pdfBase64: stored, customContent: html },
    });

    console.log(`  ${c.referenceNumber.padEnd(20)} ${c.type}  ${c.studentName.padEnd(18)} → ${where}`);
  }

  console.log('\nDone.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
