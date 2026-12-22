// Trip tiers. Thresholds and names are the same for every family; the label under each
// (such as "Close to home") and the trips themselves are family data in the database.

export const TRIP_TIERS = {
  day: { steps: 120, name: "Day trip" },
  weekend: { steps: 240, name: "Weekend trip" },
  big: { steps: 480, name: "Big adventure" },
} as const;

export type TripTier = keyof typeof TRIP_TIERS;
export const TRIP_TIER_IDS = Object.keys(TRIP_TIERS) as TripTier[];
