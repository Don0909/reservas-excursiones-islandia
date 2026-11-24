export type ActivityCategory = "aurora" | "nature" | "whales" | "adventure";

export interface Activity {
  id: number;
  slug: string;
  title: string;
  description: string;
  category: ActivityCategory;
  priceIsk: number;
  durationMinutes: number;
  maxGuestsPerDay: number;
  imageUrl: string | null;
  imageCredit: string | null;
}
