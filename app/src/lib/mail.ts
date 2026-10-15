import nodemailer from "nodemailer";
export const emailConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_FROM &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD,
  );
export async function sendAccountEmail(
  to: string,
  kind: "reset" | "verify",
  token: string,
) {
  if (!emailConfigured()) throw new Error("SMTP is not configured.");
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_PORT === "465",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  const url = new URL(
    kind === "reset" ? "/reset-password" : "/verify-email",
    process.env.AUTH_URL,
  );
  url.searchParams.set("token", token);
  await transport.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject:
      kind === "reset"
        ? "Reset your Convene password"
        : "Verify your Convene email",
    text: `${kind === "reset" ? "Reset your password" : "Verify your email"} using this single-use link:\n${url}\n\nIf you did not request this, ignore this email.`,
  });
}
