import { useEffect, type ReactNode, useState } from "react";
import { authClient } from "@/lib/auth/client";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { ShopHeader } from "@/components/shop-header";
import { Button, Screen, TextInput } from "@/components/ui";
import { useShop } from "@/lib/shop/store";
import { enterDemo, isDemo, leaveDemo } from "@/lib/shop/demo";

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
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function onShopLogin() {
    setError("");
    setBusy(true);
    try {
      if (mode === "up") {
        if (name.trim().length < 2) {
          setError("Enter your name.");
          return;
        }
        if (password.length < 8) {
          setError("Use at least 8 characters.");
          return;
        }
        const { error: signUpError } = await authClient.signUp.email({
          email: email.trim(),
          password,
          name: name.trim(),
        });
        if (signUpError) {
          const already = /exist/i.test(signUpError.message ?? "") || signUpError.code === "USER_ALREADY_EXISTS";
          setError(
            already
              ? "That email is already a shop login. Switch to Sign in and use the same password."
              : (signUpError.message ?? "Could not create the login."),
          );
          return;
        }
      } else {
        const { error: signInError } = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError("That email or password does not match. Tap Create a shop login if this phone does not have one yet.");
          return;
        }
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
        Dispatch and tech each sign in on their own phone, then join the same shop.
      </p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <form
        className="grid gap-3 rounded-xl border border-line bg-surface p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void onShopLogin();
        }}
      >
        <h2 className="text-lg font-medium text-ink">Shop login</h2>
        <p className="text-sm text-muted">
          Make this login here. Use the email and password you create on this phone.
        </p>
        {mode === "up" ? (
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
            autoComplete={mode === "up" ? "new-password" : "current-password"}
            placeholder="Password"
            required
          />
        </label>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Checking" : mode === "up" ? "Create login" : "Sign in"}
        </Button>
        <button
          type="button"
          className="text-sm font-medium text-ink underline"
          onClick={() => {
            setMode(mode === "up" ? "in" : "up");
            setError("");
          }}
        >
          {mode === "up" ? "Already have a shop login" : "Create a shop login"}
        </button>
      </form>
      <button type="button" className="text-sm font-medium text-ink underline" onClick={() => enterDemo()}>
        Try the demo
      </button>
      <p className="text-xs text-muted">No login. It runs on this phone and does not open the real shop.</p>
      </div>
    </>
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
  const joinShop = useShop((state) => state.joinShop);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"create" | "join" | null>(null);

  async function onCreate() {
    setPending("create");
    setError("");
    try {
      await createShop(name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the shop.");
    } finally {
      setPending(null);
    }
  }

  async function onJoin() {
    setPending("join");
    setError("");
    try {
      await joinShop(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join the shop.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="grid gap-4">
      <ShopHeader
        eyebrow="Service Desk"
        title="Name your shop"
        onBack={onBack}
        backLabel="Home"
        trailing={<UserButton onDark />}
      />
      <p className="text-sm text-muted">
        The first person creates the shop and names it. It starts empty. Other phones join with the code.
      </p>
      {loadError ? (
        <div className="grid gap-2">
          <p className="text-sm text-danger">{loadError}</p>
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">Create your shop</h2>
        <label className="mt-3 block">
          <span className="mb-1 block text-sm font-medium text-ink">Shop name</span>
          <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder="Shop name" required />
        </label>
        <Button className="mt-3 w-full" disabled={pending !== null} onClick={() => void onCreate()}>
          {pending === "create" ? "Creating" : "Create shop"}
        </Button>
      </section>
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-lg font-medium text-ink">Join with a code</h2>
        <label className="mt-3 block">
          <span className="mb-1 block text-sm font-medium text-ink">Shop code</span>
          <TextInput
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="ABC123"
            autoCapitalize="characters"
            required
          />
        </label>
        <Button
          variant="secondary"
          className="mt-3 w-full"
          disabled={pending !== null || code.trim().length < 4}
          onClick={() => void onJoin()}
        >
          {pending === "join" ? "Joining" : "Join shop"}
        </Button>
      </section>
    </div>
  );
}
