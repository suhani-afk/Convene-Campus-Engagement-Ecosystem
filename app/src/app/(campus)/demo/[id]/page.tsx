import { PortfolioView } from "@/components/portfolio-view";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <PortfolioView id={(await params).id} demo />;
}
