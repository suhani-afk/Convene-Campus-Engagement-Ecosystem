import { AuthForm } from "@/components/auth-form";
export const metadata = { title: "Sign in" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const p = await searchParams;
  return (
    <>
      <p className="eyebrow">WELCOME TO CONVENE</p>
      <h1>Good to have you here.</h1>
      <p className="subtitle">Sign in and see what’s happening on campus.</p>
      {p.error && (
        <div className="notice error" style={{ marginBottom: 20 }}>
          Sign-in could not be completed. Try again or use your account’s
          original sign-in method.
        </div>
      )}
      <AuthForm
        mode="login"
        registered={p.registered === "1"}
        google={Boolean(
          process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
        )}
      />
    </>
  );
}
