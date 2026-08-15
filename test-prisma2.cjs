const pc = require('@prisma/client');
console.log("From @prisma/client:", pc.PrismaClient.toString());

const pc2 = require('.prisma/client/index.js');
console.log("From .prisma/client/index.js:", pc2.PrismaClient.toString());

console.log("Are they same?", pc.PrismaClient === pc2.PrismaClient);

try {
  const p = new pc2.PrismaClient();
  console.log('pc2 instantiated');
} catch(e) {
  console.log('pc2 error:', e.message);
}
