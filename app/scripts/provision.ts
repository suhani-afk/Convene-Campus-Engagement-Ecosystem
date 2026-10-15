import "dotenv/config";
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { transaction, id, audit, now } from "../src/lib/sqlite";
import { fail } from "../src/lib/errors";
import { hashPassword } from "../src/lib/accounts";
const { values } = parseArgs({
  options: {
    email: { type: "string" },
    "grant-admin": { type: "boolean" },
    "grant-owner": { type: "string" },
    "reset-password-stdin": { type: "boolean" },
  },
});
const email = z.email().trim().toLowerCase().parse(values.email);
fail(
  values["grant-admin"] ||
    values["grant-owner"] ||
    values["reset-password-stdin"],
  "Specify --grant-admin, --grant-owner <organization-id>, or --reset-password-stdin.",
);
let passwordHash: string | null = null;
if (values["reset-password-stdin"]) {
  const password = z
    .string()
    .min(12)
    .max(128)
    .parse(readFileSync(0, "utf8").trimEnd());
  passwordHash = await hashPassword(password);
}
await transaction(async (db) => {
  const account = await db
    .prepare(
      "SELECT a.*,u.is_demo FROM auth_users a JOIN users u ON u.id=a.profile_id WHERE a.email=? COLLATE NOCASE",
    )
    .get(email);
  fail(
    account && account.is_demo === 0 && account.status === "active",
    "Create an active real account through the signup form first. Demo profiles cannot be provisioned.",
  );
  const profile = String(account.profile_id);
  if (values["grant-admin"]) {
    await db
      .prepare(
        "INSERT OR IGNORE INTO user_roles(user_id,role) VALUES(?,'admin')",
      )
      .run(profile);
    await audit(db, profile, "operator.admin_provisioned", "user", profile, {
      via: "trusted-local-cli",
    });
  }
  if (values["grant-owner"]) {
    const org = z.string().uuid().parse(values["grant-owner"]);
    fail(
      await db.prepare("SELECT id FROM organizations WHERE id=?").get(org),
      "Organization not found.",
    );
    await db
      .prepare(
        "INSERT INTO organization_members(id,organization_id,user_id,role) VALUES(?,?,?,'owner') ON CONFLICT(organization_id,user_id) DO UPDATE SET role='owner'",
      )
      .run(id(), org, profile);
    await db
      .prepare(
        "INSERT OR IGNORE INTO user_roles(user_id,role) VALUES(?,'organizer')",
      )
      .run(profile);
    await audit(
      db,
      profile,
      "operator.owner_provisioned",
      "organization",
      org,
      {
        via: "trusted-local-cli",
      },
    );
  }
  if (passwordHash) {
    await db
      .prepare(
        "UPDATE auth_users SET password_hash=?,session_version=session_version+1 WHERE id=?",
      )
      .run(passwordHash, String(account.id));
    await db
      .prepare("DELETE FROM auth_tokens WHERE auth_user_id=? AND kind='reset'")
      .run(String(account.id));
    await audit(db, profile, "operator.password_reset", "user", profile, {
      via: "trusted-local-cli",
    });
  }
});
console.log(
  "Trusted operator action applied and audited. No demo profile was linked.",
);
