import { createFileRoute } from "@tanstack/react-router";
import { clearLoginFailure, recordLoginFailure, rejectIfLoginLocked } from "@/lib/auth/login-guard.server";
import { auth } from "@/lib/auth/server";

async function handle(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname;
  const signing = request.method === "POST" && (path.endsWith("/sign-in/email") || path.endsWith("/sign-up/email"));
  if (request.method === "POST" && path.endsWith("/sign-up/email")) {
    const locked = await rejectIfLoginLocked(request);
    if (locked) return locked;
    await recordLoginFailure(request);
    return Response.json({ message: "The shop owner creates logins." }, { status: 403 });
  }
  if (!signing) return auth.handler(request);
  const locked = await rejectIfLoginLocked(request);
  if (locked) return locked;
  const response = await auth.handler(request);
  if (response.ok) await clearLoginFailure(request);
  else if (response.status === 401) await recordLoginFailure(request);
  return response;
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => auth.handler(request),
      POST: ({ request }) => handle(request),
    },
  },
});
