import { useState } from 'react';
import {
  isSupabaseConfigured,
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from '../lib/supabase.js';
import { formatAuthError } from '../utils/authErrors.js';

/**
 * Welcome screen offering two clear paths:
 * 1) Continue as guest (local browser only, solo mode)
 * 2) Sign in via Email Magic Link or Google
 */
export default function WelcomeScreen({
  pendingInvite,
  initialShowSignIn = false,
  authError,
  onClearAuthError,
  onContinueAsGuest,
}) {
  const [showSignIn, setShowSignIn] = useState(
    Boolean(initialShowSignIn || pendingInvite || authError)
  );
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  const displayError = localError || authError;

  function getRedirectUrl() {
    const base = window.location.origin;
    return pendingInvite ? `${base}/?room=${pendingInvite}` : base;
  }

  async function handleMagicLink(event) {
    event.preventDefault();
    setLocalError('');
    onClearAuthError?.();

    if (!isSupabaseConfigured || !supabase) {
      setLocalError(
        'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env, or continue as a guest.'
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          emailRedirectTo: getRedirectUrl(),
        },
      });
      if (error) {
        setLocalError(formatAuthError(error));
      } else {
        setMagicLinkSent(true);
      }
    } catch (err) {
      setLocalError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setLocalError('');
    onClearAuthError?.();

    if (!isSupabaseConfigured || !supabase) {
      setLocalError(
        'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env, or continue as a guest.'
      );
      return;
    }

    setSubmitting(true);
    try {
      // Check if Google provider is enabled before navigating away to /auth/v1/authorize
      try {
        const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
          headers: { apikey: supabaseAnonKey },
        });
        if (res.ok) {
          const settings = await res.json();
          if (settings?.external?.google === false) {
            setLocalError(
              'Google sign-in is not enabled in Supabase yet. Enable Google under Authentication → Providers in your Supabase Dashboard (with your Google Cloud OAuth Client ID and Secret), or use Email magic link.'
            );
            setSubmitting(false);
            return;
          }
        }
      } catch {
        // Proceed to OAuth redirect if settings preflight cannot be reached.
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getRedirectUrl(),
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setLocalError(formatAuthError(error));
        setSubmitting(false);
      }
    } catch (err) {
      setLocalError(formatAuthError(err));
      setSubmitting(false);
    }
  }

  return (
    <section className="card welcome-card" aria-labelledby="welcome-heading">
      <div className="welcome-hero">
        <img
          src="/plants/sunflower-full.svg"
          alt=""
          className="welcome-illustration"
        />
        <h2 id="welcome-heading" className="card-title">
          Welcome to your study garden
        </h2>
        <p className="welcome-subtitle">
          Stay focused in calm sessions, grow hand-drawn plants, and study
          alongside friends.
        </p>
      </div>

      {pendingInvite && (
        <div className="status-banner" role="status">
          <span>
            You opened an invite for study room <strong>#{pendingInvite}</strong>.
            Sign in below and we will take you straight there.
          </span>
        </div>
      )}

      {displayError && (
        <div className="auth-alert" role="alert">
          <span>{displayError}</span>
          <button
            type="button"
            className="banner-close"
            onClick={() => {
              setLocalError('');
              onClearAuthError?.();
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="welcome-choices">
        <button
          type="button"
          className="btn btn-secondary welcome-choice-btn"
          onClick={onContinueAsGuest}
        >
          Continue as guest
        </button>
        <button
          type="button"
          className="btn btn-primary welcome-choice-btn"
          onClick={() => setShowSignIn(true)}
          aria-expanded={showSignIn}
        >
          Sign in
        </button>
      </div>

      {showSignIn && (
        <div className="signin-panel">
          <h3 className="signin-title">Sign in to sync &amp; study together</h3>

          {!isSupabaseConfigured && (
            <p className="music-hint">
              Cloud sign-in requires Supabase env vars in <code>.env</code>. Guest
              solo mode works right away without setup.
            </p>
          )}

          {magicLinkSent ? (
            <div className="status-banner" role="status">
              <span>
                Magic link sent to <strong>{email.trim()}</strong>. Check your
                inbox (and spam folder) and open the link on this device.
              </span>
              <button
                type="button"
                className="banner-close"
                onClick={() => setMagicLinkSent(false)}
              >
                Use another email
              </button>
            </div>
          ) : (
            <form onSubmit={handleMagicLink} className="signin-form" noValidate>
              <label htmlFor="signin-email" className="field-label">
                Email magic link
              </label>
              <div className="signin-email-row">
                <input
                  id="signin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="text-input"
                  autoComplete="email"
                  disabled={submitting}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Sending...' : 'Send link'}
                </button>
              </div>
            </form>
          )}

          <div className="signin-divider">
            <span>or</span>
          </div>

          <button
            type="button"
            className="btn btn-secondary google-btn"
            onClick={handleGoogleSignIn}
            disabled={submitting}
          >
            Continue with Google
          </button>
        </div>
      )}
    </section>
  );
}
