/**
 * Instância única do Prisma Client (Prisma 7 + driver adapter do node-postgres).
 */
import { PrismaPg } from '@prisma/adapter-pg';

import { env } from '../config/env';
import { PrismaClient } from '../generated/prisma/client';

export function createPrismaClient(connectionString: string = env.DATABASE_URL): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export const prisma = createPrismaClient();

/** Cliente de transação interativa (`prisma.$transaction(async (tx) => ...)`). */
export type TransactionClient = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];
/** Aceita tanto o cliente "normal" quanto o de uma transação. */
export type DbClient = PrismaClient | TransactionClient;
