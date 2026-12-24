import { useState } from 'react';
import { getPlantImagePath } from '../config/plants.js';

/**
 * Top navigation and account bar with mode switching, sign out, and delete account.
 */
export default function AccountBar({
  user,
  profile,
  isGuest,
  activeMode,
  onChangeMode,
  onRequestSignIn,
  onSignOut,
  onDeleteAccount,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function handleConfirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await onDeleteAccount();
      setConfirmDelete(false);
    } catch (err) {
      setDeleteError(err?.message || 'Could not delete account. Please try again.');
      setDeleting(false);
    }
  }

  return (
    <div className="account-bar-wrap">
      <nav className="account-bar" aria-label="Study modes and account">
        <div className="account-nav-modes">
          <button
            type="button"
            className={`mode-btn${activeMode === 'solo' ? ' mode-btn--active' : ''}`}
            onClick={() => onChangeMode('solo')}
            aria-pressed={activeMode === 'solo'}
          >
            Study Solo
          </button>
          <button
            type="button"
            className={`mode-btn${activeMode === 'together' ? ' mode-btn--active' : ''}`}
            onClick={() => (isGuest ? onRequestSignIn() : onChangeMode('together'))}
            aria-pressed={activeMode === 'together'}
          >
            Study Together
          </button>
        </div>

        <div className="account-user-area">
          {isGuest || !user ? (
            <>
              <span className="user-chip">Guest mode</span>
              <button
                type="button"
                className="btn btn-primary btn-compact"
                onClick={onRequestSignIn}
              >
                Sign in
              </button>
            </>
          ) : (
            <>
              <span className="user-chip">
                <img
                  src={getPlantImagePath(profile?.avatar_plant || 'sunflower', 'full')}
                  alt=""
                  className="user-chip-avatar"
                />
                <span>{profile?.display_name || user.email}</span>
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={onSignOut}
              >
                Sign out
              </button>
              <button
                type="button"
                className="btn-link-danger"
                onClick={() => setConfirmDelete((prev) => !prev)}
              >
                Delete account
              </button>
            </>
          )}
        </div>
      </nav>

      {confirmDelete && (
        <div className="delete-confirm-box" role="alertdialog" aria-label="Confirm account deletion">
          <p>
            <strong>Delete your account permanently?</strong> This removes your
            profile, synced solo garden, and room memberships. Any room you host
            will pass to another member.
          </p>
          {deleteError && <p className="inline-error">{deleteError}</p>}
          <div className="delete-confirm-actions">
            <button
              type="button"
              className="btn btn-terracotta btn-compact"
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : 'Yes, delete my account'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-compact"
              onClick={() => {
                setConfirmDelete(false);
                setDeleteError('');
              }}
              disabled={deleting}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
