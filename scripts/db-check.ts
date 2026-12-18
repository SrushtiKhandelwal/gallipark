// Quick connectivity check: lists tables in the Neon database. Run: pnpm db:check
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

config({ path: ".env.local", quiet: true });

async function main() {
  const sql = neon(process.env.DATABASE_URL!);
  const started = Date.now();
  const rows = await sql`select table_name from information_schema.tables where table_schema = 'public' order by table_name`;
  console.log(`connected in ${Date.now() - started} ms`);
  console.log("tables:", rows.map((r) => r.table_name).join(", "));
}

main().catch((e) => {
  console.error("DB check failed:", e.message);
  process.exit(1);
});
