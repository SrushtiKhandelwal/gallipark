import "server-only";
import { z } from "zod";

/** JSON error response. */
export function jsonError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/** Parse and validate a JSON body; returns [data, errorResponse]. */
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<[z.infer<T>, null] | [null, Response]> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return [null, jsonError("Invalid JSON body")];
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return [null, jsonError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "))];
  return [parsed.data, null];
}

export const deviceIdSchema = z.string().min(8).max(64);
export const vehicleSchema = z.enum(["2w", "4w"]);

/** Read ?vehicle= with a default of 4w. */
export function vehicleParam(url: URL): "2w" | "4w" {
  return url.searchParams.get("vehicle") === "2w" ? "2w" : "4w";
}
