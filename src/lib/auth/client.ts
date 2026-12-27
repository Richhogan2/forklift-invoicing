import { genericOAuthClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { runPreSignInSignOut, runSignOut } from "../../../scripts/sign-out-plan.mjs";
import { GROK_PROVIDERS } from "./providers";

/**
 * Better Auth client for this React SPA (browser-side).
 *
 * Talks to this app's OWN Better Auth at same-origin `/api/auth/*`. In the live
 * preview the app is an embedded iframe with PARTITIONED cookies, so after a
 * popup sign-in it can't read the session cookie — it authenticates with a
 * bearer token instead (captured from the popup, see `signIn`). The `onRequest`
 * hook attaches that token when present; when deployed (cookie auth) no token
 * is stored, so nothing changes.
 *
 * To sign out call `signOut()` below, NOT `authClient.signOut()`: the raw call
 * leaves the bearer token in place, and `onRequest` keeps re-attaching it, so
 * the visitor stays signed in.
 */
export const authClient = createAuthClient({
  plugins: [genericOAuthClient()],
  fetchOptions: {
    onRequest(ctx) {
      const token = getBearerToken();
      if (token) ctx.headers.set("Authorization", `Bearer ${token}`);
      return ctx;
    },
    onSuccess(ctx) {
      // Phone preview cannot keep the session cookie. The server sends the same
      // session on this header; store it so the next request stays signed in.
      const token = ctx.response.headers.get("set-auth-token");
      if (token) setBearerToken(token);
    },
  },
});

/**
 * True when sign-in UI should be shown — i.e. whenever `VITE_AUTH_ENABLED` is
 * not `"false"`. The shipped template sets it to `"false"`
 * (`.grok/app-env.json`), which selects the dev user (see `use-current-user`);
 * with the key removed, sign-in is real in preview (baked preview client) and
 * when deployed (injected per-app client).
 */
export const authEnabled = import.meta.env.VITE_AUTH_ENABLED !== "false";

/** The upstream providers to render sign-in buttons for. */
export { GROK_PROVIDERS };

// ── Live-preview bearer token ────────────────────────────────────────────────
// The embedded preview iframe has partitioned cookies, so we keep the session's
// bearer token in localStorage and attach it to every Better Auth request (and
// to server functions, via `@/lib/auth/middleware`). localStorage survives
// closing the phone preview. Empty until a sign-in, so the cookie path is
// untouched when no token has been stored.
const BEARER_KEY = "grok-auth.bearer-token";
const PENDING_BRIDGE_KEY = "bay-auth-bridge";

/** The stored preview bearer token, or null. */
export function getBearerToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(BEARER_KEY);
    if (saved) return saved;
    const legacy = window.sessionStorage.getItem(BEARER_KEY);
    if (!legacy) return null;
    window.localStorage.setItem(BEARER_KEY, legacy);
    return legacy;
  } catch {
    return null;
  }
}

function setBearerToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(BEARER_KEY, token);
    else window.localStorage.removeItem(BEARER_KEY);
    window.sessionStorage.removeItem(BEARER_KEY);
  } catch {
    /* storage unavailable — ignore */
  }
}

/**
 * The sandbox live preview runs this app inside an iframe on a `*.grok-sandbox.com`
 * host, where a full-page redirect to the broker can't work — so sign-in uses a
 * popup there and a normal redirect everywhere else.
 */
function inLivePreview(): boolean {
  return (
    typeof window !== "undefined" &&
    window.location.hostname.endsWith(".grok-sandbox.com")
  );
}

type PendingBridge = { id: string; at: number };

function rememberBridge(id: string): void {
  try {
    const pending: PendingBridge = { id, at: Date.now() };
    window.localStorage.setItem(PENDING_BRIDGE_KEY, JSON.stringify(pending));
  } catch {
    /* storage unavailable */
  }
}

function forgetBridge(): void {
  try {
    window.localStorage.removeItem(PENDING_BRIDGE_KEY);
  } catch {
    /* ignore */
  }
}

