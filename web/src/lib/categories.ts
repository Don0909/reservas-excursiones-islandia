import type { ActivityCategory } from "../types/activity";

export const categoryInfo: Record<
  ActivityCategory,
  { label: string; emoji: string; textClass: string; tintClass: string }
> = {
  aurora: {
    label: "Northern Lights",
    emoji: "🌌",
    textClass: "text-cat-aurora",
    tintClass: "bg-cat-aurora/12",
  },
  nature: {
    label: "Nature",
    emoji: "🏞️",
    textClass: "text-cat-nature",
    tintClass: "bg-cat-nature/12",
  },
  whales: {
    label: "Whales",
    emoji: "🐋",
    textClass: "text-cat-whales",
    tintClass: "bg-cat-whales/12",
  },
  adventure: {
    label: "Adventure",
    emoji: "🧗",
    textClass: "text-cat-adventure",
    tintClass: "bg-cat-adventure/12",
  },
};
