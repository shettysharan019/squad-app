import { appContext } from "@/lib/squads/access";
import { LocalDbProvider } from "@/lib/local/provider";

/** Focused tasks — check-in, workout — with a back bar and no bottom nav. */
export default async function FlowLayout({ children }: LayoutProps<"/">) {
  const ctx = await appContext();
  return <LocalDbProvider userId={ctx.user.id}>{children}</LocalDbProvider>;
}
