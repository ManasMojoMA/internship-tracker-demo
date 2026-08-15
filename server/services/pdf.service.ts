import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import fs from 'fs';
import path from 'path';

/**
 * Chrome, two ways.
 *
 * puppeteer's own bundled Chrome is ~300MB — larger on its own than the 250MB a
 * Vercel function is allowed. @sparticuz/chromium is a Chromium stripped down for
 * Lambda-style environments, which is what a Vercel function is, and it fits.
 *
 * Locally there is no Lambda, so it falls back to whatever Chrome is already on
 * the machine. Set PUPPETEER_EXECUTABLE_PATH if yours lives somewhere unusual.
 */
const isServerless = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME,
);

const LOCAL_CHROME_CANDIDATES = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean) as string[];

async function launchBrowser() {
  if (isServerless) {
    return puppeteer.launch({
      args: chromium.args,
      executablePath: await chromium.executablePath(),
      headless: true,
    });
  }

  const local = LOCAL_CHROME_CANDIDATES.find((p) => fs.existsSync(p));
  if (!local) {
    throw new Error(
      'No local Chrome found for PDF generation. Install Chrome, or set ' +
        'PUPPETEER_EXECUTABLE_PATH to its location.',
    );
  }
  return puppeteer.launch({
    executablePath: local,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

export async function generatePdfFromHtml(customContent: string, isCancelled: boolean = false): Promise<Buffer> {
  let bgBase64 = '';
  let cancelledBase64 = '';

  // The letterhead is an SVG now — the original was the real institution's
  // artwork. Both the public/ and dist/ locations are still checked because dev
  // serves from one and the build output from the other.
  const LETTERHEAD = 'letterhead-bg.svg';

  try {
    const candidates = [
      path.join(process.cwd(), 'public', LETTERHEAD),
      path.join(process.cwd(), 'dist', LETTERHEAD),
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    if (found) {
      bgBase64 = fs.readFileSync(found).toString('base64');
    }

    if (isCancelled) {
      const cancelledPath = path.join(process.cwd(), 'public', 'Cancelled.png');
      if (fs.existsSync(cancelledPath)) {
        cancelledBase64 = fs.readFileSync(cancelledPath).toString('base64');
      } else {
        const rootPath = path.join(process.cwd(), 'Cancelled.png');
        if (fs.existsSync(rootPath)) {
          cancelledBase64 = fs.readFileSync(rootPath).toString('base64');
        }
      }
    }
  } catch (e) {
    console.error('Failed to load certificate assets', e);
  }

  const bgStyle = bgBase64 ? `background-image: url('data:image/svg+xml;base64,${bgBase64}');` : '';

  // We need to wrap the customContent in a full HTML document with Tailwind CSS and fonts
  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Certificate</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <style>
        body { margin: 0; padding: 0; }
        /* Reset container to exact dimensions for A4 at 96 DPI */
        .pdf-container {
          width: 794px;
          height: 1123px;
          position: relative;
          background-color: white;
          ${bgStyle}
          background-size: 100% 100%;
          background-repeat: no-repeat;
          background-position: center;
          font-family: "Times New Roman", Times, serif;
          overflow: hidden;
        }
        .content-wrapper {
          position: absolute;
          top: 180px;
          bottom: 120px;
          left: 90px;
          right: 90px;
          overflow: hidden;
        }
        .watermark-wrapper {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          z-index: 50;
        }
      </style>
    </head>
    <body>
      <div class="pdf-container">
        <div class="content-wrapper">
          ${customContent}
        </div>
        ${isCancelled && cancelledBase64 ? `
          <div class="watermark-wrapper">
            <img src="data:image/png;base64,${cancelledBase64}" style="max-width: 70%; max-height: 70%; opacity: 0.35; object-fit: contain;" />
          </div>
        ` : ''}
      </div>
    </body>
    </html>
  `;

  const browser = await launchBrowser();

  try {
    const page = await browser.newPage();
    
    // Set viewport to exact dimensions
    await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });

    // Load HTML and wait for network requests (fonts, images) to finish
    await page.setContent(html, { waitUntil: 'load' });

    // Generate PDF buffer
    // using page.pdf to output standard A4 PDF directly, but wait...
    // The frontend was converting an image of the DOM to a PDF to maintain absolute exactness.
    // If we use page.pdf(), we get a standard text PDF, which is better quality anyway!
    // But we must ensure it matches the 794x1123 aspect ratio.
    const pdfUint8Array = await page.pdf({
      width: '794px',
      height: '1123px',
      printBackground: true,
      pageRanges: '1'
    });
    
    return Buffer.from(pdfUint8Array);
  } finally {
    await browser.close();
  }
}
