const rawUrl = process.env.SUPABASE_URL
const secretKey = process.env.SUPABASE_SECRET_KEY
const legacyKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!rawUrl || !(secretKey || legacyKey)) {
  throw new Error("Configure SUPABASE_URL e a chave administrativa Supabase no ambiente do backend.")
}

export const supabaseUrl = rawUrl.replace(/\/$/, "")
export const supabaseApiKey = secretKey ?? legacyKey!

export function supabaseAdminHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    apikey: supabaseApiKey,
    ...(legacyKey && !secretKey && legacyKey.startsWith("eyJ") ? { Authorization: `Bearer ${legacyKey}` } : {}),
    ...extra,
  }
}
