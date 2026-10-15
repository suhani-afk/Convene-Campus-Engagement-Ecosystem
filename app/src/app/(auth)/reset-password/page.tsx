import { AuthForm } from "@/components/auth-form";
export default async function Reset({
  searchParams,
}: {
  searchParams: Promise<{
    token?: string;
  }>;
}) {
  const { token } = await searchParams;
  return (
    <>
      <h1>A fresh start.</h1>
      <p className="subtitle">
        Choose a new, unique password for your account.
      </p>
      <AuthForm mode="reset" token={token || ""} />
    </>
  );
}
