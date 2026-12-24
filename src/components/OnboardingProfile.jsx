import { useState } from 'react';
import { DEFAULT_PLANT_ID, PLANT_TYPES, getPlantImagePath } from '../config/plants.js';

/**
 * First-login profile setup: asks only for a display name and a plant avatar.
 */
export default function OnboardingProfile({
  defaultDisplayName = '',
  onComplete,
  saving,
  error,
}) {
  const [displayName, setDisplayName] = useState(
    String(defaultDisplayName || '').slice(0, 32)
  );
  const [avatarPlant, setAvatarPlant] = useState(DEFAULT_PLANT_ID);
  const [validationError, setValidationError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) {
      setValidationError('Please enter a display name (1–32 characters).');
      return;
    }
    if (trimmed.length > 32) {
      setValidationError('Display name must be 32 characters or fewer.');
      return;
    }
    setValidationError('');
    onComplete(trimmed, avatarPlant);
  }

  return (
    <section className="card onboarding-card" aria-labelledby="onboarding-heading">
      <h2 id="onboarding-heading" className="card-title">
        Set up your study card
      </h2>
      <p className="onboarding-subtitle">
        Pick a display name and a plant avatar for your garden and study rooms.
      </p>

      {(validationError || error) && (
        <div className="auth-alert" role="alert">
          <span>{validationError || error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="onboarding-form" noValidate>
        <div className="form-field">
          <label htmlFor="profile-display-name" className="field-label">
            Display name
          </label>
          <input
            id="profile-display-name"
            type="text"
            maxLength={32}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Maya"
            className="text-input"
            autoFocus
            disabled={saving}
          />
        </div>

        <fieldset className="plant-picker-fieldset">
          <legend className="plant-picker-legend">Choose your plant avatar</legend>
          <div className="plant-picker-grid">
            {PLANT_TYPES.map((plant) => {
              const isSelected = avatarPlant === plant.id;
              return (
                <button
                  key={plant.id}
                  type="button"
                  className={`plant-choice-btn${
                    isSelected ? ' plant-choice-btn--selected' : ''
                  }`}
                  onClick={() => setAvatarPlant(plant.id)}
                  aria-pressed={isSelected}
                  disabled={saving}
                >
                  <img
                    src={getPlantImagePath(plant.id, 'full')}
                    alt=""
                    className="plant-choice-thumb"
                  />
                  <span className="plant-choice-name">{plant.name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving profile...' : 'Save & Continue'}
        </button>
      </form>
    </section>
  );
}
