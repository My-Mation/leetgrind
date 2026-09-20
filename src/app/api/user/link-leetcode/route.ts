import { NextRequest } from "next/server";
import { verifySupabaseToken } from "@/lib/supabase";
import { db } from "@/lib/db";
import { fetchMatchedUser } from "@/lib/leetcode";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

// GET /api/user/link-leetcode: Check current linked LeetCode username
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    let token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) token = req.cookies.get("sb_access_token")?.value || null;

    if (!token) {
      return Response.json({ authenticated: false }, { status: 401, headers: CORS_HEADERS });
    }

    const authUser = await verifySupabaseToken(token);
    if (!authUser) {
      return Response.json({ authenticated: false }, { status: 401, headers: CORS_HEADERS });
    }

    const user = await db.userSync.findFirst({
      where: {
        OR: [
          { supabaseId: authUser.id },
          ...(authUser.email ? [{ email: authUser.email }] : []),
        ],
      },
    });

    const isPlaceholder = !user || !user.username || user.username.startsWith("user_");

    return Response.json({
      authenticated: true,
      email: authUser.email,
      leetcodeUsername: isPlaceholder ? null : user.username,
      isVerified: !isPlaceholder,
    }, { headers: CORS_HEADERS });
  } catch (e: any) {
    return Response.json({ error: e?.message || "Internal server error" }, { status: 500, headers: CORS_HEADERS });
  }
}

// POST /api/user/link-leetcode: Set or update verified LeetCode username
export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    let token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) token = req.cookies.get("sb_access_token")?.value || null;

    if (!token) {
      return Response.json({ error: "Authentication required" }, { status: 401, headers: CORS_HEADERS });
    }

    const authUser = await verifySupabaseToken(token);
    if (!authUser) {
      return Response.json({ error: "Invalid authentication session" }, { status: 401, headers: CORS_HEADERS });
    }

    const body = await req.json().catch(() => ({}));
    const rawUsername = (body.leetcodeUsername || body.username || "").trim();

    if (!rawUsername) {
      return Response.json({ error: "LeetCode username is required" }, { status: 400, headers: CORS_HEADERS });
    }

    // Validate format (LeetCode usernames are alphanumeric, underscores, hyphens)
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(rawUsername)) {
      return Response.json({
        error: "Invalid username format. Must be 1-64 alphanumeric characters, underscores, or hyphens.",
      }, { status: 400, headers: CORS_HEADERS });
    }

    // Verify existence on leetcode.com
    try {
      const lcUser = await fetchMatchedUser(rawUsername);
      if (!lcUser) {
        return Response.json({
          error: `User "${rawUsername}" was not found on leetcode.com. Please check your username.`,
        }, { status: 404, headers: CORS_HEADERS });
      }
    } catch {
      // If LeetCode public API is momentarily unreachable, allow proceeding
    }

    // Find current user row
    let user = await db.userSync.findFirst({
      where: {
        OR: [
          { supabaseId: authUser.id },
          ...(authUser.email ? [{ email: authUser.email }] : []),
        ],
      },
    });

    // Check if another account already registered this LeetCode username
    const existingWithUsername = await db.userSync.findUnique({
      where: { username: rawUsername },
    });

    if (existingWithUsername && user && existingWithUsername.id !== user.id) {
      if (existingWithUsername.supabaseId && existingWithUsername.supabaseId !== authUser.id) {
        return Response.json({
          error: `The LeetCode username "${rawUsername}" is already linked to a different account.`,
        }, { status: 409, headers: CORS_HEADERS });
      }

      // If existing was created without auth, merge by attaching auth to it and deleting old placeholder
      await db.userSync.delete({ where: { id: user.id } }).catch(() => {});
      user = await db.userSync.update({
        where: { id: existingWithUsername.id },
        data: {
          supabaseId: authUser.id,
          email: authUser.email || existingWithUsername.email,
        },
      });
    } else if (user) {
      // Update existing user row
      user = await db.userSync.update({
        where: { id: user.id },
        data: {
          username: rawUsername,
          supabaseId: authUser.id,
          email: authUser.email || user.email,
        },
      });
    } else {
      // Create new user row
      user = await db.userSync.create({
        data: {
          username: rawUsername,
          supabaseId: authUser.id,
          email: authUser.email,
        },
      });
    }

    return Response.json({
      ok: true,
      leetcodeUsername: user.username,
      message: `Successfully linked and verified LeetCode username: ${user.username}`,
    }, { headers: CORS_HEADERS });
  } catch (e: any) {
    return Response.json({ error: e?.message || "Failed to link LeetCode username" }, { status: 500, headers: CORS_HEADERS });
  }
}
