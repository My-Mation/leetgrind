import { NextRequest } from "next/server";
import { signUpWithEmail } from "@/lib/supabase";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = (body.email ?? "").trim();
    const password = (body.password ?? "").trim();
    const username = (body.username ?? "").trim();

    if (!email || !password) {
      return Response.json({ error: "Email and password required" }, { status: 400 });
    }

    const { user, session, error } = await signUpWithEmail(email, password, { username });
    if (error || !user) {
      return Response.json({ error: error || "Signup failed" }, { status: 400 });
    }

    // Link or create UserSync profile
    const targetUsername = username || email.split("@")[0];
    let profile = await db.userSync.findFirst({
      where: { OR: [{ supabaseId: user.id }, { username: targetUsername }] },
    });

    if (profile) {
      profile = await db.userSync.update({
        where: { id: profile.id },
        data: { supabaseId: user.id, email },
      });
    } else {
      profile = await db.userSync.create({
        data: {
          supabaseId: user.id,
          email,
          username: targetUsername,
        },
      });
    }

    return Response.json({
      ok: true,
      user,
      session,
      profile: {
        id: profile.id,
        username: profile.username,
        email: profile.email,
      },
    });
  } catch (e: any) {
    return Response.json({ error: e?.message || "Internal server error" }, { status: 500 });
  }
}
