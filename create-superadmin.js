import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './src/generated/prisma/client.ts';

const connectionString = process.env.DATABASE_URL;
const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SUPERADMIN_PASSWORD;
if (!connectionString || !email || !password || password.length < 12) {
  throw new Error('Set DATABASE_URL, SUPERADMIN_EMAIL and a SUPERADMIN_PASSWORD of at least 12 characters.');
}

const prisma = connectionString.startsWith('file:')
  ? new PrismaClient()
  : new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new Error('That email is already registered.');
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  
  let superadminCompany = await prisma.company.findFirst({
    where: { name: 'Superadmin HQ' }
  });

  if (!superadminCompany) {
    superadminCompany = await prisma.company.create({
      data: {
        name: 'Superadmin HQ',
      }
    });
  }

  await prisma.user.create({
    data: {
      email,
      name: 'Super Admin',
      password: hashedPassword,
      role: 'SUPERADMIN',
      companyId: superadminCompany.id,
    },
  });

  console.log('Superadmin created.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
