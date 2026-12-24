"use client";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, Mail } from "lucide-react";
import { perform } from "./actions";
export function AuthForm({
  mode,
  colleges = [],
  google = false,
  email = false,
  token = "",
  registered = false,
}: {
  mode: "login" | "signup" | "forgot" | "reset" | "verify";
  colleges?: {
    id: string;
    name: string;
  }[];
  google?: boolean;
  email?: boolean;
  token?: string;
  registered?: boolean;
}) {
  const [ready, setReady] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    router = useRouter();
  useEffect(() => setReady(true), []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    const fd = new FormData(event.currentTarget),
      data = Object.fromEntries(fd);
    try {
      if (mode === "login") {
        const result = await signIn("credentials", {
          email: data.email,
          password: data.password,
          redirect: false,
        });
        if (result?.error)
          throw new Error(
            "Unable to sign in. Check your credentials, account status, and email verification.",
          );
        router.push("/dashboard");
        router.refresh();
      } else {
        const action =
          mode === "signup"
            ? "signup"
            : mode === "forgot"
              ? "request-reset"
              : mode === "reset"
                ? "reset-password"
                : "verify-email";
        const result = await perform(action, { ...data, token });
        setMessage(result.message);
        if (result.redirect) {
          router.push(result.redirect);
          router.refresh();
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      {registered && (
        <div className="notice success" style={{ marginBottom: 20 }}>
          Your account is ready. Sign in to start exploring.
        </div>
      )}
      {mode === "forgot" && !email && (
        <div className="notice" style={{ marginBottom: 20 }}>
          Password recovery needs a configured email provider. Contact your
          campus administrator for help. No reset emails are sent in this
          configuration.
        </div>
      )}
      <form className="form-stack" method="post" onSubmit={submit}>
        {mode === "signup" && (
          <label className="field">
            Full name
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
              placeholder="Your full name"
            />
          </label>
        )}
        {["login", "signup", "forgot"].includes(mode) && (
          <label className="field">
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@college.edu"
            />
          </label>
        )}
        {["login", "signup", "reset"].includes(mode) && (
          <label className="field">
            {mode === "reset" ? "New password" : "Password"}
            <input
              name="password"
              aria-label={mode === "reset" ? "New password" : "Password"}
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              minLength={mode === "login" ? 1 : 12}
              maxLength={128}
              placeholder={
                mode === "login"
                  ? "Enter your password"
                  : "At least 12 characters"
              }
            />
            {mode !== "login" && (
              <small>Use a unique passphrase of at least 12 characters.</small>
            )}
          </label>
        )}
        {mode === "signup" && (
          <label className="field">
            College
            <select
              name="collegeId"
              aria-label="College"
              required
              defaultValue=""
            >
              <option value="" disabled>
                Select your college
              </option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {mode === "login" && (
          <Link
            href="/forgot-password"
            className="text-link"
            style={{ alignSelf: "flex-end", fontSize: 11 }}
          >
            Forgot password?
          </Link>
        )}
        {error && (
          <div className="notice error" role="alert">
            {error}
          </div>
        )}
        {message && (
          <div className="notice success" role="status">
            {message}
          </div>
        )}
        <button
          className="btn"
          disabled={
            !ready ||
            pending ||
            (mode === "forgot" && !email) ||
            (["reset", "verify"].includes(mode) && !token)
          }
        >
          {pending ? (
            <LoaderCircle size={17} className="spin" />
          ) : (
            <ArrowRight size={17} />
          )}{" "}
          {pending
            ? "Please wait…"
            : mode === "login"
              ? "Sign in"
              : mode === "signup"
                ? "Create account"
                : mode === "forgot"
                  ? "Send reset link"
                  : mode === "reset"
                    ? "Update password"
                    : "Verify email"}
        </button>
      </form>
      {(mode === "login" || mode === "signup") && google && (
        <>
          <div className="divider">or continue with</div>
          <button
            className="btn secondary"
            onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
          >
            Continue with Google
          </button>
        </>
      )}
      {mode === "login" ? (
        <p className="auth-switch">
          New to the campus?{" "}
          <Link href="/signup" className="text-link">
            Create an account
          </Link>
        </p>
      ) : mode === "signup" ? (
        <p className="auth-switch">
          Already have an account?{" "}
          <Link href="/login" className="text-link">
            Sign in
          </Link>
        </p>
      ) : (
        <p className="auth-switch">
          <Link href="/login" className="text-link">
            Back to sign in
          </Link>
        </p>
      )}
    </>
  );
}
