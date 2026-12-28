import { createFileRoute, Link } from "@tanstack/react-router";
import { ShopHeader } from "@/components/shop-header";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { Screen } from "@/components/ui";
import { SignInPanel } from "@/components/shop-hydrator";
import { isDemo } from "@/lib/shop/demo";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const { user, isPending } = useCurrentUserState();

  if (isDemo()) {
    return (
      <Screen>
        <ShopHeader title="Sign in" eyebrow="Service Desk" />
        <Link to="/" search={{ tab: "create-wo", order: null, list: null }} className="mt-6 text-sm font-medium text-ink underline">
          Back to the demo
        </Link>
      </Screen>
    );
  }

  if (!isPending && !user) {
    return (
      <Screen>
        <SignInPanel />
      </Screen>
    );
  }

  return (
    <Screen>
      <ShopHeader title="Sign in" eyebrow="Service Desk" />
      {isPending ? <p className="mt-6 text-sm text-muted">Checking sign-in</p> : null}
      {!isPending && user ? (
        <div className="mt-6 grid gap-4">
          <UserButton />
          <Link to="/" search={{ tab: "create-wo", order: null, list: null }} className="text-sm font-medium text-ink underline">
            Back to work orders
          </Link>
        </div>
      ) : null}
    </Screen>
  );
}
