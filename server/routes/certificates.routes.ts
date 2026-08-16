import { Router, Response } from 'express';
import { AuthenticatedRequest, authenticate } from '../middleware/auth';
import { prisma } from '../services/db.service';
import { sendCertificateEmail } from '../services/email.service';
import { uploadPdfToDrive, getPdfLink } from '../services/drive.service';
import { generatePdfFromHtml } from '../services/pdf.service';

const router = Router();

/**
 * Which Drive folder a certificate type belongs in.
 *
 * These were three hardcoded IDs pointing at the original institution's Drive —
 * so a demo deployment would have written its invented certificates straight
 * into the real folders. Env-driven now, falling back to the main folder when a
 * type-specific one is unset.
 */
function driveFolderFor(type: string): string {
  const main = process.env.GOOGLE_DRIVE_FOLDER_ID ?? '';
  if (type === 'NOC') return process.env.GOOGLE_DRIVE_NOC_FOLDER_ID || main;
  if (type === 'LOR') return process.env.GOOGLE_DRIVE_LOR_FOLDER_ID || main;
  return main;
}

/*
 * A Supabase client used to be constructed here, with the production project's
 * URL and its SERVICE ROLE key — the credential that bypasses row-level security
 * entirely — as hardcoded fallback defaults. Any deployment that forgot to set
 * the env vars would silently have pointed at the real students' database.
 *
 * It was never called once. Certificates are stored on Google Drive (see
 * drive.service.ts) and their metadata in Postgres via Prisma. The client existed
 * only as a carrier for a leaked key, so it is gone rather than made
 * configurable — this app needs no Supabase at all.
 */

// ─── PUBLIC ROUTES ────────────────────────────────────────────────────────────

router.get('/:id/download', async (req, res) => {
  try {
    const { id } = req.params;

    const cert = await prisma.certificate.findUnique({ 
      where: { id },
      select: { studentName: true, admissionNo: true, type: true, pdfBase64: true }
    });

    if (!cert) {
      return res.status(404).send('Certificate record not found.');
    }

    const safeName = (cert.studentName || 'Student').replace(/\s+/g, '_');
    const safeAdm = (cert.admissionNo || 'Adm').replace(/\s+/g, '_');
    const fileName = `${safeName}_${safeAdm}_${cert.type}.pdf`;

    // 1. Check if it's a Google Drive ID
    if (cert.pdfBase64 && cert.pdfBase64.startsWith('drive:')) {
      const driveId = cert.pdfBase64.replace('drive:', '');
      try {
        const link = await getPdfLink(driveId);
        return res.redirect(302, link);
      } catch (e) {
        console.error('Failed to get Google Drive link:', e);
        return res.status(500).send('Failed to generate secure download link.');
      }
    }

    // The Supabase Storage CDN tier that used to sit here has been removed. Its
    // own comment described it as a path "for older certificates before hotfix",
    // and this database is new — there are no older certificates for it to find.
    // It was also the last thing referencing the leaked production project.

    // 2. Fallback to DB pdfBase64 (if still stored)
    if (!cert.pdfBase64) {
      return res.status(404).send('PDF not found or not generated yet.');
    }
    const pdfBuffer = Buffer.from(cert.pdfBase64.split(',')[1] || cert.pdfBase64, 'base64');
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(pdfBuffer);
  } catch (err: any) {
    res.status(500).send(err.message);
  }
});

// Ensure only admins can access these routes
router.use(authenticate);
router.use((req: AuthenticatedRequest, res: Response, next) => {
  if (req.user?.role !== 'admin' && req.user?.role !== 'master_admin') {
    return res.status(403).json({ success: false, message: 'Forbidden: Admin access required.' });
  }
  next();
});

// ─── MASTER DATA ROUTES ───────────────────────────────────────────────────────

