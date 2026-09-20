/**
 * Supabase Auth & REST Client
 *
 * Lightweight, zero-dependency client using standard fetch.
 * Fully compatible with Next.js edge and node runtimes.
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export interface SupabaseUser {
  id: string;
  email?: string;
  created_at?: string;
  user_metadata?: Record<string, any>;
  app_metadata?: Record<string, any>;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  user: SupabaseUser;
}

/**
 * Sign up with Email and Password
 */
export async function signUpWithEmail(email: string, password: string, metadata?: Record<string, any>): Promise<{ user: SupabaseUser | null; session?: AuthResponse | null; error?: string }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
        data: metadata || {},
      }),
    });

    const json = await res.json();
    if (!res.ok) {
      return { user: null, error: json.msg || json.error_description || json.error || "Signup failed" };
    }
    return {
      user: json.user || json,
      session: json.access_token ? json : null,
    };
  } catch (e: any) {
    return { user: null, error: e?.message || "Network error" };
  }
}

/**
 * Sign in with Email and Password
 */
export async function signInWithEmail(email: string, password: string): Promise<{ session: AuthResponse | null; error?: string }> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    const json = await res.json();
    if (!res.ok) {
      return { session: null, error: json.error_description || json.msg || json.error || "Invalid credentials" };
    }
    return { session: json };
  } catch (e: any) {
    return { session: null, error: e?.message || "Network error" };
  }
}

/**
 * Verifies a Supabase access token (JWT)
 */
export async function verifySupabaseToken(accessToken: string): Promise<SupabaseUser | null> {
  if (!accessToken) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: "GET",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return null;
    const user = await res.json();
    return user && user.id ? user : null;
  } catch {
    return null;
  }
}

/**
 * Generates the Google OAuth authorization URL
 */
export function getGoogleOAuthUrl(redirectTo?: string): string {
  const redirect = encodeURIComponent(redirectTo || (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"));
  return `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${redirect}`;
}
