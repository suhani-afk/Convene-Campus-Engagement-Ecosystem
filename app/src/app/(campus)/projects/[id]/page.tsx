import { GrowthDetail } from "@/components/growth-detail";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <GrowthDetail kind="project" id={(await params).id} />;
}
