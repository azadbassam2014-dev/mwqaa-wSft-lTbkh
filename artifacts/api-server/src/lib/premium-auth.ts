import { clerkClient } from "@clerk/express";

const ADMIN_CACHE_TTL_MS = 60_000;
const adminCache = new Map<string, { isAdmin: boolean; expiresAt: number }>();

export async function isConfiguredAdmin(userId: string): Promise<boolean> {
  const configuredEmail = process.env.PREMIUM_ADMIN_EMAIL?.trim().toLowerCase();
  if (!configuredEmail) return false;

  const cached = adminCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.isAdmin;

  const user = await clerkClient.users.getUser(userId);
  const isAdmin = user.emailAddresses.some(
    (entry) => entry.emailAddress.trim().toLowerCase() === configuredEmail,
  );
  adminCache.set(userId, {
    isAdmin,
    expiresAt: Date.now() + ADMIN_CACHE_TTL_MS,
  });
  return isAdmin;
}
