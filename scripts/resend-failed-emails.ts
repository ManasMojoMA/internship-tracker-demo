import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

// Setup Transporter (Same logic as email.service.ts)
const EMAIL_HOST = process.env.EMAIL_HOST?.replace(/^['"]|['"]$/g, '');
const EMAIL_PORT = parseInt(process.env.EMAIL_PORT?.replace(/^['"]|['"]$/g, '') || '587', 10);
const EMAIL_USER = process.env.EMAIL_USER?.replace(/^['"]|['"]$/g, '');
const EMAIL_PASS = process.env.EMAIL_PASS?.replace(/^['"]|['"]$/g, '');
const EMAIL_FROM = process.env.EMAIL_FROM?.replace(/^['"]|['"]$/g, '') || 'GU_SOB Internship Portal <noreply.gusob@gmail.com>';

if (!EMAIL_HOST || !EMAIL_USER || !EMAIL_PASS) {
  console.error("❌ Missing SMTP credentials in .env file.");
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: EMAIL_HOST,
  port: EMAIL_PORT,
  secure: EMAIL_PORT === 465,
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASS,
  },
  pool: true, // Use connection pool
  maxConnections: 5,
  maxMessages: 100,
});

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function processTsv(filePath: string) {
  if (!fs.existsSync(filePath)) {
    console.log(`⚠️ File not found: ${filePath}`);
    return;
  }

  console.log(`\n📄 Processing file: ${filePath}`);
  const results: any[] = [];
  
  return new Promise<void>((resolve, reject) => {
    fs.readFile(filePath, 'utf-8', async (err, fileContent) => {
      if (err) return reject(err);

      const parsed = Papa.parse(fileContent, {
        header: true,
        delimiter: '\t',
        skipEmptyLines: true,
      });

      console.log(`✅ Parsed ${parsed.data.length} rows.`);
      let successCount = 0;
      let failCount = 0;

      for (const rawRow of parsed.data) {
        const row = rawRow as any;
        const status = row['Status']?.trim();
        if (status === 'Failed' || status === 'Pending') {
          const to = row['To']?.trim();
          const subject = row['Subject']?.trim();
          const body = row['Body']?.trim();
          const cc = row['CC']?.trim();

          if (!to || !subject || !body) {
            console.log(`⚠️ Skipping row with missing data: To=${to}, Subject=${subject}`);
            continue;
          }

          try {
            await transporter.sendMail({
              from: EMAIL_FROM,
              to: to,
              cc: cc ? cc : undefined,
              subject: subject,
              html: body,
            });
            console.log(`📧 SUCCESS: Sent "${subject}" to ${to}`);
            successCount++;
            
            // Small delay to prevent spamming the SMTP server
            await sleep(500); 
          } catch (err: any) {
            console.error(`❌ FAILED: Could not send "${subject}" to ${to}. Error: ${err.message}`);
            failCount++;
          }
        }
      }
      
      console.log(`\n🎉 Finished processing ${filePath}`);
      console.log(`   - Successfully Sent: ${successCount}`);
      console.log(`   - Failed to Send: ${failCount}`);
      resolve();
    });
  });
}

async function main() {
  console.log("🚀 Starting Resend Script...");
  
  try {
    await transporter.verify();
    console.log("✅ SMTP connection verified successfully.");
  } catch (err) {
    console.error("❌ SMTP connection failed:", err);
    process.exit(1);
  }

  const files = [
    path.join(process.cwd(), 'Summer Internship Progress (SIP) - (Responses) - Email_Queue.tsv'),
    path.join(process.cwd(), 'Summer Internship Progress (SIP) - (Responses) - Cert_Email_Queue.tsv')
  ];

  for (const file of files) {
    await processTsv(file);
  }
  
  console.log("\n✅ All files processed successfully.");
  process.exit(0);
}

main().catch(console.error);