router.get('/programmes', async (req, res) => {
  try {
    const data = await prisma.programme.findMany({ orderBy: { name: 'asc' } });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/programmes', async (req, res) => {
  try {
    const { name } = req.body;
    const item = await prisma.programme.create({ data: { name } });
    res.json({ success: true, data: item });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/programmes/:id', async (req, res) => {
  try {
    await prisma.programme.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/programmes/:id', async (req, res) => {
  try {
    const { name } = req.body;
    const item = await prisma.programme.update({ where: { id: parseInt(req.params.id) }, data: { name } });
    res.json({ success: true, data: item });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/batches', async (req, res) => {
  try {
    const data = await prisma.batch.findMany({ orderBy: { name: 'asc' } });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/batches', async (req, res) => {
  try {
    const { name } = req.body;
    const item = await prisma.batch.create({ data: { name } });
    res.json({ success: true, data: item });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/batches/:id', async (req, res) => {
  try {
    await prisma.batch.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/batches/:id', async (req, res) => {
  try {
    const { name } = req.body;
    const item = await prisma.batch.update({ where: { id: parseInt(req.params.id) }, data: { name } });
    res.json({ success: true, data: item });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/semesters', async (req, res) => {
  try {
    const data = await prisma.semester.findMany({ orderBy: { name: 'asc' } });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/semesters', async (req, res) => {
  try {
    const { name } = req.body;
    const item = await prisma.semester.create({ data: { name } });
    res.json({ success: true, data: item });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/semesters/:id', async (req, res) => {
  try {
    await prisma.semester.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/semesters/:id', async (req, res) => {
  try {
    const { name } = req.body;
    const item = await prisma.semester.update({ where: { id: parseInt(req.params.id) }, data: { name } });
    res.json({ success: true, data: item });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── SEQUENCE MANAGEMENT ──────────────────────────────────────────────────────

router.get('/sequence', async (req, res) => {
  try {
    const type = 'GLOBAL'; // Single sequence for all certificates
    let seq = await prisma.certificateSequence.findUnique({ where: { type } });
    if (!seq) {
      seq = await prisma.certificateSequence.create({ data: { type, nextSerial: 1 } });
    }
    res.json({ success: true, nextSerial: seq.nextSerial });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/sequence', async (req, res) => {
  try {
    const { nextSerial } = req.body;
    const type = 'GLOBAL';
    if (typeof nextSerial !== 'number') {
      return res.status(400).json({ success: false, message: 'Invalid input' });
    }

    // Ensure we don't set a serial number that already exists
    const existingCerts = await prisma.certificate.findFirst({
      where: { serialNumber: { gte: nextSerial } }
    });

    if (existingCerts) {
      return res.status(400).json({ 
        success: false, 
        message: 'A certificate with this serial number (or higher) already exists. Please choose a larger number.' 
      });
    }

    const seq = await prisma.certificateSequence.upsert({
      where: { type },
      update: { nextSerial },
      create: { type, nextSerial }
    });
    res.json({ success: true, nextSerial: seq.nextSerial });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── CERTIFICATES ─────────────────────────────────────────────────────────────

const listSelect = {
  id: true,
  type: true,
  studentName: true,
  admissionNo: true,
  gender: true,
  contactNo: true,
  studentEmail: true,
  managerName: true,
  managerEmail: true,
  emailStatusStudent: true,
  emailStatusManager: true,
  programme: true,
  batch: true,
  semester: true,
  companyName: true,
  companyAddress: true,
  designation: true,
  startDate: true,
  endDate: true,
  backlogCount: true,
  backlogSemesters: true,
  duration: true,
  referenceNumber: true,
  serialNumber: true,
  sendToEmail: true,
  sendCcEmail: true,
  isCancelled: true,
  createdAt: true,
  updatedAt: true,
};

router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const type = req.query.type as string;
    const search = req.query.search as string;
    
    const where: any = type && type !== 'All' ? { type } : {};
    
    if (search) {
      where.OR = [
        { studentName: { contains: search, mode: 'insensitive' } },
        { companyName: { contains: search, mode: 'insensitive' } },
        { admissionNo: { contains: search, mode: 'insensitive' } },
        { referenceNumber: { contains: search, mode: 'insensitive' } }
      ];
    }
    
    const total = await prisma.certificate.count({ where });
    const certificates = await prisma.certificate.findMany({ 
      where,
      select: listSelect,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    });
    
    res.json({ 
      success: true, 
      data: certificates,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/export', async (req, res) => {
  try {
    const type = req.query.type as string;
    const where = type && type !== 'All' ? { type } : {};
    
    const certificates = await prisma.certificate.findMany({ 
      where,
      select: listSelect,
      orderBy: { createdAt: 'desc' } 
    });
    
    res.json({ success: true, data: certificates });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const certificate = await prisma.certificate.findUnique({ 
      where: { id },
      select: {
        ...listSelect,
        customContent: true
      }
    });
    if (!certificate) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: certificate });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/bulk-details', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids)) return res.status(400).json({ success: false, message: 'Invalid ids array' });
    const certificates = await prisma.certificate.findMany({ 
      where: { id: { in: ids } },
      select: {
        ...listSelect,
        customContent: true
      }
    });
    res.json({ success: true, data: certificates });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/single', async (req, res) => {
  try {
    const data = req.body;
    
    // Get and increment serial (GLOBAL)
    let seq = await prisma.certificateSequence.findUnique({ where: { type: 'GLOBAL' } });
    if (!seq) {
      seq = await prisma.certificateSequence.create({ data: { type: 'GLOBAL', nextSerial: 1 } });
    }
    const currentSerial = seq.nextSerial;
    
    // Build reference number (e.g. NB/CIO/2026/07/UG/197)
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    // BBA -> UG, MBA -> PG (default PG if not BBA to be safe, or just check string)
    const level = data.programme?.toLowerCase().includes('bba') ? 'UG' : 'PG';
    const referenceNumber = `NB/CIO/${year}/${month}/${level}/${currentSerial}`;
    
    let sendToEmail = '';
    let sendCcEmail = '';
    if (data.managerEmail && data.managerEmail.trim() !== '') {
      sendToEmail = data.managerEmail;
      sendCcEmail = `internships@northbridge.demo, ${data.studentEmail || ''}`;
    } else {
      sendToEmail = data.studentEmail || '';
      sendCcEmail = 'internships@northbridge.demo';
    }

    // Create record
    const cert = await prisma.certificate.create({
      data: {
        ...data,
        serialNumber: currentSerial,
        referenceNumber,
        sendToEmail,
        sendCcEmail
      }
    });
    
    // Update sequence
    await prisma.certificateSequence.update({
      where: { type: 'GLOBAL' },
      data: { nextSerial: currentSerial + 1 }
    });
    
    res.json({ success: true, data: cert });
  } catch (err: any) {
    console.error('Error creating certificate:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/bulk', async (req, res) => {
  try {
    const { certificates } = req.body;
    if (!Array.isArray(certificates) || certificates.length === 0) {
      return res.status(400).json({ success: false, message: 'No certificates provided' });
    }

    let seq = await prisma.certificateSequence.findUnique({ where: { type: 'GLOBAL' } });
    if (!seq) {
      seq = await prisma.certificateSequence.create({ data: { type: 'GLOBAL', nextSerial: 1 } });
    }
    let currentSerial = seq.nextSerial;

    const createdCerts = [];
    
    for (const data of certificates) {
      const date = new Date();
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const level = data.programme?.toLowerCase().includes('bba') ? 'UG' : 'PG';
      const referenceNumber = `NB/CIO/${year}/${month}/${level}/${currentSerial}`;
      
      let sendToEmail = '';
      let sendCcEmail = '';
      if (data.managerEmail && data.managerEmail.trim() !== '') {
        sendToEmail = data.managerEmail;
        sendCcEmail = `internships@northbridge.demo, ${data.studentEmail || ''}`;
      } else {
        sendToEmail = data.studentEmail || '';
        sendCcEmail = 'internships@northbridge.demo';
      }

      const cert = await prisma.certificate.create({
        data: {
          ...data,
          serialNumber: currentSerial,
          referenceNumber,
          sendToEmail,
          sendCcEmail
        }
      });
      createdCerts.push(cert);
      currentSerial++;
    }

    // Update global sequence
    await prisma.certificateSequence.update({
      where: { type: 'GLOBAL' },
      data: { nextSerial: currentSerial }
    });
    
    res.json({ success: true, data: createdCerts });
  } catch (err: any) {
    console.error('Error in bulk create:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
    
    const oldCert = await prisma.certificate.findUnique({ where: { id } });
    if (!oldCert) {
      return res.status(404).json({ success: false, message: 'Not found' });
    }

    const cert = await prisma.certificate.update({
      where: { id },
      data
    });
    
    let returnedPdfBase64 = null;

    // Regenerate PDF synchronously for instant download, sync to Drive asynchronously
    if (data.customContent && process.env.GOOGLE_APPS_SCRIPT_URL) {
      try {
        console.log(`Starting PDF generation for certificate ${id} (isCancelled: ${cert.isCancelled})...`);
        const pdfBuffer = await generatePdfFromHtml(data.customContent, cert.isCancelled);
        console.log(`PDF generated. Size: ${pdfBuffer.length} bytes.`);
        
        returnedPdfBase64 = `data:application/pdf;base64,${pdfBuffer.toString('base64')}`;

        const safeName = (cert.studentName || 'Student').replace(/\s+/g, '_');
        const safeAdm = (cert.admissionNo || 'Adm').replace(/\s+/g, '_');
        const fileName = `${safeName}_${safeAdm}_${cert.type}.pdf`;
        const folderId = driveFolderFor(cert.type);

        // Fire and forget the Drive upload to prevent hanging the UI!
        (async () => {
          try {
            console.log(`Uploading ${fileName} to Drive in background...`);
            const response = await fetch(process.env.GOOGLE_APPS_SCRIPT_URL as string, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                secret: process.env.GOOGLE_APPS_SCRIPT_SECRET,
              action: 'upload',
                fileName,
                fileBase64: returnedPdfBase64,
                folderId,
                oldFileId: null
              })
            });
            const result = await response.json();
            
            if (result.fileId) {
              console.log(`Uploaded successfully. New Drive ID: ${result.fileId}`);
              await prisma.certificate.update({
                where: { id: cert.id },
                data: { pdfBase64: `drive:${result.fileId}` }
              });
              
              // Delete old file if successful
              if (oldCert.pdfBase64 && oldCert.pdfBase64.startsWith('drive:')) {
                const oldDriveId = oldCert.pdfBase64.replace('drive:', '');
                console.log(`Deleting old Drive file: ${oldDriveId}`);
                await fetch(process.env.GOOGLE_APPS_SCRIPT_URL as string, {
                  method: 'POST', headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ secret: process.env.GOOGLE_APPS_SCRIPT_SECRET,
              action: 'delete', fileId: oldDriveId })
                }).catch(() => {});
              }
            } else {
              console.error('Background Google Drive upload failed:', result);
            }
          } catch (bgErr) {
            console.error('Background sync failed:', bgErr);
          }
        })();

      } catch (e: any) {
        console.error(`PDF generation failed for ${cert.referenceNumber}:`, e);
        return res.status(500).json({ success: false, message: `PDF Generation Failed: ${e.message}` });
      }
    }
    
    res.json({ success: true, data: cert, pdfBase64: returnedPdfBase64 });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── RESEQUENCE HELPER ─────────────────────────────────────────────────────────
// After any deletion, reassign serial numbers 1,2,3... to all remaining
// certificates (ordered by createdAt) and rebuild their reference numbers.
async function resequenceCertificates() {
  const allCerts = await prisma.certificate.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, programme: true, createdAt: true, referenceNumber: true, customContent: true }
  });

  for (let i = 0; i < allCerts.length; i++) {
    const cert = allCerts[i];
    const newSerial = i + 1;
    const date = new Date(cert.createdAt);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const level = cert.programme?.toLowerCase().includes('bba') ? 'UG' : 'PG';
    const newRef = `NB/CIO/${year}/${month}/${level}/${newSerial}`;

    // If customContent contains the old reference number, update it
    let updatedCustomContent = cert.customContent;
    if (updatedCustomContent && cert.referenceNumber && cert.referenceNumber !== newRef) {
      updatedCustomContent = updatedCustomContent.replace(
        new RegExp(cert.referenceNumber.replace(/\//g, '\\/'), 'g'),
        newRef
      );
    }

    await prisma.certificate.update({
      where: { id: cert.id },
      data: {
        serialNumber: newSerial,
        referenceNumber: newRef,
        ...(updatedCustomContent !== cert.customContent ? { customContent: updatedCustomContent } : {})
      }
    });
  }

  // Update global sequence to next available number
  const nextSerial = allCerts.length + 1;
  await prisma.certificateSequence.upsert({
    where: { type: 'GLOBAL' },
    update: { nextSerial },
    create: { type: 'GLOBAL', nextSerial }
  });
}

async function shiftCertificatesAfter(deletedSerialNumber: number, count: number = 1) {
  const subsequentCerts = await prisma.certificate.findMany({
    where: { serialNumber: { gt: deletedSerialNumber } },
    orderBy: { serialNumber: 'asc' }
  });

  for (const cert of subsequentCerts) {
    const newSerial = cert.serialNumber - count;
    const date = new Date(cert.createdAt);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const level = cert.programme?.toLowerCase().includes('bba') ? 'UG' : 'PG';
    const newRef = `NB/CIO/${year}/${month}/${level}/${newSerial}`;

    let updatedCustomContent = cert.customContent;
    if (updatedCustomContent && cert.referenceNumber && cert.referenceNumber !== newRef) {
      updatedCustomContent = updatedCustomContent.replace(
        new RegExp(cert.referenceNumber.replace(/\//g, '\\/'), 'g'),
        newRef
      );
    }

    // Safely update DB without triggering a unique constraint error
    await prisma.certificate.update({
      where: { id: cert.id },
      data: {
        serialNumber: newSerial,
        referenceNumber: newRef,
        ...(updatedCustomContent !== cert.customContent ? { customContent: updatedCustomContent } : {})
      }
    });

    // Run PDF generation and upload in the background to not block the current loop or request
    if (updatedCustomContent && process.env.GOOGLE_APPS_SCRIPT_URL) {
      (async () => {
        try {
          if (cert.pdfBase64 && cert.pdfBase64.startsWith('drive:')) {
            const oldDriveId = cert.pdfBase64.replace('drive:', '');
            await fetch(process.env.GOOGLE_APPS_SCRIPT_URL as string, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ secret: process.env.GOOGLE_APPS_SCRIPT_SECRET,
              action: 'delete', fileId: oldDriveId })
            }).catch(() => {});
          }

          const pdfBuffer = await generatePdfFromHtml(updatedCustomContent);
          const safeName = (cert.studentName || 'Student').replace(/\s+/g, '_');
          const safeAdm = (cert.admissionNo || 'Adm').replace(/\s+/g, '_');
          const fileName = `${safeName}_${safeAdm}_${cert.type}.pdf`;
          const folderId = driveFolderFor(cert.type);

          const response = await fetch(process.env.GOOGLE_APPS_SCRIPT_URL as string, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              secret: process.env.GOOGLE_APPS_SCRIPT_SECRET,
              action: 'upload',
              fileName,
              fileBase64: `data:application/pdf;base64,${pdfBuffer.toString('base64')}`,
              folderId,
              oldFileId: null
            })
          });
          const result = await response.json();
          if (result.success && result.fileId) {
            await prisma.certificate.update({
              where: { id: cert.id },
              data: { pdfBase64: `drive:${result.fileId}` }
            });
          }
        } catch (e) {
          console.error('Failed background PDF generation for', cert.id, e);
        }
      })();
    }
  }

  const globalSeq = await prisma.certificateSequence.findUnique({ where: { type: 'GLOBAL' } });
  if (globalSeq && globalSeq.nextSerial > deletedSerialNumber) {
    await prisma.certificateSequence.update({
      where: { type: 'GLOBAL' },
      data: { nextSerial: globalSeq.nextSerial - count }
    });
  }
}

// Admin endpoint to manually trigger resequencing of all existing certificates
router.post('/resequence', async (req, res) => {
  try {
    await resequenceCertificates();
    const seq = await prisma.certificateSequence.findUnique({ where: { type: 'GLOBAL' } });
    res.json({ success: true, message: 'All certificates resequenced successfully', nextSerial: seq?.nextSerial });
  } catch (err: any) {
    console.error('Resequence error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/bulk-delete', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'No IDs provided' });
    }
    
    const certs = await prisma.certificate.findMany({ where: { id: { in: ids } } });
    for (const cert of certs) {
      if (cert.pdfBase64 && cert.pdfBase64.startsWith('drive:') && process.env.GOOGLE_APPS_SCRIPT_URL) {
        fetch(process.env.GOOGLE_APPS_SCRIPT_URL, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ secret: process.env.GOOGLE_APPS_SCRIPT_SECRET,
              action: 'delete', fileId: cert.pdfBase64.replace('drive:', '') })
        }).catch(console.error);
      }
    }

    await prisma.certificate.deleteMany({
      where: { id: { in: ids } }
    });

    // Resequence by shifting specifically based on deleted certificates
    // We sort the deleted certs in descending order of serialNumber
    const sortedCerts = certs.sort((a, b) => b.serialNumber - a.serialNumber);
    for (const deletedCert of sortedCerts) {
      await shiftCertificatesAfter(deletedCert.serialNumber, 1);
    }

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const cert = await prisma.certificate.findUnique({ where: { id: req.params.id } });
    if (cert && cert.pdfBase64 && cert.pdfBase64.startsWith('drive:') && process.env.GOOGLE_APPS_SCRIPT_URL) {
      fetch(process.env.GOOGLE_APPS_SCRIPT_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: process.env.GOOGLE_APPS_SCRIPT_SECRET,
              action: 'delete', fileId: cert.pdfBase64.replace('drive:', '') })
      }).catch(console.error);
    }

    await prisma.certificate.delete({ where: { id: req.params.id } });

    // Shift certificates to close the gap
    if (cert) {
      await shiftCertificatesAfter(cert.serialNumber, 1);
    }

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/:id/email', async (req, res) => {
  try {
    const { id } = req.params;
    const { pdfBase64, subjectOverride, htmlBodyOverride, toOverride, ccOverride } = req.body;
    
    if (!pdfBase64) {
      return res.status(400).json({ success: false, message: 'PDF data is required' });
    }

    const cert = await prisma.certificate.findUnique({ where: { id } });
    if (!cert) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }

    if (!cert.studentEmail) {
      return res.status(400).json({ success: false, message: 'Student email is not available for this certificate' });
    }

    // Convert base64 to Buffer
    const pdfBuffer = Buffer.from(pdfBase64.split(',')[1] || pdfBase64, 'base64');
    const safeName = (cert.studentName || 'Student').replace(/\s+/g, '_');
    const safeAdm = (cert.admissionNo || 'Adm').replace(/\s+/g, '_');
    const fileName = `${safeName}_${safeAdm}_${cert.type}.pdf`;

    // Upload to Google Drive Shared Folder via Apps Script Web App
    let driveFileId: string | null = null;
    try {
      const folderId = driveFolderFor(cert.type);
      
      const appsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL;
      if (!appsScriptUrl) {
        throw new Error('GOOGLE_APPS_SCRIPT_URL is not defined in .env');
      }

      let oldFileId = null;
      if (cert.pdfBase64 && cert.pdfBase64.startsWith('drive:')) {
        oldFileId = cert.pdfBase64.replace('drive:', '');
      }

      const response = await fetch(appsScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: process.env.GOOGLE_APPS_SCRIPT_SECRET,
              action: 'upload',
          fileName,
          fileBase64: pdfBase64,
          folderId,
          oldFileId
        })
      });

      const result = await response.json();
      if (result.success && result.fileId) {
        driveFileId = result.fileId;
        console.log(`Successfully uploaded to Google Drive via Apps Script: ${driveFileId}`);
      } else {
        throw new Error(result.error || 'Unknown error from Apps Script');
      }
    } catch (driveErr) {
      console.error('Failed to upload PDF to Google Drive via Apps Script:', driveErr);
    }

    // Save overridden emails to DB without bloat (unless fallback needed)
    await prisma.certificate.update({
      where: { id },
      data: { 
        pdfBase64: driveFileId ? `drive:${driveFileId}` : pdfBase64,
        ...(toOverride !== undefined ? { sendToEmail: toOverride } : {}),
        ...(ccOverride !== undefined ? { sendCcEmail: ccOverride } : {})
      }
    });

    const emailResult = await sendCertificateEmail({
      id: cert.id,
      type: cert.type,
      studentName: cert.studentName,
      admissionNo: cert.admissionNo,
      programme: cert.programme,
      batch: cert.batch,
      studentEmail: cert.studentEmail,
      managerEmail: cert.managerEmail,
      sendToEmail: toOverride !== undefined ? toOverride : cert.sendToEmail,
      sendCcEmail: ccOverride !== undefined ? ccOverride : cert.sendCcEmail,
      subjectOverride,
      htmlBodyOverride
    }, pdfBuffer, fileName);

    if (emailResult.success) {
      const updated = await prisma.certificate.update({
        where: { id },
        data: {
          emailStatusStudent: emailResult.studentSent ? 'SENT' : 'FAILED',
          emailStatusManager: emailResult.managerSent ? 'SENT' : (cert.managerEmail ? 'FAILED' : 'NOT_AVAILABLE'),
        }
      });
      res.json({ success: true, message: emailResult.message, data: updated });
    } else {
      await prisma.certificate.update({
        where: { id },
        data: {
          emailStatusStudent: 'FAILED',
          emailStatusManager: cert.managerEmail ? 'FAILED' : 'NOT_AVAILABLE',
        }
      });
      res.status(500).json({ success: false, message: emailResult.message });
    }
  } catch (err: any) {
    console.error('Email error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
