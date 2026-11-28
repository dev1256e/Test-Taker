import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Add it to .env.local (and to Vercel env vars).");
}

/**
 * Retry a database HTTP request only when the connection could not be opened at all
 * (DNS failure, refused connection). In those cases the query never reached Postgres,
 * so retrying can't run anything twice.
 */
const RETRYABLE = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "UND_ERR_CONNECT_TIMEOUT"]);
neonConfig.fetchFunction = async (input: RequestInfo | URL, init?: RequestInit) => {
  const delays = [200, 500, 1000, 2000, 3000];
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(input, init);
    } catch (err) {
      const code = (err as { cause?: { code?: string } })?.cause?.code;
      if (attempt >= delays.length || !code || !RETRYABLE.has(code)) throw err;
      await new Promise((r) => setTimeout(r, delays[attempt]));
    }
  }
};

const sql = neon(process.env.DATABASE_URL);

export const db = drizzle({ client: sql, schema });
export { schema };
