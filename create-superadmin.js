import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './src/generated/prisma/client.ts';

const connectionString = process.env.DATABASE_URL;
const email = (process.env.SUPERADMIN_EMAIL || 'superadmin@trackmycursor.com').trim().toLowerCase();
const password = process.env.SUPERADMIN_PASSWORD || 'trackmycursor003';
if (!connectionString) {
  throw new Error('Set DATABASE_URL in environment or .env file.');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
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

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { password: hashedPassword, role: 'SUPERADMIN' }
    });
    console.log(`Superadmin ${email} password updated.`);
  } else {
    await prisma.user.create({
      data: {
        email,
        name: 'Super Admin',
        password: hashedPassword,
        role: 'SUPERADMIN',
        companyId: superadminCompany.id,
      },
    });
    console.log(`Superadmin ${email} created.`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
