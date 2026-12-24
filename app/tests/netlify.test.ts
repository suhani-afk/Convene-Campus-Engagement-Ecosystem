import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { setEnvironmentContext } from "@netlify/blobs";
import {
  saveUpload,
  loadUpload,
  removeUpload,
} from "../src/lib/upload-storage";

test("Netlify baseline creates the schema with demo data and no authenticated accounts", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      await readFile(
        "netlify/database/migrations/20261015000100_convene_baseline.sql",
        "utf8",
      ),
    );
    assert.equal(
      (await db.query<{ n: number }>("SELECT COUNT(*)::int n FROM auth_users"))
        .rows[0].n,
      0,
    );
    assert(
      (await db.query<{ n: number }>("SELECT COUNT(*)::int n FROM events"))
        .rows[0].n > 0,
    );
    assert.equal(
      (
        await db.query<{ relrowsecurity: boolean }>(
          "SELECT relrowsecurity FROM pg_class WHERE relname='auth_users'",
        )
      ).rows[0].relrowsecurity,
      true,
    );
  } finally {
    await db.close();
  }
});

test("Netlify uploads preserve bytes, reject collisions and require private authenticated access", async () => {
  const previousFetch = globalThis.fetch;
  const previousStorage = process.env.UPLOAD_STORAGE;
  const previousContext = process.env.NETLIFY_BLOBS_CONTEXT;
  process.env.UPLOAD_STORAGE = "netlify";
  setEnvironmentContext({
    siteID: "isolated-site",
    token: "isolated-token",
    edgeURL: "https://blobs.invalid",
    uncachedEdgeURL: "https://blobs.invalid",
  });
  const objects = new Map<string, ArrayBuffer>();
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    assert.equal(request.headers.get("authorization"), "Bearer isolated-token");
    if (request.method === "PUT") {
      assert.equal(request.headers.get("if-none-match"), "*");
      if (objects.has(request.url)) return new Response(null, { status: 412 });
      objects.set(request.url, await request.arrayBuffer());
      return new Response(null, { headers: { etag: "isolated-etag" } });
    }
    if (request.method === "DELETE") {
      objects.delete(request.url);
      return new Response(null, { status: 204 });
    }
    return objects.has(request.url)
      ? new Response(objects.get(request.url))
      : new Response(null, { status: 404 });
  };
  try {
    const filename = "12345678-1234-1234-1234-123456789abc.webp",
      bytes = Buffer.from("isolated-image-bytes");
    await saveUpload(filename, bytes);
    assert.deepEqual(await loadUpload(filename), bytes);
    await assert.rejects(() => saveUpload(filename, bytes), /already exists/);
    await removeUpload(filename);
    await assert.rejects(() => loadUpload(filename), /not found/);
    await assert.rejects(() => loadUpload("../../private.env"), /Invalid/);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousStorage === undefined) delete process.env.UPLOAD_STORAGE;
    else process.env.UPLOAD_STORAGE = previousStorage;
    if (previousContext === undefined) delete process.env.NETLIFY_BLOBS_CONTEXT;
    else process.env.NETLIFY_BLOBS_CONTEXT = previousContext;
  }
});
