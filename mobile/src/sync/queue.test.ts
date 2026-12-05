import type { GuestBooking } from "@web/types/guide";
import { flush, onBoard, queueChange, withPending, type PendingChanges } from "./queue";

const bookings: GuestBooking[] = [
  { referenceCode: "RI-A", customerName: "Ana", guests: 3, checkedInAt: null },
  { referenceCode: "RI-B", customerName: "Bo", guests: 2, checkedInAt: "2027-01-04T09:00:00.000Z" },
  { referenceCode: "RI-C", customerName: "Cy", guests: 1, checkedInAt: null },
];

describe("check-in queue", () => {
  it("keeps only the last tap per booking", () => {
    let pending: PendingChanges = {};
    pending = queueChange(pending, "RI-A", true, "2027-01-04T09:10:00.000Z");
    pending = queueChange(pending, "RI-A", false, "2027-01-04T09:11:00.000Z");
    expect(pending).toEqual({ "RI-A": { checkedIn: false, at: "2027-01-04T09:11:00.000Z" } });
  });

  it("shows the unsent taps on top of the server's list and counts who is on board", () => {
    const shown = withPending(bookings, {
      "RI-A": { checkedIn: true, at: "2027-01-04T09:10:00.000Z" },
      "RI-B": { checkedIn: false, at: "2027-01-04T09:12:00.000Z" },
    });
    expect(shown.map((b) => b.checkedInAt)).toEqual(["2027-01-04T09:10:00.000Z", null, null]);
    expect(onBoard(shown)).toEqual({ guests: 3, bookings: 1 });
  });

  it("sends the changes oldest first and empties the queue", async () => {
    const sent: string[] = [];
    const result = await flush(
      {
        "RI-C": { checkedIn: true, at: "2027-01-04T09:12:00.000Z" },
        "RI-A": { checkedIn: true, at: "2027-01-04T09:10:00.000Z" },
      },
      async (code) => {
        sent.push(code);
      },
      () => false,
    );
    expect(sent).toEqual(["RI-A", "RI-C"]);
    expect(result).toEqual({ pending: {}, rejected: [], offline: false });
  });

  it("stops at a network failure and keeps everything not yet sent", async () => {
    const pending: PendingChanges = {
      "RI-A": { checkedIn: true, at: "2027-01-04T09:10:00.000Z" },
      "RI-C": { checkedIn: true, at: "2027-01-04T09:12:00.000Z" },
    };
    let calls = 0;
    const result = await flush(
      pending,
      async () => {
        calls += 1;
        if (calls === 2) throw new Error("offline");
      },
      () => true,
    );
    expect(result.offline).toBe(true);
    expect(Object.keys(result.pending)).toEqual(["RI-C"]);
  });

  it("drops and reports a change the server refuses, and carries on", async () => {
    const result = await flush(
      {
        "RI-A": { checkedIn: true, at: "2027-01-04T09:10:00.000Z" },
        "RI-C": { checkedIn: true, at: "2027-01-04T09:12:00.000Z" },
      },
      async (code) => {
        if (code === "RI-A") throw new Error("This booking was cancelled.");
      },
      () => false,
    );
    expect(result).toEqual({
      pending: {},
      rejected: [{ referenceCode: "RI-A", message: "This booking was cancelled." }],
      offline: false,
    });
  });
});
