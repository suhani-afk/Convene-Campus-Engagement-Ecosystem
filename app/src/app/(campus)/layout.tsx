import { CampusShell } from "@/components/shell";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <CampusShell>{children}</CampusShell>;
}
