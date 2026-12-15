// Cliente Prisma único. Sem DATABASE_URL o jogo roda normalmente, só não grava.
import pkg from '@prisma/client';

const { PrismaClient } = pkg;

export const dbEnabled = Boolean(process.env.DATABASE_URL);
export const prisma = dbEnabled ? new PrismaClient() : null;