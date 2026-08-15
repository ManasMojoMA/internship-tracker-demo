const { getPrismaClient } = require('@prisma/client/runtime/client.js');
const fs = require('fs');
fs.writeFileSync('getPrismaClient.txt', getPrismaClient.toString(), 'utf8');
