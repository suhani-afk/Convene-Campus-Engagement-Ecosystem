import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, fail } from "./errors";
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const allowed = new URL(process.env.AUTH_URL || "http://localhost:3000")
    .origin;
  fail(
    origin === allowed ||
      (process.env.NODE_ENV !== "production" &&
        origin === new URL(request.url).origin),
    "Request origin is not permitted.",
    403,
  );
}
export async function limitedBody(request: Request, max = 32768) {
  fail(
    Number(request.headers.get("content-length") || 0) <= max,
    "Request is too large.",
    413,
  );
  const reader = request.body?.getReader();
  fail(reader, "A request body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new AppError("Request is too large.", 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
export function errorResponse(error: unknown) {
  if (error instanceof ZodError)
    return NextResponse.json(
      {
        ok: false,
        message: error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join(" "),
      },
      { status: 400 },
    );
  if (error instanceof AppError)
    return NextResponse.json(
      { ok: false, message: error.message },
      { status: error.status },
    );
  if (
    error instanceof Error &&
    /CAPACITY_BELOW_REGISTRATIONS/.test(error.message)
  )
    return NextResponse.json(
      {
        ok: false,
        message:
          "Capacity cannot be lower than the number of confirmed registrations.",
      },
      { status: 409 },
    );
  if (error instanceof Error && /UNIQUE constraint/.test(error.message))
    return NextResponse.json(
      {
        ok: false,
        message: "This record already exists. Refresh and try again.",
      },
      { status: 409 },
    );
  console.error(
    "Convene request failed:",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json(
    {
      ok: false,
      message: "We could not complete this request. Please try again.",
    },
    { status: 500 },
  );
}
export const privateHeaders = { "Cache-Control": "private, no-store" };
export function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
