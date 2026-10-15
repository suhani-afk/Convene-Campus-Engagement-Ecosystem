import { auth } from "@/auth";
import { getActor } from "./authorization";
import { read } from "./sqlite";
import { redirect } from "next/navigation";
import { AppError } from "./errors";
export async function currentActor() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = session.user;
  try {
    return await read(
      async (db) =>
        await getActor(
          db,
          user.id!,
          Number(
            (
              user as typeof user & {
                version: number;
              }
            ).version,
          ),
        ),
    );
  } catch {
    return null;
  }
}
export async function requireActor() {
  const actor = await currentActor();
  if (!actor) throw new AppError("Please sign in.", 401);
  return actor;
}
export async function pageActor() {
  const actor = await currentActor();
  if (!actor) redirect("/login");
  return actor;
}
