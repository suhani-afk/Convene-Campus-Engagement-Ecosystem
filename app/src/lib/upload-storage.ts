import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { getStore } from "@netlify/blobs";
import { databasePath, isPostgres } from "./sqlite";
import { fail } from "./errors";

const usesNetlify = () => process.env.UPLOAD_STORAGE === "netlify";
function blobs() {
  return getStore({ name: "convene-uploads", consistency: "strong" });
}

function storage() {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  fail(url && key, "Persistent image storage is not configured.", 503);
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage.from(process.env.SUPABASE_UPLOAD_BUCKET || "convene-uploads");
}
function validate(filename: string) {
  fail(/^[0-9a-f-]{36}\.webp$/.test(filename), "Invalid image name.", 400);
}
export async function saveUpload(filename: string, bytes: Buffer) {
  validate(filename);
  if (usesNetlify()) {
    const result = await blobs().set(filename, new Uint8Array(bytes).buffer, {
      onlyIfNew: true,
      metadata: { contentType: "image/webp" },
    });
    fail(result.modified, "Image already exists. Please retry.", 409);
  } else if (isPostgres()) {
    const { error } = await storage().upload(filename, bytes, {
      contentType: "image/webp",
      upsert: false,
    });
    fail(!error, "Image storage is unavailable. Please retry.", 503);
  } else {
    const dir = resolve(dirname(databasePath()), "uploads");
    await mkdir(dir, { recursive: true });
    await writeFile(resolve(dir, filename), bytes, { flag: "wx" });
  }
}
export async function loadUpload(filename: string) {
  validate(filename);
  if (usesNetlify()) {
    const data = await blobs().get(filename, { type: "arrayBuffer" });
    fail(data, "Image not found.", 404);
    return Buffer.from(data);
  }
  if (isPostgres()) {
    const { data, error } = await storage().download(filename);
    fail(data && !error, "Image not found.", 404);
    return Buffer.from(await data.arrayBuffer());
  }
  return readFile(resolve(dirname(databasePath()), "uploads", filename));
}
export async function removeUpload(filename: string) {
  validate(filename);
  if (usesNetlify()) {
    await blobs().delete(filename);
  } else if (isPostgres()) {
    const { error } = await storage().remove([filename]);
    fail(!error, "Image cleanup failed.", 503);
  } else await unlink(resolve(dirname(databasePath()), "uploads", filename));
}
