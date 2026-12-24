import { useEffect, useState } from 'react';
import { PLANT_STAGES, getPlantById } from '../config/plants.js';
import { formatDuration, formatSessionDate } from '../utils/time.js';
import Plant from './Plant';

/**
 * Displays a collection of grown plants and sprouts (solo or shared room garden).
 * Clicking any plant reveals its session date, duration, and grower (if shared).
 */
export default function Garden({
  plants,
  title = 'Your Garden',
  emptyMessage = 'Finish a focus session to grow your first plant here. Even if you stop early, a small sprout will remind you that you tried.',
  showGrower = false,
}) {
  const [selectedId, setSelectedId] = useState(null);

  const selectedPlant = plants.find((item) => item.id === selectedId) || null;
  const fullCount = plants.filter((item) => item.stage === 'full').length;
  const sproutCount = plants.length - fullCount;

  useEffect(() => {
    if (!selectedId) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setSelectedId(null);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedId]);

  function handleSelect(plantId) {
    setSelectedId((prev) => (prev === plantId ? null : plantId));
  }

  return (
    <section className="card" aria-labelledby="garden-heading">
      <div className="garden-header">
        <h2 id="garden-heading" className="card-title">
          {title}
        </h2>
        <p className="garden-summary">
          {plants.length === 0
            ? 'No plants yet'
            : `${plants.length} ${plants.length === 1 ? 'plant' : 'plants'} · ${fullCount} grown, ${sproutCount} ${sproutCount === 1 ? 'sprout' : 'sprouts'}`}
        </p>
      </div>

      {selectedPlant && (
        <div className="garden-detail-card" role="region" aria-label="Selected plant details">
          <div className="garden-detail-info">
            <h3>
              {getPlantById(selectedPlant.type).name} ·{' '}
              {selectedPlant.outcome === 'gave_up'
                ? 'Sprout (ended early)'
                : (PLANT_STAGES[selectedPlant.stage] || PLANT_STAGES.full).label}
            </h3>
            {showGrower && selectedPlant.growerName && (
              <p>
                <strong>Grown by:</strong> {selectedPlant.growerName}
              </p>
            )}
            <p>
              <strong>Date:</strong> {formatSessionDate(selectedPlant.completedAt)}
            </p>
            <p>
              <strong>Length:</strong> {formatDuration(selectedPlant.durationSeconds)}
            </p>
          </div>
          <button
            type="button"
            className="banner-close"
            onClick={() => setSelectedId(null)}
            aria-label="Close plant details"
          >
            Close
          </button>
        </div>
      )}

      {plants.length === 0 ? (
        <div className="garden-empty">
          <p>{emptyMessage}</p>
        </div>
      ) : (
        <div className="garden-grid">
          {plants.map((plant) => (
            <Plant
              key={plant.id}
              plant={plant}
              isSelected={plant.id === selectedId}
              onSelect={handleSelect}
              showGrower={showGrower}
            />
          ))}
        </div>
      )}
    </section>
  );
}
