import { hash, verify } from "@node-rs/argon2";
import { randomBytes } from "node:crypto";
import type { DatabaseConnection as DatabaseSync } from "./sqlite";
import { z } from "zod";
import { id, now, read, transaction, digest, audit } from "./sqlite";
import { fail } from "./errors";
import { signupSchema, loginSchema } from "./validation";
import { rateLimit } from "./rate-limit";
import { sendAccountEmail, emailConfigured } from "./mail";
export const hashPassword = (password: string) =>
  hash(password, {
    algorithm: 2,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
export async function provision(
  db: DatabaseSync,
  email: string,
  name: string,
  passwordHash: string | null,
  collegeId: string | null,
  verified = false,
) {
  fail(
    !(await db
      .prepare("SELECT id FROM auth_users WHERE email=? COLLATE NOCASE")
      .get(email)),
    "This email cannot be used. Sign in or contact support.",
    409,
  );
  fail(
    !(await db
      .prepare("SELECT id FROM users WHERE email=? COLLATE NOCASE")
      .get(email)),
    "This email cannot be used. Sign in or contact support.",
    409,
  );
  if (collegeId)
    fail(
      await db.prepare("SELECT id FROM colleges WHERE id=?").get(collegeId),
      "Choose a valid college.",
    );
  const profileId = id(),
    authId = id();
  await db
    .prepare(
      "INSERT INTO users(id,email,display_name,college_id,is_demo) VALUES(?,?,?,?,0)",
    )
    .run(profileId, email, name, collegeId);
  await db
    .prepare(
      "INSERT INTO auth_users(id,profile_id,email,password_hash,email_verified) VALUES(?,?,?,?,?)",
    )
    .run(authId, profileId, email, passwordHash, verified ? now() : null);
  await db
    .prepare("INSERT INTO user_roles(user_id,role) VALUES(?,'student')")
    .run(profileId);
  await db
    .prepare(
      "INSERT INTO notification_preferences(user_id,in_app,email_enabled) VALUES(?,1,0)",
    )
    .run(profileId);
  await audit(db, profileId, "account.provisioned", "user", profileId);
  return { authId, profileId };
}
export async function registerAccount(input: unknown) {
  const data = signupSchema.parse(input);
  await rateLimit("signup:global", 30, 3600000);
  await rateLimit(`signup:${digest(data.email)}`, 4, 3600000);
  const passwordHash = await hashPassword(data.password);
  const user = await transaction(
    async (db) =>
      await provision(db, data.email, data.name, passwordHash, data.collegeId),
  );
  if (emailConfigured()) {
    try {
      await requestAccountToken(data.email, "verify");
    } catch {
      /* Account exists; UI offers verification resend. */
    }
  }
  return user;
}
export async function authenticate(input: unknown) {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return null;
  const { email, password } = parsed.data;
  await rateLimit("login:global", 100, 60000);
  await rateLimit(`login:${digest(email)}`, 10, 900000);
  const account = await read(
    async (db) =>
      await db
        .prepare(
          "SELECT a.*,u.display_name,u.is_demo FROM auth_users a JOIN users u ON u.id=a.profile_id WHERE a.email=? COLLATE NOCASE",
        )
        .get(email),
  );
  // Always perform a memory-hard hash operation, including unknown-account attempts.
  const valid = account?.password_hash
    ? await verify(String(account.password_hash), password)
    : Boolean((await hashPassword(password)) && false);
  if (
    !account ||
    !valid ||
    account.status !== "active" ||
    account.is_demo !== 0
  )
    return null;
  if (
    process.env.REQUIRE_EMAIL_VERIFICATION === "true" &&
    !account.email_verified
  )
    return null;
  return {
    id: String(account.id),
    name: String(account.display_name),
    email: String(account.email),
    version: Number(account.session_version),
  };
}
export async function googleAccount(
  providerAccountId: string,
  email: string,
  name: string,
  verified: boolean,
) {
  fail(verified, "Google must verify your email.", 403);
  return await transaction(async (db) => {
    const existing = await db
      .prepare(
        "SELECT auth_user_id FROM auth_accounts WHERE provider='google' AND provider_account_id=?",
      )
      .get(providerAccountId);
    if (existing) {
      const user = await db
        .prepare("SELECT id,status,session_version FROM auth_users WHERE id=?")
        .get(String(existing.auth_user_id));
      fail(user?.status === "active", "Account unavailable.", 403);
      return { authId: String(user.id), version: Number(user.session_version) };
    }
    const user = await provision(
      db,
      email.toLowerCase(),
      name,
      null,
      null,
      true,
    );
    await db
      .prepare(
        "INSERT INTO auth_accounts(id,auth_user_id,provider,provider_account_id) VALUES(?,?,'google',?)",
      )
      .run(id(), user.authId, providerAccountId);
    return { ...user, version: 0 };
  });
}
export async function requestAccountToken(
  emailInput: string,
  kind: "reset" | "verify",
) {
  const email = z.email().trim().toLowerCase().parse(emailInput);
  fail(
    emailConfigured(),
    "Email delivery is not configured. Contact your campus administrator.",
    503,
  );
  await rateLimit(`mail:${kind}:${digest(email)}`, 4, 3600000);
  await rateLimit("mail:global", 30, 3600000);
  const token = randomBytes(32).toString("base64url");
  const recipient = await transaction(async (db) => {
    const account = await db
      .prepare(
        "SELECT id,email,email_verified,status FROM auth_users WHERE email=? COLLATE NOCASE",
      )
      .get(email);
    if (
      !account ||
      account.status !== "active" ||
      (kind === "verify" && account.email_verified)
    )
      return null;
    await db
      .prepare("DELETE FROM auth_tokens WHERE auth_user_id=? AND kind=?")
      .run(String(account.id), kind);
    await db
      .prepare(
        "INSERT INTO auth_tokens(token_hash,auth_user_id,kind,expires_at) VALUES(?,?,?,?)",
      )
      .run(
        digest(token),
        String(account.id),
        kind,
        Date.now() + (kind === "reset" ? 1800000 : 86400000),
      );
    return String(account.email);
  });
  if (recipient) await sendAccountEmail(recipient, kind, token);
}
export async function consumeAccountToken(
  token: string,
  kind: "reset" | "verify",
  password?: string,
) {
  fail(token.length >= 40 && token.length <= 100, "Invalid or expired link.");
  const passwordHash =
    kind === "reset"
      ? await hashPassword(z.string().min(12).max(128).parse(password))
      : null;
  await transaction(async (db) => {
    const record = await db
      .prepare(
        "SELECT t.auth_user_id,a.profile_id FROM auth_tokens t JOIN auth_users a ON a.id=t.auth_user_id WHERE t.token_hash=? AND t.kind=? AND t.expires_at>? AND a.status='active'",
      )
      .get(digest(token), kind, Date.now());
    fail(record, "Invalid or expired link.");
    if (kind === "reset")
      await db
        .prepare(
          "UPDATE auth_users SET password_hash=?,session_version=session_version+1 WHERE id=?",
        )
        .run(passwordHash, String(record.auth_user_id));
    else
      await db
        .prepare("UPDATE auth_users SET email_verified=? WHERE id=?")
        .run(now(), String(record.auth_user_id));
    await db
      .prepare("DELETE FROM auth_tokens WHERE auth_user_id=? AND kind=?")
      .run(String(record.auth_user_id), kind);
    await audit(
      db,
      String(record.profile_id),
      `account.${kind}`,
      "user",
      String(record.profile_id),
    );
  });
}
