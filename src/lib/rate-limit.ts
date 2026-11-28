import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";

/**
 * Fixed-window rate limiter backed by Postgres (works across serverless instances).
 * Returns true if the request is allowed.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, count, window_start) values (${key}, 1, now())
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then now() else rate_limits.window_start end
    returning count`);
  const count = Number(rows.rows[0]?.count ?? 0);
  return count <= limit;
}

/**
 * Client IP. On Vercel, x-real-ip / x-vercel-forwarded-for are set by Vercel's edge from the
 * actual connection (a client can't choose them), so they're preferred over x-forwarded-for.
 */
export function clientIpFrom(h: Headers): string {
  const first = (v: string | null) => v?.split(",")[0]?.trim() || null;
  return first(h.get("x-real-ip")) ?? first(h.get("x-vercel-forwarded-for")) ?? first(h.get("x-forwarded-for")) ?? "unknown";
}

export async function clientIp(): Promise<string> {
  return clientIpFrom(await headers());
}

export const LIMITS = {
  loginPerIp: { limit: 30, windowSeconds: 15 * 60 },
  signupPerIp: { limit: 10, windowSeconds: 60 * 60 },
  resetPerIp: { limit: 15, windowSeconds: 60 * 60 },
} as const;
