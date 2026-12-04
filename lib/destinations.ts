type Season = "spring" | "summer" | "fall" | "winter";

export type DestinationInfo = {
  name: string;
  bestSeasons: Season[];
  knownFor: string[];
  averageDailyBudgetUSD: { budget: number; midRange: number; luxury: number };
  visaNotes?: string;
};

// Illustrative daily budgets for the brief's mock travel data API.
const destinations: DestinationInfo[] = [
  { name: "Kyoto", bestSeasons: ["spring", "fall"], knownFor: ["shojin ryori, a vegetarian temple cuisine", "gardens", "historic temples"], averageDailyBudgetUSD: { budget: 80, midRange: 160, luxury: 350 } },
  { name: "Lisbon", bestSeasons: ["spring", "fall"], knownFor: ["tilework", "hilltop views", "fado"], averageDailyBudgetUSD: { budget: 75, midRange: 140, luxury: 300 } },
  { name: "Mexico City", bestSeasons: ["spring", "fall"], knownFor: ["museums", "public parks", "food markets"], averageDailyBudgetUSD: { budget: 65, midRange: 125, luxury: 280 } },
  { name: "Reykjavik", bestSeasons: ["summer", "winter"], knownFor: ["geothermal pools", "northern lights", "modern architecture"], averageDailyBudgetUSD: { budget: 125, midRange: 225, luxury: 430 } },
  { name: "Vancouver", bestSeasons: ["summer", "fall"], knownFor: ["waterfront cycling", "forested trails", "Asian cuisine"], averageDailyBudgetUSD: { budget: 100, midRange: 190, luxury: 370 } },
];

export async function getDestinationInfo(name: string): Promise<DestinationInfo | null> {
  const normalizedName = name.trim().toLowerCase();
  return destinations.find((destination) => destination.name.toLowerCase() === normalizedName) ?? null;
}
