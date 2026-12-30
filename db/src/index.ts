import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../generated/prisma/client";

export { PrismaClient };
export type { Prisma } from "../generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  proposoraPrisma?: PrismaClient;
  proposoraPgPool?: Pool;
};

export function getDb(): PrismaClient {
  if (globalForPrisma.proposoraPrisma) return globalForPrisma.proposoraPrisma;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const pool = globalForPrisma.proposoraPgPool ?? new Pool({ connectionString });
  const client = new PrismaClient({ adapter: new PrismaPg(pool) });
  globalForPrisma.proposoraPgPool = pool;

  globalForPrisma.proposoraPrisma = client;
  return client;
}
