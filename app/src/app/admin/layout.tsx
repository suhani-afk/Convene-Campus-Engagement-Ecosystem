import { WorkspaceShell } from "@/components/shell";
import { pageActor } from "@/lib/session";
import { read } from "@/lib/sqlite";
import { requireAdmin } from "@/lib/authorization";
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await pageActor();
  await read(async (db) => await requireAdmin(db, actor));
  return <WorkspaceShell admin>{children}</WorkspaceShell>;
}
