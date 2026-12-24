import { PLANT_STAGES, getPlantById, getPlantImagePath } from '../config/plants.js';
import { formatDuration, formatSessionDate } from '../utils/time.js';

/**
 * Renders a single potted plant in the garden grid.
 * Clicking or pressing Enter/Space selects it to show its date and session length.
 */
export default function Plant({ plant, isSelected, onSelect, showGrower = false }) {
  const plantMeta = getPlantById(plant.type);
  const stageMeta = PLANT_STAGES[plant.stage] || PLANT_STAGES.sprout;
  const durationText = formatDuration(plant.durationSeconds);
  const dateText = formatSessionDate(plant.completedAt);

  const labelParts = [
    plantMeta.name,
    stageMeta.label,
    showGrower && plant.growerName ? `grown by ${plant.growerName}` : null,
    durationText,
    dateText,
  ].filter(Boolean);

  return (
    <button
      type="button"
      className={`plant-tile${isSelected ? ' plant-tile--selected' : ''}`}
      onClick={() => onSelect(plant.id)}
      aria-pressed={isSelected}
      aria-label={labelParts.join(', ')}
    >
      <img
        src={getPlantImagePath(plant.type, plant.stage)}
        alt=""
        className="plant-tile-img"
      />
      <span className="plant-tile-label">{plantMeta.name}</span>
      <span className="plant-tile-meta">
        {showGrower && plant.growerName
          ? plant.growerName
          : plant.stage === 'sprout'
            ? 'Sprout'
            : durationText}
      </span>
    </button>
  );
}
