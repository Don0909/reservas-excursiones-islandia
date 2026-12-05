import type { CheckInChange, GuestBooking } from "@web/types/guide";

/**
 * Check-ins the guide has made that the server has not confirmed yet, one per booking: a later
 * tap on the same booking replaces the earlier one, so only the guide's last decision is sent.
 * Each change carries the time of the tap, so a check-in synced an hour late keeps its real time.
 */
export type PendingChanges = Record<string, Required<CheckInChange>>;

/** A change the server refused (cancelled or unknown booking): not retried, shown to the guide. */
export interface Rejected {
  referenceCode: string;
  message: string;
}

export function queueChange(
  pending: PendingChanges,
  referenceCode: string,
  checkedIn: boolean,
  at: string,
): PendingChanges {
  return { ...pending, [referenceCode]: { checkedIn, at } };
}

/** The list as the guide should see it: the server's state with the unsent taps on top. */
export function withPending(bookings: GuestBooking[], pending: PendingChanges): GuestBooking[] {
  return bookings.map((b) => {
    const change = pending[b.referenceCode];
    if (!change) return b;
    return { ...b, checkedInAt: change.checkedIn ? (b.checkedInAt ?? change.at) : null };
  });
}

export function onBoard(bookings: GuestBooking[]): { guests: number; bookings: number } {
  const checked = bookings.filter((b) => b.checkedInAt !== null);
  return { guests: checked.reduce((sum, b) => sum + b.guests, 0), bookings: checked.length };
}

export interface FlushResult {
  pending: PendingChanges;
  rejected: Rejected[];
  /** True when the network failed part-way: what is left is still waiting. */
  offline: boolean;
}

/**
 * Sends the waiting changes in the order they were made. A network failure stops the run and
 * keeps everything not yet sent; a refusal from the server drops that change and reports it.
 * Sending again is safe: the server treats the same change twice as one.
 */
export async function flush(
  pending: PendingChanges,
  send: (referenceCode: string, change: Required<CheckInChange>) => Promise<unknown>,
  isNetworkError: (error: unknown) => boolean,
): Promise<FlushResult> {
  const left: PendingChanges = { ...pending };
  const rejected: Rejected[] = [];
  const ordered = Object.entries(pending).sort(([, a], [, b]) => a.at.localeCompare(b.at));
  for (const [code, change] of ordered) {
    try {
      await send(code, change);
      delete left[code];
    } catch (error) {
      if (isNetworkError(error)) return { pending: left, rejected, offline: true };
      delete left[code];
      rejected.push({
        referenceCode: code,
        message: error instanceof Error ? error.message : "The server refused this check-in.",
      });
    }
  }
  return { pending: left, rejected, offline: false };
}