function readPendingBridge(): PendingBridge | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_BRIDGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingBridge;
    if (!parsed || !/^[a-f0-9]{32}$/.test(parsed.id)) return null;
    if (Date.now() - parsed.at > 3 * 60 * 1000) {
      forgetBridge();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** True while a phone is still waiting to collect an X/Google session. */
export function hasPendingSignIn(): boolean {
  return readPendingBridge() !== null;
}

async function startBridge(): Promise<string> {
  const res = await fetch("/api/auth-bridge", { method: "POST", credentials: "same-origin", cache: "no-store" });
  if (!res.ok) throw new Error("Could not start sign-in.");
  const body = (await res.json()) as { id?: string };
  if (!body.id || !/^[a-f0-9]{32}$/.test(body.id)) throw new Error("Could not start sign-in.");
  return body.id;
}

/** Pull a session token the completion page put in the URL hash. */
function captureHashSession(): boolean {
  if (typeof window === "undefined") return false;
  const hash = window.location.hash;
  if (!hash.startsWith("#auth=")) return false;
  const token = decodeURIComponent(hash.slice("#auth=".length));
  const url = new URL(window.location.href);
  url.hash = "";
  window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  if (!token) return false;
  setBearerToken(token);
  forgetBridge();
  return true;
}

async function pullBridgeToken(id: string): Promise<string | null> {
  const res = await fetch(`/api/auth-bridge?id=${id}`, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { token?: string | null };
  return body.token || null;
}

/** Message the popup posts back to the opener once sign-in completes. */
type PopupMessage = { source: "grok-auth-popup"; token: string | null; error?: string };

/**
 * Start sign-in with one upstream provider (`providerId` from `GROK_PROVIDERS`),
 * federating through the Grok auth broker.
 *
 * - **Live preview** (`*.grok-sandbox.com` iframe): opens a POPUP to
 *   `/auth/popup`, served by the template Vite plugin (see `vite.config.ts` +
 *   `popup.server.ts`) — 302s to the broker/upstream login (no app chrome) and,
 *   on return, posts the session bearer token back. We store it and refresh the
 *   session; no top-level navigation of the iframe to the broker.
 * - **Deployed** (and local non-iframe): a normal full-page redirect into the broker.
 *
 * Either way it clears any existing local session FIRST so switching providers
 * actually switches identity.
 */
export async function signIn(
  providerId: string,
  opts: { callbackURL?: string; errorCallbackURL?: string } = {},
): Promise<void> {
  const callbackURL = opts.callbackURL ?? "/";
  const errorCallbackURL = opts.errorCallbackURL ?? "/";

  if (inLivePreview()) {
    const bridge = await startBridge();
    rememberBridge(bridge);
    const popup = openSignInPopup(providerId, bridge);
    if (!popup) {
      // iOS often blocks the popup and would otherwise dump you back on this
      // screen. Stay in this window so the return can carry the session.
      window.location.assign(popupUrl(providerId, bridge));
      return;
    }
    const tokenPromise = waitForPopupToken(popup, bridge);
    await runPreSignInSignOut({
      livePreview: true,
      hasBearer: Boolean(getBearerToken()),
      requestSignOut: () => authClient.signOut(),
      clearToken: () => setBearerToken(null),
    });
    const token = await tokenPromise;
    if (!token) {
      forgetBridge();
      throw new Error("Sign-in did not finish. Try again, or use a shop login.");
    }
    forgetBridge();
    setBearerToken(token);
    try {
      await authClient.getSession();
    } catch {
      /* session store will recover on next useSession fetch */
    }
    if (typeof window !== "undefined") {
      const dest = new URL(callbackURL, window.location.origin);
      const here = window.location;
      if (dest.origin !== here.origin || dest.pathname !== here.pathname || dest.search !== here.search) {
        window.location.href = callbackURL;
      }
    }
    return;
  }

  await runPreSignInSignOut({
    livePreview: false,
    hasBearer: Boolean(getBearerToken()),
    requestSignOut: () => authClient.signOut(),
    clearToken: () => setBearerToken(null),
  });

  const { data, error } = await authClient.signIn.oauth2({
    providerId,
    callbackURL,
    errorCallbackURL,
  });
  if (error) throw new Error(error.message ?? "Sign-in failed");
  if (data?.url) window.location.href = data.url;
}

/**
 * Open `/auth/popup` in a new window. Must run synchronously inside the click
 * handler (no await before this). The path is served by the template Vite
 * plugin (`authPopupPlugin` in vite.config.ts) — NOT by a React route.
 *
 * Opens the real URL directly (not about:blank → assign). From a cross-origin
 * iframe the about:blank dance often fails on the first click and the window
 * ends up showing the app shell.
 */
function popupUrl(providerId: string, bridge: string): string {
  const origin = window.location.origin;
  return `${origin}/auth/popup?providerId=${encodeURIComponent(providerId)}&bridge=${bridge}`;
}

function openSignInPopup(providerId: string, bridge: string): Window | null {
  // Unique name per attempt so a prior attempt stuck on the SPA is not reused.
  const name = `grok-signin-${Date.now()}`;
  return window.open(popupUrl(providerId, bridge), name, "popup,width=500,height=650");
}

/**
 * Wait for the popup postMessage OR for the phone to pick the session up from
 * the server. iOS often closes the popup link (`window.opener` is null) and
 * the session has to be collected after you come back.
 */
function waitForPopupToken(popup: Window, bridge: string): Promise<string | null> {
  return new Promise((resolve) => {
    const origin = window.location.origin;
    let settled = false;
    const started = Date.now();
    const settle = (token: string | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(token);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin) return;
      const data = event.data as PopupMessage | undefined;
      if (!data || data.source !== "grok-auth-popup") return;
      settle(data.token ?? null);
    };
    const poll = window.setInterval(() => {
      if (Date.now() - started > 90_000) {
        settle(null);
        return;
      }
      void pullBridgeToken(bridge)
        .then((token) => {
          if (token) settle(token);
        })
        .catch(() => {
          /* keep waiting */
        });
    }, 800);
    function cleanup() {
      window.clearInterval(poll);
      window.removeEventListener("message", onMessage);
    }
    window.addEventListener("message", onMessage);
    void popup;
  });
}

function adoptToken(token: string): void {
  setBearerToken(token);
  forgetBridge();
  void authClient.getSession().catch(() => {
    /* useSession retries */
  });
}

if (typeof window !== "undefined") {
  if (captureHashSession()) {
    void authClient.getSession().catch(() => {
      /* useSession retries */
    });
  } else {
    const pending = readPendingBridge();
    if (pending) {
      const timer = window.setInterval(() => {
        if (!readPendingBridge()) {
          window.clearInterval(timer);
          return;
        }
        void pullBridgeToken(pending.id)
          .then((token) => {
            if (!token) return;
            window.clearInterval(timer);
            adoptToken(token);
          })
          .catch(() => {
            /* keep waiting until the bridge expires */
          });
      }, 800);
    }
  }
}

/**
 * Sign out of THIS app's local session, clear the preview token, then redirect.
 *
 * Use this, never `authClient.signOut()` — see the note on `authClient`.
 * Sequencing lives in `scripts/sign-out-plan.mjs` so it can be unit-tested.
 *
 * **Rejects when deployed if the server never confirms.** There the session is
 * an HttpOnly cookie only the server can clear, so redirecting anyway would
 * report a sign-out that did not happen. `<UserButton />` handles that for you;
 * a hand-rolled control must catch it and let the visitor retry. In the live
 * preview the local clear is sufficient, so it always resolves.
 */
export async function signOut(redirectTo = "/"): Promise<void> {
  await runSignOut({
    livePreview: inLivePreview(),
    hasBearer: Boolean(getBearerToken()),
    // Better Auth resolves with `{ error }` instead of rejecting, so surface a
    // failed response as a rejection for the sequence to act on.
    requestSignOut: async () => {
      const { error } = await authClient.signOut();
      if (error) throw new Error(error.message ?? "Sign-out failed");
    },
    clearToken: () => setBearerToken(null),
    redirect: () => {
      window.location.href = redirectTo;
    },
  });
}
