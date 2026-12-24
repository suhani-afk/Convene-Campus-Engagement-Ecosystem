import { GrowthDetail } from "@/components/growth-detail";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <GrowthDetail kind="opportunity" id={(await params).id} />;
}
