// Prints seeded zones for a quick sanity check. Run: pnpm -s tsx scripts/list-zones.ts
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

config({ path: ".env.local", quiet: true });
const sql = neon(process.env.DATABASE_URL!);

async function main() {
  const rows = await sql`select id, area_id, name_en, name_hi, capacity_4w, capacity_2w, fee_per_hour, verified_by_nmc, length_m, dist_to_centre_m from zones order by area_id, id`;
  for (const r of rows) console.log(`${r.id}\t${r.area_id}\t${r.name_en} | ${r.name_hi}\t4w:${r.capacity_4w} 2w:${r.capacity_2w}\t₹${r.fee_per_hour}\t${r.verified_by_nmc ? "NMC" : "proposed"}\t${r.length_m}m\t${r.dist_to_centre_m}m`);
}
main();
