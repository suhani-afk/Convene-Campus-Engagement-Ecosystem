import { AuthForm } from "@/components/auth-form";
import { emailConfigured } from "@/lib/mail";
export const metadata = { title: "Reset password" };
export default function Forgot() {
  return (
    <>
      <p className="eyebrow">LET’S GET YOU BACK IN</p>
      <h1>Forgot your password?</h1>
      <p className="subtitle">
        Enter the email associated with your Convene account.
      </p>
      <AuthForm mode="forgot" email={emailConfigured()} />
    </>
  );
}
