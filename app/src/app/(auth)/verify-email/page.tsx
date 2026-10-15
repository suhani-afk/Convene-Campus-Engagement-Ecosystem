import { AuthForm } from "@/components/auth-form";
export default async function Verify({
  searchParams,
}: {
  searchParams: Promise<{
    token?: string;
  }>;
}) {
  const { token } = await searchParams;
  return (
    <>
      <h1>Verify your email.</h1>
      <p className="subtitle">
        Confirm this single-use link to verify your account’s email address.
      </p>
      <AuthForm mode="verify" token={token || ""} />
    </>
  );
}
