import { createFileRoute } from "@tanstack/react-router";
import { beginAuthBridge, takeAuthBridge } from "@/lib/shop/auth-bridge.server";

const COOKIE = "bay_bridge";

export const Route = createFileRoute("/api/auth-bridge")({
  server: {
    handlers: {
      POST: ({ request }) => {
        const { id, secret } = beginAuthBridge();
        const secure = new URL(request.url).protocol === "https:";
        return Response.json(
          { id },
          { headers: { "cache-control": "no-store", "set-cookie": bridgeCookie(secret, secure) } },
        );
      },
      GET: ({ request }) => {
        const id = new URL(request.url).searchParams.get("id") ?? "";
        const secret = readCookie(request, COOKIE);
        return Response.json(
          { token: secret ? takeAuthBridge(id, secret) : null },
          { headers: { "cache-control": "no-store" } },
        );
      },
    },
  },
});

function bridgeCookie(secret: string, secure: boolean): string {
  const parts = [`${COOKIE}=${secret}`, "HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=180"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    if (trimmed.slice(0, eq) !== name) continue;
    try {
      return decodeURIComponent(trimmed.slice(eq + 1));
    } catch {
      return trimmed.slice(eq + 1);
    }
  }
  return null;
}
