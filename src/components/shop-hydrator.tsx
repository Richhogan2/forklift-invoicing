import { useEffect, type ReactNode, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { authClient } from "@/lib/auth/client";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ShopHeader } from "@/components/shop-header";
import { Button, Screen, TextInput } from "@/components/ui";
import { useShop } from "@/lib/shop/store";
import { DEMO_ACTORS, enterDemo, isDemo, leaveDemo, setDemoActor } from "@/lib/shop/demo";
import { claimOwner, loginGate } from "@/lib/shop/api";

export function ShopSync() {
  const { user, isPending } = useCurrentUserState();

  useEffect(() => {
    if (isDemo()) {
      void useShop.getState().refresh(true);
      return;
    }
    if (isPending) return;
    if (!user) {
      useShop.setState({
        ready: true,
        shopId: null,
        role: "tech",
        members: [],
        inviteCode: "",
        jobs: [],
        purchaseOrders: [],
        companies: [],
        partsOrders: [],
        error: null,
        userId: "",
        userName: "",
        userEmail: "",
        shortCode: "",
        decisions: [],
        offline: false,
        syncing: false,
        pendingSync: 0,
        conflicts: [],
      });
      return;
    }
    useShop.setState({ userId: user.id, userName: user.displayName ?? "", userEmail: user.primaryEmail ?? "" });
    if ("serviceWorker" in navigator && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    void useShop.getState().refresh(true);
    const tick = () => {
      void useShop.getState().refresh(false);
    };
    const onOnline = () => {
      useShop.setState({ offline: false });
      tick();
    };
    const onOffline = () => {
      useShop.setState({ offline: true });
    };
    const id = window.setInterval(tick, 8000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isPending, user?.id]);

  return null;
}

export function ShopAccess({ children }: { children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const ready = useShop((state) => state.ready);
  const shopId = useShop((state) => state.shopId);
  const error = useShop((state) => state.error);
  const refresh = useShop((state) => state.refresh);
  const [homeAnyway, setHomeAnyway] = useState(false);
  const userId = useShop((state) => state.userId);

  if (isDemo()) {
    if (!ready) {
      return (
        <div className="fixed inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/loading.jpg)" }} role="status">
          <div className="absolute inset-0 bg-[#10212c]/35" />
          <div className="relative flex min-h-dvh flex-col items-center justify-center gap-4 text-center">
            <p className="font-mono text-xs font-medium tracking-wide text-white">SERVICE DESK</p>
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/50 border-t-white" aria-hidden />
            <p className="text-sm text-white">Loading</p>
          </div>
        </div>
      );
    }
    return (
      <Screen>
        <p className="mb-3 flex items-center justify-between gap-3 text-sm text-muted">
          <span>Demo on this phone. Nothing here is saved to the shop.</span>
          <button type="button" className="shrink-0 font-medium text-ink underline" onClick={() => leaveDemo()}>
            Leave demo
          </button>
        </p>
        <div className="mb-3 grid grid-cols-3 gap-2">
          {DEMO_ACTORS.map((person) => {
            const selected = userId === person.userId;
            const label = person.role === "owner" ? "Admin" : person.role === "dispatcher" ? "Dispatcher" : "Tech";
            return (
              <button
                key={person.userId}
                type="button"
                aria-pressed={selected}
                onClick={() => setDemoActor(person.userId)}
                className={
                  selected
                    ? "min-h-11 rounded-sm bg-accent text-sm font-medium text-accent-fg"
                    : "min-h-11 rounded-sm border border-line bg-surface text-sm font-medium text-ink"
                }
              >
                {label}
              </button>
            );
          })}
        </div>
        {children}
      </Screen>
    );
  }

  if (isPending || (user && !ready)) {
    return (
      <div className="fixed inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/loading.jpg)" }} role="status">
        <div className="absolute inset-0 bg-[#10212c]/35" />
        <div className="relative flex min-h-dvh flex-col items-center justify-center gap-4 text-center">
          <p className="font-mono text-xs font-medium tracking-wide text-white">SERVICE DESK</p>
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/50 border-t-white" aria-hidden />
          <p className="text-sm text-white">Loading</p>
        </div>
      </div>
    );
  }

  if (!isPending && !user) {
    return (
      <Screen>
        <SignInPanel />
      </Screen>
    );
  }

  if (!isPending && ready && !shopId && !homeAnyway) {
    return (
      <Screen>
        <JoinOrCreate
          loadError={error}
          onBack={() => setHomeAnyway(true)}
          onRetry={() => void refresh(true)}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
      {!shopId && ready ? (
        <div className="mb-4 rounded-xl border border-line bg-surface p-4">
          <p className="text-sm text-ink">This login is not connected to a shop yet.</p>
          <Button className="mt-3" onClick={() => setHomeAnyway(false)}>
            Connect the shop
          </Button>
        </div>
      ) : null}
      {children}
    </Screen>
  );
}

