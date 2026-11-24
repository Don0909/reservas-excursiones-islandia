import { z } from "zod";

const positiveInt = z
  .string()
  .regex(/^\d+$/, "must be a whole number")
  .transform(Number)
  .pipe(z.number().int().positive().max(1_000_000));

export const activityQuerySchema = z.object({
  category: z.enum(["aurora", "nature", "whales", "adventure"]).optional(),
  maxPrice: positiveInt.optional(),
  search: z.string().trim().max(100).optional(),
});
