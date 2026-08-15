import { drive as driveApi, auth as driveAuth, type drive_v3 } from '@googleapis/drive';
import { googlePrivateKey } from './google-auth';

// The full 'googleapis' package is 190MB installed — well over Vercel's 250MB
// function limit on its own. Only two Drive calls were ever needed, and the
// scoped @googleapis/drive package covers them in a few MB. Sheets already used
// the small google-spreadsheet library, so nothing else depended on the bundle.
import stream from 'stream';
import dotenv from 'dotenv';
dotenv.config();

const credentials = {
  client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  private_key: googlePrivateKey()?.replace(/\\n/g, '\n'),
};

const auth = new driveAuth.GoogleAuth({
  credentials,
  scopes: ['https://www.googleapis.com/auth/drive.file'],
});

const drive = driveApi({ version: 'v3', auth });

/**
 * Uploads a PDF to Google Drive in a specific folder.
 * @param fileBuffer The PDF buffer
 * @param fileName The name of the file
 * @param folderId The Google Drive Folder ID
 * @returns The File ID of the uploaded file
 */
export async function uploadPdfToDrive(fileBuffer: Buffer, fileName: string, folderId: string): Promise<string> {
  const bufferStream = new stream.PassThrough();
  bufferStream.end(fileBuffer);

  const fileMetadata: drive_v3.Schema$File = {
    name: fileName,
    parents: [folderId]
  };

  const media = {
    mimeType: 'application/pdf',
    body: bufferStream,
  };

  const response = await drive.files.create({
    requestBody: fileMetadata,
    media: media,
    fields: 'id',
  });

  return response.data.id!;
}

/**
 * Generates a public webViewLink for a file.
 */
export async function getPdfLink(fileId: string): Promise<string> {
  // Construct the download link directly using the fileId
  // This bypasses the need for the Service Account to have API access to files it didn't create
  return `https://drive.google.com/uc?export=download&id=${fileId}`;
}
