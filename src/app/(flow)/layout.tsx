import { appContext } from "@/lib/squads/access";

/** Focused tasks — check-in — with a back bar and no bottom nav. */
export default async function FlowLayout({ children }: LayoutProps<"/">) {
  await appContext();
  return children;
}
