const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma.emailQueue.findMany({ orderBy: { createdAt: 'desc' }, take: 2 }).then(console.log).catch(console.error).finally(() => prisma.$disconnect());
