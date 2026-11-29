import { z } from "zod";
import { addDays, isRealDate, toIsoDate } from "../lib/dates.js";

const email = z.string().trim().toLowerCase().max(254).email();

export function bookingSchema(now: Date) {
  const today = toIsoDate(now);
  const lastDay = toIsoDate(addDays(now, 365));

  return z
    .object({
      activitySlug: z.string().trim().min(1).max(100),
      date: z
        .string()
        .refine(isRealDate, "must be a real date in YYYY-MM-DD format")
        .refine((value) => value >= today, "must not be in the past")
        .refine((value) => value <= lastDay, "must be within the next 365 days"),
      guests: z.number().int().min(1).max(10),
      customerName: z.string().trim().min(1).max(100),
      customerEmail: email,
    })
    .strict();
}

export const lookupSchema = z
  .object({
    referenceCode: z.string().trim().toUpperCase().min(1).max(30),
    customerEmail: email,
  })
  .strict();

export const availabilityQuerySchema = z.object({
  date: z.string().refine(isRealDate, "must be a real date in YYYY-MM-DD format"),
});
export const idempotencyKeySchema = z
  .string()
  .regex(
    /^[A-Za-z0-9_-]{16,64}$/,
    "must be 16 to 64 characters: letters, digits, hyphens or underscores",
  );
