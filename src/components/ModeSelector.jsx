/**
 * Lets the user choose between Study Solo and Study Together after entering.
 */
export default function ModeSelector({
  isGuest,
  pendingInvite,
  onSelectSolo,
  onSelectTogether,
  onPromptSignIn,
}) {
  return (
    <section className="mode-selector" aria-labelledby="mode-heading">
      <div className="mode-selector-intro">
        <h2 id="mode-heading" className="card-title">
          How would you like to study today?
        </h2>
        <p className="mode-selector-subtitle">
          You can switch modes anytime from the top bar.
        </p>
      </div>

      {isGuest && pendingInvite && (
        <div className="status-banner" role="status">
          <span>
            You have an invite for room <strong>#{pendingInvite}</strong>. Sign in
            to join your friends!
          </span>
          <button type="button" className="btn btn-primary" onClick={onPromptSignIn}>
            Sign in to join
          </button>
        </div>
      )}

      <div className="mode-cards">
        <button
          type="button"
          className="card mode-card"
          onClick={onSelectSolo}
        >
          <img src="/plants/lavender-full.svg" alt="" className="mode-card-img" />
          <span className="mode-card-title">Study Solo</span>
          <span className="mode-card-desc">
            Quiet focus timer, private garden, streak, and session history.
            {isGuest
              ? ' Saved in this browser.'
              : ' Synced across your devices.'}
          </span>
          <span className="mode-card-cta">Enter Solo Garden →</span>
        </button>

        <button
          type="button"
          className="card mode-card"
          onClick={isGuest ? onPromptSignIn : onSelectTogether}
        >
          <img src="/plants/monstera-full.svg" alt="" className="mode-card-img" />
          <span className="mode-card-title">
            Study Together{' '}
            {isGuest && <span className="pill-badge">Sign-in required</span>}
          </span>
          <span className="mode-card-desc">
            Create or join a study room (up to 10 people), share a live group
            timer, and grow plants together.
          </span>
          <span className="mode-card-cta">
            {isGuest ? 'Sign in for Rooms →' : 'Open Study Rooms →'}
          </span>
        </button>
      </div>
    </section>
  );
}
