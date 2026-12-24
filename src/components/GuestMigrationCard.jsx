/**
 * Prompt shown on login when the user already grew plants in guest mode.
 */
export default function GuestMigrationCard({
  guestPlantCount,
  migrating,
  onMoveToAccount,
  onSkip,
}) {
  if (!guestPlantCount) return null;

  return (
    <section
      className="card migration-card"
      aria-labelledby="migration-heading"
    >
      <h2 id="migration-heading" className="card-title">
        Move your guest garden?
      </h2>
      <p className="migration-text">
        You have <strong>{guestPlantCount}</strong>{' '}
        {guestPlantCount === 1 ? 'plant' : 'plants'} saved locally from guest
        mode. Would you like to move {guestPlantCount === 1 ? 'it' : 'them'} into
        your account so {guestPlantCount === 1 ? 'it syncs' : 'they sync'} across
        devices?
      </p>
      <div className="migration-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={onMoveToAccount}
          disabled={migrating}
        >
          {migrating ? 'Moving plants...' : 'Move guest garden'}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onSkip}
          disabled={migrating}
        >
          Not now
        </button>
      </div>
    </section>
  );
}
