import { appContext } from "@/lib/squads/access";
import { LocalDbProvider } from "@/lib/local/provider";
import { BottomNav } from "@/components/nav/bottom-nav";

/** Home, Progress, Squad and Profile share this shell and the bottom nav. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const ctx = await appContext();
  return (
    <LocalDbProvider userId={ctx.user.id}>
      <div className="pb-28">{children}</div>
      <BottomNav />
    </LocalDbProvider>
  );
}
