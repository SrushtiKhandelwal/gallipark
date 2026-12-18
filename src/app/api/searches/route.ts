import { z } from "zod";
import { db, schema } from "@/db";
import { deviceIdSchema, parseBody } from "@/lib/server/api";
import { hashDevice } from "@/lib/server/queries";

const body = z.object({
  areaId: z.string().max(40).nullable(),
  query: z.string().max(200).optional(),
  lang: z.enum(["en", "hi", "mr"]).default("en"),
  voice: z.boolean().default(false),
  deviceId: deviceIdSchema,
});

/** POST /api/searches -> log a driver search (adoption, language and voice metrics). */
export async function POST(req: Request) {
  const [data, err] = await parseBody(req, body);
  if (err) return err;
  const [row] = await db
    .insert(schema.searches)
    .values({ areaId: data.areaId, query: data.query ?? null, lang: data.lang, voice: data.voice, deviceHash: hashDevice(data.deviceId) })
    .returning({ id: schema.searches.id, createdAt: schema.searches.createdAt });
  return Response.json({ ok: true, search: row }, { status: 201 });
}
