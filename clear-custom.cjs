const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function clearCustomContent() {
  try {
    const res = await prisma.certificate.updateMany({
      data: {
        customContent: null
      }
    });
    console.log(`Successfully cleared customContent for ${res.count} certificates.`);
  } catch (error) {
    console.error('Failed to update DB:', error);
  } finally {
    await prisma.$disconnect();
  }
}

clearCustomContent();
