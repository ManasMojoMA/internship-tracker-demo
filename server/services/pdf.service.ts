import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';

export async function generatePdfFromHtml(customContent: string, isCancelled: boolean = false): Promise<Buffer> {
  let bgBase64 = '';
  let cancelledBase64 = '';

  try {
    const bgPath = path.join(process.cwd(), 'public', 'letterhead-bg.png');
    if (fs.existsSync(bgPath)) {
      bgBase64 = fs.readFileSync(bgPath).toString('base64');
    } else {
      const distBgPath = path.join(process.cwd(), 'dist', 'letterhead-bg.png');
      if (fs.existsSync(distBgPath)) {
        bgBase64 = fs.readFileSync(distBgPath).toString('base64');
      }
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

  const bgStyle = bgBase64 ? `background-image: url('data:image/png;base64,${bgBase64}');` : '';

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

  // Launch a headless browser using standard puppeteer
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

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
