import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// The Vercel Neon integration sets DATABASE_URL (and POSTGRES_URL as an alias).
const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

if (!url) {
  throw new Error("DATABASE_URL is not set. Attach Neon to the Vercel project and copy it into .env.local.");
}

export const db = drizzle(neon(url), { schema });
export { schema };
