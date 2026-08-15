import puppeteer from 'puppeteer-core';
import { Jimp } from 'jimp';
import QRCode from 'qrcode';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const APP_URL = `https://internship-tracker-p08l.onrender.com`;
const ATTACHMENTS_DIR = path.join(__dirname, 'attachments');
const QR_URL = 'https://internship-tracker-p08l.onrender.com/';

const SCREENSHOT_CONFIGS = [
  { name: '1_landing_page', path: '/' },
  { name: '2_login', path: '/login' }, 
  { name: '3_register', path: '/register' },
  { name: '4_forgot_password', path: '/forgot-password' },
  { name: '5_landing_page_scrolled', path: '/' }
];

async function generateQRCode(url) {
  const qrPath = path.join(ATTACHMENTS_DIR, 'qr.png');
  await QRCode.toFile(qrPath, url, {
    width: 150,
    margin: 1,
    color: {
      dark: '#000000',
      light: '#ffffff'
    }
  });
  return qrPath;
}

async function compositeImage(imagePath, qrPath) {
  const image = await Jimp.read(imagePath);
  const qr = await Jimp.read(qrPath);
  
  // Image is already 1024x768 from Puppeteer viewport

  // Place QR code at bottom right
  const x = image.bitmap.width - qr.bitmap.width - 20;
  const y = image.bitmap.height - qr.bitmap.height - 20;
  
  image.composite(qr, x, y);
  await image.write(imagePath);
}

async function run() {
  if (!fs.existsSync(ATTACHMENTS_DIR)) {
    fs.mkdirSync(ATTACHMENTS_DIR);
  }

  console.log('📸 Launching Chrome...');
  const browser = await puppeteer.launch({ 
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });
  
  const page = await browser.newPage();
  await page.setViewport({ width: 1024, height: 768 });

  console.log('Waking up the Render app (waiting 1 minute)...');
  try {
      await page.goto(APP_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await new Promise(r => setTimeout(r, 60000));
  } catch (e) {
      console.log('Initial wake-up navigation error:', e.message);
  }

  console.log('Generating QR code...');
  const qrPath = await generateQRCode(QR_URL);

  for (const config of SCREENSHOT_CONFIGS) {
    console.log(`Taking screenshot for ${config.name}...`);
    const targetUrl = `${APP_URL}${config.path}`;
    try {
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    } catch (e) {
        console.log(`Failed to navigate to ${targetUrl}, Error: ${e.message}`);
    }

    if (config.name === '5_landing_page_scrolled') {
      await page.evaluate(() => window.scrollBy(0, 800));
      await new Promise(r => setTimeout(r, 2000));
    }

    const imagePath = path.join(ATTACHMENTS_DIR, `${config.name}.png`);
    await page.screenshot({ path: imagePath });
    
    console.log(`Overlaying QR code on ${config.name}...`);
    await compositeImage(imagePath, qrPath);
    console.log(`✅ Saved ${config.name}.png`);
  }

  await browser.close();
  
  // Clean up qr image
  try { fs.unlinkSync(qrPath); } catch (e) {}

  console.log('🎉 All attachments generated successfully in the /attachments folder!');
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
