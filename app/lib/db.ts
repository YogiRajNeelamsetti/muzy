import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined
}

function createPrismaClient() {
    return new PrismaClient({
        datasources: {
            db: {
                url: process.env.DATABASE_URL || process.env.DIRECT_DATABASE_URL
            }
        }
    })
}

export const prismaClient = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prismaClient