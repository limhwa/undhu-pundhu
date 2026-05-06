import { z } from 'zod'

const emptyStringToUndefined = (value: unknown) => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined
  }

  return value
}

const envSchema = z.object({
  VITE_SUPABASE_URL: z.preprocess(emptyStringToUndefined, z.string().url().optional()),
  VITE_SUPABASE_ANON_KEY: z.preprocess(emptyStringToUndefined, z.string().min(1).optional()),
})

const parsedEnv = envSchema.safeParse(import.meta.env)

if (!parsedEnv.success) {
  console.warn('Invalid environment variables:', parsedEnv.error.flatten().fieldErrors)
}

export const env = {
  supabaseUrl: parsedEnv.success ? (parsedEnv.data.VITE_SUPABASE_URL ?? '') : '',
  supabaseAnonKey: parsedEnv.success ? (parsedEnv.data.VITE_SUPABASE_ANON_KEY ?? '') : '',
}

export const isSupabaseConfigured = env.supabaseUrl.length > 0 && env.supabaseAnonKey.length > 0
