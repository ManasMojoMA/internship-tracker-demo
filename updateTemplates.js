const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Clearing customContent from all existing certificates...');
  const result = await prisma.certificate.updateMany({
    data: {
      customContent: null
    }
  });
  console.log(`Successfully updated ${result.count} certificates. They will now automatically use the new template.`);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
}).finally(async () => {
  await prisma.$disconnect();
});
