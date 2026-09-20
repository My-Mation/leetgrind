import { NextRequest } from "next/server";
import { verifySupabaseToken } from "@/lib/supabase";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const accessToken = (body.access_token || body.token || "").trim();

    if (!accessToken) {
      return Response.json({ error: "Access token required" }, { status: 400 });
    }

    const supabaseUser = await verifySupabaseToken(accessToken);
    if (!supabaseUser) {
      return Response.json({ error: "Invalid or expired token" }, { status: 401 });
    }

    const email = supabaseUser.email || "";

    // Find linked profile or create new one
    let profile = await db.userSync.findFirst({
      where: {
        OR: [
          { supabaseId: supabaseUser.id },
          ...(email ? [{ email }] : []),
        ],
      },
    });

    if (profile) {
      if (!profile.supabaseId || (email && profile.email !== email)) {
        profile = await db.userSync.update({
          where: { id: profile.id },
          data: { supabaseId: supabaseUser.id, ...(email ? { email } : {}) },
        });
      }
    } else {
      // Create userSync entry if username metadata is provided or default to email prefix
      const defaultUsername = `user_${supabaseUser.id.slice(0, 8)}`;

      profile = await db.userSync.create({
        data: {
          username: defaultUsername.toLowerCase().replace(/[^a-z0-9_]/g, ""),
          email,
          supabaseId: supabaseUser.id,
          totalSolved: 0,
          easySolved: 0,
          mediumSolved: 0,
          hardSolved: 0,
        },
      });
    }

    const response = Response.json({
      ok: true,
      token: accessToken,
      user: supabaseUser,
      profile: {
        id: profile.id,
        username: profile.username,
        email: profile.email,
      },
    });

    // Set HTTP-only session cookie
    response.headers.set(
      "Set-Cookie",
      `sb_access_token=${accessToken}; Path=/; Max-Age=2592000; SameSite=Lax; HttpOnly`
    );

    return response;
  } catch (e: any) {
    return Response.json({ error: e?.message || "Internal server error" }, { status: 500 });
  }
}
