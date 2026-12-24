/**
 * Extracts and translates Supabase auth errors from URL params or SDK errors
 * into clear, student-friendly messages.
 */

export function extractAuthErrorFromUrl() {
  if (typeof window === 'undefined') return '';

  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const errorCode =
    hashParams.get('error_code') || searchParams.get('error_code') || '';
  const errorName = hashParams.get('error') || searchParams.get('error') || '';
  const errorDescription =
    hashParams.get('error_description') ||
    searchParams.get('error_description') ||
    '';

  if (!errorCode && !errorName && !errorDescription) {
    return '';
  }

  return formatAuthError({
    code: errorCode,
    message: errorDescription || errorName,
  });
}

export function clearAuthParamsFromUrl() {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  ['error', 'error_code', 'error_description', 'code'].forEach((param) => {
    url.searchParams.delete(param);
  });

  // Only clear hash if it contains Supabase auth tokens or errors
  if (
    url.hash.includes('error=') ||
    url.hash.includes('access_token=') ||
    url.hash.includes('refresh_token=')
  ) {
    url.hash = '';
  }

  window.history.replaceState({}, document.title, url.toString());
}

export function formatAuthError(error) {
  if (!error) return '';

  const code = String(error.code || '').toLowerCase();
  const message = String(error.message || '').toLowerCase();

  if (
    code === 'otp_expired' ||
    message.includes('expired') ||
    message.includes('invalid or has expired')
  ) {
    return 'That sign-in link has expired or was already used. Please request a fresh magic link.';
  }

  if (message.includes('rate limit') || code === 'over_email_send_rate_limit') {
    return 'Too many sign-in emails sent recently. Please wait a minute and try again.';
  }

  if (message.includes('invalid email')) {
    return 'Please enter a valid email address.';
  }

  if (message.includes('access_denied') || message.includes('cancelled')) {
    return 'Sign-in was cancelled. You can try again or continue as a guest.';
  }

  if (message.includes('provider is not enabled')) {
    return 'Google sign-in is not enabled in this Supabase project yet. Try email magic link or enable Google in Supabase Auth.';
  }

  if (message.includes('unable to exchange external code')) {
    return 'Google rejected the OAuth token exchange. Double-check that the Google Client ID and Client Secret (GOCSPX-...) in Supabase Authentication → Providers → Google match your Google Cloud Web OAuth client with no extra spaces, then save and try again.';
  }

  if (error.message) {
    return error.message;
  }

  return 'Sign-in failed. Please try again.';
}
