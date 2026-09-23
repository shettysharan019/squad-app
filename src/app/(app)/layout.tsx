import { appContext } from "@/lib/squads/access";
import { BottomNav } from "@/components/nav/bottom-nav";

/** Home, Progress, Squad and Profile share this shell and the bottom nav. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  await appContext();
  return (
    <>
      <div className="pb-28">{children}</div>
      <BottomNav />
    </>
  );
}
