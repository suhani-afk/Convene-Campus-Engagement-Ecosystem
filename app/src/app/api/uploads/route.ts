import { NextResponse } from "next/server";
import { saveUpload, removeUpload } from "@/lib/upload-storage";
import sharp from "sharp";
import { requireActor } from "@/lib/session";
import { id, transaction } from "@/lib/sqlite";
import {
  assertSameOrigin,
  limitedBody,
  errorResponse,
  privateHeaders,
} from "@/lib/http";
import { fail } from "@/lib/errors";
import { getActor } from "@/lib/authorization";
import { rateLimit } from "@/lib/rate-limit";
export const runtime = "nodejs";
export async function POST(request: Request) {
  let savedPath: string | undefined;
  try {
    assertSameOrigin(request);
    const actor = await requireActor();
    await rateLimit(`upload:${actor.authId}`, 12, 3600000);
    const bytes = await limitedBody(request, 6 * 1024 * 1024);
    const form = await new Request(request.url, {
      method: "POST",
      headers: { "content-type": request.headers.get("content-type") || "" },
      body: bytes,
    }).formData();
    const file = form.get("file");
    fail(file instanceof File, "Choose an image.");
    fail(
      file.size > 0 && file.size <= 5 * 1024 * 1024,
      "Choose an image of up to 5 MB.",
    );
    fail(
      ["image/jpeg", "image/png", "image/webp"].includes(file.type),
      "Only JPEG, PNG and WebP images are supported.",
    );
    const input = Buffer.from(await file.arrayBuffer());
    const image = sharp(input, { limitInputPixels: 20000000 });
    const meta = await image.metadata();
    fail(
      ["jpeg", "png", "webp"].includes(meta.format || "") &&
        (meta.pages || 1) === 1,
      "Choose a non-animated JPEG, PNG or WebP image.",
    );
    const output = await image
      .rotate()
      .resize({
        width: 1920,
        height: 1920,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
    const key = id(),
      filename = `${key}.webp`;
    await saveUpload(filename, output);
    savedPath = filename;
    await transaction(async (db) => {
      await getActor(db, actor.authId, actor.version);
      await db
        .prepare(
          "INSERT INTO uploads(id,owner_id,filename,mime_type,size) VALUES(?,?,?,'image/webp',?)",
        )
        .run(key, actor.authId, filename, output.length);
    });
    return NextResponse.json(
      { ok: true, url: `/api/uploads/${key}` },
      { headers: privateHeaders },
    );
  } catch (error) {
    if (savedPath) await removeUpload(savedPath).catch(() => {});
    return errorResponse(error);
  }
}
