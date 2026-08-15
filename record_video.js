import puppeteer from 'puppeteer-core';
import { PuppeteerScreenRecorder } from 'puppeteer-screen-recorder';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const APP_URL = 'https://internship-tracker-p08l.onrender.com';
const ATTACHMENTS_DIR = path.join(__dirname, 'attachments');
const SAVE_PATH = path.join(ATTACHMENTS_DIR, 'app_flow_recording.mp4');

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

  const recorder = new PuppeteerScreenRecorder(page, {
    fps: 30,
    quality: 100,
  });

  console.log('Waking up the app (waiting 40s)...');
  try {
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await new Promise(r => setTimeout(r, 40000));
  } catch (e) {
    console.log('Wait over, proceeding.', e.message);
  }
  
  console.log('🎥 Starting recording...');
  await recorder.start(SAVE_PATH);
  
  console.log('Hovering/Viewing landing page...');
  await new Promise(r => setTimeout(r, 2000));
  
  console.log('Scrolling down landing page...');
  await page.evaluate(() => window.scrollTo({ top: 800, behavior: 'smooth' }));
  await new Promise(r => setTimeout(r, 4000));
  
  console.log('Scrolling up...');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await new Promise(r => setTimeout(r, 3000));
  
  console.log('Navigating to Registration...');
  await page.goto(APP_URL + '/register', { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 4000));
  
  console.log('Navigating to Login...');
  await page.goto(APP_URL + '/login', { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 4000));

  console.log('Navigating to Forgot Password...');
  await page.goto(APP_URL + '/forgot-password', { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 3000));
  
  console.log('Navigating back to Home...');
  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 3000));
  
  console.log('⏹️ Stopping recording...');
  await recorder.stop();
  await browser.close();
  console.log('🎉 Recording saved to ' + SAVE_PATH);
}

run().catch(e => {
  console.error(e);
  process.exit(1);
});
