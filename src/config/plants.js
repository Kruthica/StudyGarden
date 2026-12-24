/**
 * Plant configuration — single source of truth for all plant types and growth stages.
 *
 * To add a new plant type without touching any component logic:
 * 1. Add a new object to PLANT_TYPES below with a unique `id`.
 * 2. Add 3 SVG files to /public/plants/:
 *    - `<id>-sprout.svg`
 *    - `<id>-half.svg`
 *    - `<id>-full.svg`
 */

export const PLANT_TYPES = [
  {
    id: 'sunflower',
    name: 'Sunflower',
    tagline: 'Bright and steady',
  },
  {
    id: 'lavender',
    name: 'Lavender',
    tagline: 'Calm and fragrant',
  },
  {
    id: 'monstera',
    name: 'Monstera',
    tagline: 'Lush and playful',
  },
];

export const DEFAULT_PLANT_ID = PLANT_TYPES[0].id;

export const PLANT_STAGES = {
  sprout: {
    id: 'sprout',
    label: 'Sprout',
  },
  half: {
    id: 'half',
    label: 'Growing',
  },
  full: {
    id: 'full',
    label: 'Full bloom',
  },
};

/**
 * Returns the plant definition for an ID, falling back to the default plant
 * if an unknown or removed plant ID is encountered in saved data.
 */
export function getPlantById(plantId) {
  return PLANT_TYPES.find((plant) => plant.id === plantId) || PLANT_TYPES[0];
}

/**
 * Checks whether a plant ID exists in PLANT_TYPES.
 */
export function isValidPlantId(plantId) {
  return PLANT_TYPES.some((plant) => plant.id === plantId);
}

/**
 * Maps session progress (0 to 1) to a plant growth stage:
 * - 0% to <50%: sprout
 * - 50% to <100%: half
 * - 100%: full
 */
export function getGrowthStage(progress) {
  if (progress >= 1) return 'full';
  if (progress >= 0.5) return 'half';
  return 'sprout';
}

/**
 * Returns the public URL for a plant illustration by type and stage.
 */
export function getPlantImagePath(plantId, stage) {
  const safePlant = getPlantById(plantId);
  const safeStage = PLANT_STAGES[stage] ? stage : 'sprout';
  return `/plants/${safePlant.id}-${safeStage}.svg`;
}
