import { initializeSheets, getDoc, findUserByEmail, clearUsersCache } from '../server/services/sheets.service';
import * as dotenv from 'dotenv';
import path from 'path';

const envPath = path.resolve(process.cwd(), '.env');
dotenv.config({ path: envPath });

async function run() {
  await initializeSheets();
  const user = await findUserByEmail('coordinator@northbridge.demo');
  if (user) {
    console.log('Current user details:', {
      email: user.email,
      role: user.role,
    });
    console.log('Upgrading role to master_admin...');
    user._row.set('Role', 'master_admin');
    await user._row.save();
    clearUsersCache();
    console.log('Upgrade completed successfully!');
  } else {
    console.error('User coordinator@northbridge.demo not found!');
  }
}

run().catch(console.error);
