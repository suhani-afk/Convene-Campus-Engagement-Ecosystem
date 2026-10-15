import { AuthForm } from "@/components/auth-form";
import { lookupData } from "@/lib/queries";
export const metadata = { title: "Create account" };
export default async function Signup() {
  const { colleges } = await lookupData();
  return (
    <>
      <p className="eyebrow">YOUR NEXT CHAPTER</p>
      <h1>Belong to something.</h1>
      <p className="subtitle">
        Create your student account and start making connections.
      </p>
      <AuthForm mode="signup" colleges={colleges} />
    </>
  );
}
