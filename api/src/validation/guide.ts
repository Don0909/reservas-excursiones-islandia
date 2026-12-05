import { z } from "zod";
import { isRealDate, toIsoDate } from "../lib/dates.js";

/** How far ahead of the server's clock a check-in time may be: phones' clocks drift a little. */
const CLOCK_SLACK_MS = 5 * 60 * 1000;

export function guideQuerySchema(now: Date) {
  return z.object({
    date: z
      .string()
      .refine(isRealDate, "must be a real date in YYYY-MM-DD format")
      .default(toIsoDate(now)),
  });
}

export const referenceCodeSchema = z.string().trim().toUpperCase().min(1).max(30);

/**
 * A check-in made on the guide's phone. `at` is when the guide tapped, which can be long before
 * the request arrives if the phone was offline; without it the server's time is used.
 */
export function checkInSchema(now: Date) {
  return z
    .object({
      checkedIn: z.boolean(),
      at: z.iso
        .datetime({ offset: true })
        .transform((value) => new Date(value).toISOString())
        .refine(
          (value) => Date.parse(value) <= now.getTime() + CLOCK_SLACK_MS,
          "cannot be in the future",
        )
        .optional(),
    })
    .strict()
    .transform((value) => ({ checkedIn: value.checkedIn, at: value.at ?? now.toISOString() }));
}
