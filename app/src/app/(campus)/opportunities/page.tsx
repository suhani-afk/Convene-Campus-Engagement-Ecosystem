import { GrowthScreen } from "@/components/growth-screen";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return <GrowthScreen section="opportunities" params={await searchParams} />;
}
