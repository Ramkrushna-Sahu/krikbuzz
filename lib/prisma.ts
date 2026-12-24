import { PrismaClient } from "@prisma/client";

type BallsCacheEntry = {
  expiresAt: number;
  balls: unknown[];
};

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  krikbuzzBallsCache?: Map<string, BallsCacheEntry>;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

const ballsCache =
  globalForPrisma.krikbuzzBallsCache ??
  (globalForPrisma.krikbuzzBallsCache = new Map<string, BallsCacheEntry>());

export function getCachedBalls<T>(key: string): T[] | null {
  const entry = ballsCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    ballsCache.delete(key);
    return null;
  }
  return entry.balls as T[];
}

export function setCachedBalls<T>(key: string, balls: T[], ttlMs = 2500) {
  ballsCache.set(key, { expiresAt: Date.now() + ttlMs, balls });
}

export function invalidateBallsCache(matchId: string) {
  for (const key of ballsCache.keys()) {
    if (key.startsWith(`${matchId}:`)) {
      ballsCache.delete(key);
    }
  }
}