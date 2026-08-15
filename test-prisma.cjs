const pc = require('@prisma/client');
console.log(Object.keys(pc));
console.log('Is PrismaClient present?', !!pc.PrismaClient);

try {
  const prisma = new pc.PrismaClient();
  console.log('Instantiated successfully');
} catch(e) {
  console.error(e.message);
}
