import { LogOut, RefreshCw } from "lucide-react";
import { switchAccount } from "@/lib/auth/actions";
import { Avatar } from "@/components/ui/avatar";
import { Button, Card } from "@/components/ui/primitives";

/**
 * Who is signed in, with a way out. Shown before you are in any squad, where Profile can't be
 * reached, so a sign-in with the wrong Google account is never a dead end.
 */
export function AccountCard({
  name,
  email,
  avatar,
  redirectTo,
}: {
  name: string;
  email: string;
  avatar: string | null;
  redirectTo: string;
}) {
  return (
    <section aria-labelledby="account-heading">
      <h2 id="account-heading" className="text-[15px] font-semibold">
        Signed in as
      </h2>
      <Card className="mt-3 p-4">
        <div className="flex items-center gap-3">
          <Avatar name={name} src={avatar} you size={44} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{name}</p>
            <p className="truncate text-sm text-ink-soft">{email}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <form action={switchAccount}>
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <Button type="submit" variant="secondary" className="w-full">
              <RefreshCw className="size-[18px]" strokeWidth={1.75} aria-hidden />
              Switch account
            </Button>
          </form>
          <form method="post" action="/api/session/signout">
            <Button type="submit" variant="danger" className="w-full">
              <LogOut className="size-[18px]" strokeWidth={1.75} aria-hidden />
              Sign out
            </Button>
          </form>
        </div>
      </Card>
    </section>
  );
}
