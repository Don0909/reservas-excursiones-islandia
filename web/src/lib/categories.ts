import type { ActivityCategory } from "../types/activity";

export const categoryInfo: Record<ActivityCategory, { label: string; emoji: string }> = {
  aurora: { label: "Northern Lights", emoji: "🌌" },
  nature: { label: "Nature", emoji: "🏞️" },
  whales: { label: "Whales", emoji: "🐋" },
  adventure: { label: "Adventure", emoji: "🧗" },
};
