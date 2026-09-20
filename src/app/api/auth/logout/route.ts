import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest) {
  const response = Response.json({ ok: true, message: "Logged out" });
  response.headers.set(
    "Set-Cookie",
    "sb_access_token=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly"
  );
  return response;
}
