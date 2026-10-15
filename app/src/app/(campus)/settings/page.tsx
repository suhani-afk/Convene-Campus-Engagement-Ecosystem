import Link from "next/link";
import { LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { pageActor } from "@/lib/session";
import { profileData } from "@/lib/queries";
import { emailConfigured } from "@/lib/mail";
import { PageHeading, Notice, Badge } from "@/components/ui";
import { ApiForm, ActionButton } from "@/components/actions";
import { LogoutButton } from "@/components/navigation";
export const metadata = { title: "Settings" };
export default async function Settings() {
  const actor = await pageActor(),
    profile = await profileData(actor),
    mail = emailConfigured();
  return (
    <>
      <PageHeading
        title="Settings"
        description="A campus experience that feels like yours."
      />
      <div className="two-columns">
        <div className="stack">
          <section className="panel">
            <h2>Personal Info</h2>
            <div className="preference-row">
              <div>
                <strong>{actor.name}</strong>
                <p>{actor.email}</p>
              </div>
              <Link href="/profile" className="btn compact secondary">
                Edit profile
              </Link>
            </div>
            <div className="preference-row">
              <div>
                <strong>Email verification</strong>
                <p>
                  {profile.auth_users?.email_verified
                    ? "Your email address is verified."
                    : mail
                      ? "Verify ownership of your email address."
                      : "Email provider is not configured."}
                </p>
              </div>
              <Badge tone={profile.auth_users?.email_verified ? "success" : ""}>
                {profile.auth_users?.email_verified ? "Verified" : "Unverified"}
              </Badge>
            </div>
            {mail && !profile.auth_users?.email_verified && (
              <ActionButton
                action="request-verification"
                data={{ email: actor.email }}
              >
                Send verification email
              </ActionButton>
            )}
          </section>
          <section className="panel">
            <h2>Password &amp; Security</h2>
            <div className="preference-row">
              <div>
                <div className="inline">
                  <LockKeyhole size={17} />
                  <strong>Password recovery</strong>
                </div>
                <p>
                  {mail
                    ? "Receive a single-use recovery link at your account email."
                    : "A delivery provider must be configured before password recovery is available."}
                </p>
              </div>
            </div>
            {mail ? (
              <ActionButton
                action="request-reset"
                data={{ email: actor.email }}
              >
                Send password reset email
              </ActionButton>
            ) : (
              <Notice>
                No reset emails are sent until SMTP is configured and tested.
              </Notice>
            )}
            <hr className="rule" />
            <LogoutButton />
          </section>
        </div>
        <section className="panel" style={{ alignSelf: "start" }}>
          <h2>Notification Preferences</h2>
          <p className="muted small" style={{ margin: "12px 0 24px" }}>
            Choose how you hear from your campus.
          </p>
          <ApiForm action="preferences" initial={{ emailEnabled: false }}>
            <label className="check-label">
              <input
                name="inApp"
                type="checkbox"
                defaultChecked={Boolean(
                  profile.notification_preferences?.in_app,
                )}
              />
              <span>In-app event updates</span>
            </label>
            <p className="small muted">
              Receive registration confirmations, cancellations, and team
              updates in your notification center.
            </p>
            <Notice>
              Account email delivery:{" "}
              {mail
                ? "SMTP configured; delivery must be verified with your provider."
                : "Not configured."}{" "}
              Event updates are currently delivered in-app.
            </Notice>
          </ApiForm>
        </section>
      </div>
    </>
  );
}
