import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { jsonError, parseBody } from "@/lib/server/api";

const body = z.object({ status: z.enum(["open", "reviewed", "dismissed"]) });

/**
 * PATCH /api/flags/:id {status} -> NMC marks a flag reviewed / dismissed (or re-opens it).
 * Demo mode: no login, same as the rest of the NMC dashboard.
 */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return jsonError("Invalid flag id");
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const [row] = await db
    .update(schema.flags)
    .set({ status: data.status, reviewedAt: data.status === "open" ? null : new Date() })
    .where(eq(schema.flags.id, id))
    .returning({ id: schema.flags.id, status: schema.flags.status, reviewedAt: schema.flags.reviewedAt });
  if (!row) return jsonError("Flag not found", 404);
  return Response.json({ ok: true, flag: row });
}
