import { NextRequest } from "next/server";
import { verifySupabaseToken } from "@/lib/supabase";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    let token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token) {
      token = req.cookies.get("sb_access_token")?.value || null;
    }

    if (!token) {
      return Response.json({ authenticated: false, user: null }, { status: 401 });
    }

    const supabaseUser = await verifySupabaseToken(token);
    if (!supabaseUser) {
      return Response.json({ authenticated: false, user: null }, { status: 401 });
    }

    const profile = await db.userSync.findFirst({
      where: {
        OR: [
          { supabaseId: supabaseUser.id },
          ...(supabaseUser.email ? [{ email: supabaseUser.email }] : []),
        ],
      },
      select: {
        id: true,
        username: true,
        email: true,
        totalSolved: true,
        easySolved: true,
        mediumSolved: true,
        hardSolved: true,
        ranking: true,
      },
    });

    return Response.json({
      authenticated: true,
      user: supabaseUser,
      profile,
    });
  } catch (e: any) {
    return Response.json({ error: e?.message || "Auth check failed" }, { status: 500 });
  }
}
