import { NextRequest } from "next/server";
import { signInWithEmail } from "@/lib/supabase";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = (body.email ?? "").trim();
    const password = (body.password ?? "").trim();

    if (!email || !password) {
      return Response.json({ error: "Email and password required" }, { status: 400 });
    }

    const { session, error } = await signInWithEmail(email, password);
    if (error || !session) {
      return Response.json({ error: error || "Invalid credentials" }, { status: 401 });
    }

    const supabaseUser = session.user;

    // Find linked profile
    let profile = await db.userSync.findFirst({
      where: {
        OR: [
          { supabaseId: supabaseUser.id },
          { email },
        ],
      },
    });

    if (profile && !profile.supabaseId) {
      profile = await db.userSync.update({
        where: { id: profile.id },
        data: { supabaseId: supabaseUser.id, email },
      });
    }

    const response = Response.json({
      ok: true,
      token: session.access_token,
      user: supabaseUser,
      profile: profile
        ? {
            id: profile.id,
            username: profile.username,
            email: profile.email,
          }
        : null,
    });

    // Set HTTP-only session cookie
    response.headers.set(
      "Set-Cookie",
      `sb_access_token=${session.access_token}; Path=/; Max-Age=${session.expires_in || 3600}; SameSite=Lax; HttpOnly`
    );

    return response;
  } catch (e: any) {
    return Response.json({ error: e?.message || "Internal server error" }, { status: 500 });
  }
}