export function SignInPanel() {
  const [error, setError] = useState("");
  const [needsOwner, setNeedsOwner] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let gone = false;
    void loginGate()
      .then((gate) => {
        if (!gone) setNeedsOwner(gate.needsOwner);
      })
      .catch(() => {
        if (!gone) setNeedsOwner(false);
      });
    return () => {
      gone = true;
    };
  }, []);

  async function onShopLogin() {
    setError("");
    setBusy(true);
    try {
      if (needsOwner) {
        if (name.trim().length < 2) {
          setError("Enter your name.");
          return;
        }
        if (password.length < 8) {
          setError("Use at least 8 characters.");
          return;
        }
        await claimOwner({ data: { name: name.trim(), email: email.trim(), password } });
      }
      const { error: signInError } = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (signInError) {
        const locked = /too many tries/i.test(signInError.message ?? "");
        setError(locked ? "Too many tries. Wait 15 minutes and try again." : "That email or password does not match.");
        return;
      }
      await authClient.getSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ShopHeader title="Sign in" eyebrow="Service Desk" />
      <div className="mx-auto grid w-full max-w-sm gap-4">
      <p className="text-sm text-muted">
        {needsOwner
          ? "This database has no login yet. Create the shop owner, then name the shop."
          : "Sign in with the email and password the shop owner gave you."}
      </p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <form
        className="grid gap-3 rounded-xl border border-line bg-surface p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void onShopLogin();
        }}
      >
        <h2 className="text-lg font-medium text-ink">{needsOwner ? "Create the owner" : "Shop login"}</h2>
        {needsOwner ? (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-ink">Name</span>
            <TextInput value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Your name" required className="bg-required" />
          </label>
        ) : null}
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">Email</span>
          <TextInput
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            inputMode="email"
            placeholder="Email"
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-ink">Password</span>
          <TextInput
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete={needsOwner ? "new-password" : "current-password"}
            placeholder="Password"
            required
          />
        </label>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Checking" : needsOwner ? "Create owner login" : "Sign in"}
        </Button>
      </form>
      </div>
      <LoginHelp needsOwner={needsOwner} />
      <button
        type="button"
        className="fixed right-4 z-20 text-xs text-muted"
        style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}
        onClick={() => enterDemo()}
      >
        Demo
      </button>
    </>
  );
}

function LoginHelp({ needsOwner }: { needsOwner: boolean }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="fixed left-4 z-20 text-xs text-muted"
          style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          Help
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="no-print fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content className="sheet no-print rounded-xl border border-line bg-surface p-4 shadow-none">
          <Dialog.Title className="text-lg font-medium text-ink">{needsOwner ? "New database" : "Shop login"}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted">
            {needsOwner
              ? "This database has no login yet."
              : "Ask the administrator for your email and password."}
          </Dialog.Description>
          <div className="mt-3 grid gap-2 text-sm text-ink">
            {needsOwner ? (
              <>
                <p>Create the administrator here and write the password down. This app cannot recover it.</p>
                <p>Then name the shop. In Settings, add an email and password for each person.</p>
                <p>Administrator can do everything, including financials and other people's logins. Add more than one so it is not one person's job.</p>
                <p>Dispatcher runs the desk. Tech works the jobs.</p>
                <p>The database was chosen when this copy of the app was deployed. This screen cannot connect a different one.</p>
              </>
            ) : (
              <>
                <p>This screen cannot reset a password or create a login.</p>
                <p>The administrator adds people in Settings, chooses a role, and can change a password or remove a login.</p>
                <p>An administrator can do everything, including financials. Dispatcher runs the desk. Tech works the jobs.</p>
              </>
            )}
          </div>
          <Dialog.Close asChild>
            <Button className="mt-4 w-full">Done</Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function JoinOrCreate({
  loadError,
  onBack,
  onRetry,
}: {
  loadError: string | null;
  onBack: () => void;
  onRetry: () => void;
}) {
  const createShop = useShop((state) => state.createShop);
  const [name, setName] = useState("");
  const [taken, setTaken] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let gone = false;
    void loginGate()
      .then((gate) => {
        if (!gone) setTaken(gate.shopTaken);
      })
      .catch(() => {
        if (!gone) setTaken(false);
      });
    return () => {
      gone = true;
    };
  }, []);

  async function onCreate() {
    setPending(true);
    setError("");
    try {
      await createShop(name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the shop.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-4">
      <ShopHeader
        eyebrow="Service Desk"
        title={taken ? "Not on this shop" : "Name your shop"}
        onBack={onBack}
        backLabel="Home"
        trailing={<UserButton onDark />}
      />
      {taken ? (
        <p className="text-sm text-muted">This login is not on the shop. The owner has to add it in shop settings.</p>
      ) : (
        <p className="text-sm text-muted">Name the shop. This database holds one shop. Another company needs its own database.</p>
      )}
      {loadError ? (
        <div className="grid gap-2">
          <p className="text-sm text-danger">{loadError}</p>
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {taken ? null : (
        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-lg font-medium text-ink">Create your shop</h2>
          <label className="mt-3 block">
            <span className="mb-1 block text-sm font-medium text-ink">Shop name</span>
            <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder="Shop name" required />
          </label>
          <Button className="mt-3 w-full" disabled={pending} onClick={() => void onCreate()}>
            {pending ? "Creating" : "Create shop"}
          </Button>
        </section>
      )}
    </div>
  );
}
