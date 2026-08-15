import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pkg from 'pg';
import dotenv from 'dotenv';
dotenv.config();
const { Pool } = pkg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });
async function run() {
  const notMigrated = await prisma.certificate.count({
    where: {
      NOT: { pdfBase64: { startsWith: 'drive:' } },
      pdfBase64: { not: null, notIn: [''] }
    }
  });
  console.log('Not migrated certificates:', notMigrated);
  await prisma.$disconnect();
  await pool.end();
}
run();
