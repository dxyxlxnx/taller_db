import { PrismaClient } from '@prisma/client';
import 'dotenv/config';

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export const testConnection = async () => {
  try {
    await prisma.$connect();
    console.log(`PostgreSQL connected successfully via Prisma to database "${process.env.DB_NAME || 'taller_db'}"`);
  } catch (error) {
    console.error('Error connecting to PostgreSQL via Prisma:', error.message);
  }
};
