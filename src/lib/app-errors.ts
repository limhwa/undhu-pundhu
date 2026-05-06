type ErrorLike = {
  message?: string
}

export function getAuthErrorMessage(error: ErrorLike | null | undefined) {
  const message = error?.message?.trim()

  if (!message) {
    return 'Authentication failed. Check your email and password, then try again.'
  }

  const normalizedMessage = message.toLocaleLowerCase()

  if (normalizedMessage.includes('invalid login credentials')) {
    return 'Email or password is incorrect.'
  }

  if (normalizedMessage.includes('email not confirmed')) {
    return 'Confirm your email address before signing in.'
  }

  if (normalizedMessage.includes('password should be at least')) {
    return 'Password is too short. Use at least 6 characters.'
  }

  if (normalizedMessage.includes('supabase is not configured')) {
    return 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  }

  return message
}

export function getSupabaseErrorMessage(error: ErrorLike | null | undefined) {
  const message = error?.message?.trim()

  if (!message) {
    return 'Supabase request failed. Try again in a moment.'
  }

  const normalizedMessage = message.toLocaleLowerCase()

  if (normalizedMessage.includes('study_logs') && normalizedMessage.includes('does not exist')) {
    return 'The study_logs table does not exist yet. Run the Supabase migration before using this page.'
  }

  if (normalizedMessage.includes('row-level security') || normalizedMessage.includes('violates row-level security')) {
    return 'Supabase RLS blocked this request. Make sure you are signed in and the study_logs policies are applied.'
  }

  if (normalizedMessage.includes('permission denied')) {
    return 'Supabase denied access to this data. Check the RLS policies and authenticated role permissions.'
  }

  if (normalizedMessage.includes('duplicate key')) {
    return 'A log for this date already exists. Try saving again so it updates the existing row.'
  }

  if (normalizedMessage.includes('failed to fetch') || normalizedMessage.includes('network')) {
    return 'Could not reach Supabase. Check your internet connection and environment variables.'
  }

  return message
}
