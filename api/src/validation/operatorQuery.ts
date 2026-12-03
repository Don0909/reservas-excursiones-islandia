import { z } from "zod";
import { isRealDate, toIsoDate } from "../lib/dates.js";

export const MAX_OVERVIEW_DAYS = 31;
export const DEFAULT_OVERVIEW_DAYS = 14;

export function operatorQuerySchema(now: Date) {
  return z.object({
    from: z
      .string()
      .refine(isRealDate, "must be a real date in YYYY-MM-DD format")
      .default(toIsoDate(now)),
    days: z
      .string()
      .regex(/^\d+$/, "must be a whole number")
      .transform(Number)
      .pipe(z.number().int().min(1).max(MAX_OVERVIEW_DAYS))
      .default(DEFAULT_OVERVIEW_DAYS),
  });
}
