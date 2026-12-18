// Updates Hindi/Marathi zone names in place (no wipe). Run: pnpm -s tsx scripts/localize-names.ts
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { localizedZoneNames } from "./names";

config({ path: ".env.local", quiet: true });
const sql = neon(process.env.DATABASE_URL!);

async function main() {
  const zones = await sql`select id, name_en, landmark from zones order by id`;
  let updated = 0;
  for (const z of zones) {
    const en = z.name_en as string;
    const isLandmarkName = en.startsWith("Lane near ");
    const names = localizedZoneNames(isLandmarkName ? null : en, isLandmarkName ? (z.landmark as string) : null);
    if (!names) continue;
    await sql`update zones set name_hi = ${names.hi}, name_mr = ${names.mr} where id = ${z.id}`;
    updated++;
    console.log(z.id, en, "→", names.hi, "/", names.mr);
  }
  console.log("updated", updated);
}
main();
