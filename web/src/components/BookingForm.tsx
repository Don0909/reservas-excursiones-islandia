import { useId, useRef, useState, type FormEvent } from "react";
import { ApiError } from "../api/client";
import type { Booking } from "../api/bookings";
import { describeError } from "../api/errors";
import { useAvailability, useCreateBooking } from "../api/queries";
import { addDays, isRealDate, toIsoDate } from "../lib/dates";
import { formatPrice } from "../lib/formatPrice";
import { newIdempotencyKey } from "../lib/idempotencyKey";
import {
  validateBooking,
  type BookingFormErrors,
  type BookingFormValues,
} from "../lib/validateBooking";
import type { Activity } from "../types/activity";

interface BookingFormProps {
  activity: Pick<Activity, "slug" | "title" | "priceIsk" | "maxGuestsPerDay">;
}

const MAX_GUESTS_PER_BOOKING = 10;
const FIELD_ORDER: (keyof BookingFormValues)[] = [
  "date",
  "guests",
  "customerName",
  "customerEmail",
];
const emptyValues: BookingFormValues = {
  date: "",
  guests: "1",
  customerName: "",
  customerEmail: "",
};

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 aria-[invalid=true]:border-red-500 disabled:cursor-not-allowed disabled:opacity-60";
const labelClass = "mb-1 block text-xs text-slate-400";

function fieldErrorsFromApi(error: unknown): BookingFormErrors {
  const result: BookingFormErrors = {};
  if (!(error instanceof ApiError)) return result;
  for (const detail of error.details) {
    if (Object.hasOwn(emptyValues, detail.field)) {
      const field = detail.field as keyof BookingFormValues;
      if (result[field] === undefined) result[field] = detail.message;
    }
  }
  return result;
}

export function BookingForm({ activity }: BookingFormProps) {
  const idPrefix = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [now] = useState(() => new Date());
  const [values, setValues] = useState<BookingFormValues>(emptyValues);
  const [errors, setErrors] = useState<BookingFormErrors>({});
  const [booking, setBooking] = useState<Booking | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => newIdempotencyKey());
  const mutation = useCreateBooking();

  const today = toIsoDate(now);
  const lastDay = toIsoDate(addDays(now, 365));
  const maxGuests = Math.min(MAX_GUESTS_PER_BOOKING, activity.maxGuestsPerDay);
  const dateIsUsable = isRealDate(values.date) && values.date >= today && values.date <= lastDay;
  const availability = useAvailability(activity.slug, dateIsUsable ? values.date : undefined);
  const total = activity.priceIsk * (Number(values.guests) || 1);

  // After a network failure or a timeout we do not know whether the server saved the booking.
  const unknownOutcome =
    mutation.error instanceof ApiError &&
    (mutation.error.code === "network_error" || mutation.error.code === "timeout");
  const locked = unknownOutcome || mutation.isPending;

  function updateField(name: keyof BookingFormValues, value: string) {
    if (locked) return;
    setValues((current) => ({ ...current, [name]: value }));
    setIdempotencyKey(newIdempotencyKey());
    setErrors((current) => {
      if (current[name] === undefined) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function startOver() {
    mutation.reset();
    setIdempotencyKey(newIdempotencyKey());
  }

  function focusFirstError(found: BookingFormErrors) {
    const first = FIELD_ORDER.find((field) => found[field] !== undefined);
    if (first !== undefined) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    mutation.reset();

    const found = validateBooking(values, toIsoDate(new Date()), maxGuests);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstError(found);
      return;
    }

    mutation.mutate(
      {
        activitySlug: activity.slug,
        date: values.date,
        guests: Number(values.guests),
        customerName: values.customerName.trim(),
        customerEmail: values.customerEmail.trim(),
        idempotencyKey,
      },
      {
        onSuccess: (created) => setBooking(created),
        onError: (error) => {
          setErrors(fieldErrorsFromApi(error));
          if (error instanceof ApiError && error.code === "idempotency_key_reused") {
            setIdempotencyKey(newIdempotencyKey());
          }
        },
      },
    );
  }

  const fieldProps = (name: keyof BookingFormValues) => ({
    id: `${idPrefix}-${name}`,
    name,
    className: inputClass,
    disabled: locked,
    "aria-invalid": errors[name] !== undefined,
    "aria-describedby": errors[name] !== undefined ? `${idPrefix}-${name}-error` : undefined,
  });

  const errorText = (name: keyof BookingFormValues) =>
    errors[name] !== undefined ? (
      <p id={`${idPrefix}-${name}-error`} role="alert" className="mt-1 text-xs text-red-300">
        {errors[name]}
      </p>
    ) : null;

  if (booking !== null) {
    return (
      <section role="status" className="rounded-xl border border-emerald-800 bg-emerald-950/40 p-6">
        <h3 className="text-lg font-semibold">Booking confirmed</h3>
        <p className="mt-2 text-sm text-slate-300">Your reference code is</p>
        <p className="mt-1 font-mono text-2xl tracking-wider">{booking.referenceCode}</p>
        <p className="mt-3 text-sm text-slate-300">
          {booking.guests} × {booking.activityTitle} on {booking.date} ·{" "}
          {formatPrice(booking.totalPriceIsk)}
        </p>
        <p className="mt-3 text-sm text-slate-400">
          Save this code: together with your email, it is the only way to look up your booking. This
          is a demo project, so no confirmation email is sent.
        </p>
        <button
          type="button"
          className="mt-4 rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
          onClick={() => {
            setBooking(null);
            setValues(emptyValues);
            setErrors({});
            setIdempotencyKey(newIdempotencyKey());
            mutation.reset();
          }}
        >
          Make another booking
        </button>
      </section>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900 p-6"
    >
      <p className="text-xs text-slate-400">
        Demo project: please do not enter real personal data. No email will be sent.
      </p>

      <div>
        <label htmlFor={`${idPrefix}-date`} className={labelClass}>
          Date
        </label>
        <input
          type="date"
          min={today}
          max={lastDay}
          value={values.date}
          onChange={(e) => updateField("date", e.target.value)}
          {...fieldProps("date")}
        />
        {errorText("date")}
        <div aria-live="polite" className="mt-1 text-xs text-slate-400">
          {availability.data !== undefined &&
            (availability.data.available === 0
              ? "Sold out on this date."
              : `${availability.data.available} spots left on this date.`)}
          {availability.isError &&
            "We could not check availability right now. You can still try to book."}
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-guests`} className={labelClass}>
          Guests
        </label>
        <select
          value={values.guests}
          onChange={(e) => updateField("guests", e.target.value)}
          {...fieldProps("guests")}
        >
          {Array.from({ length: maxGuests }, (_, index) => index + 1).map((count) => (
            <option key={count} value={String(count)}>
              {count}
            </option>
          ))}
        </select>
        {errorText("guests")}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-customerName`} className={labelClass}>
          Full name
        </label>
        <input
          type="text"
          autoComplete="name"
          maxLength={100}
          value={values.customerName}
          onChange={(e) => updateField("customerName", e.target.value)}
          {...fieldProps("customerName")}
        />
        {errorText("customerName")}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-customerEmail`} className={labelClass}>
          Email
        </label>
        <input
          type="email"
          autoComplete="email"
          maxLength={254}
          value={values.customerEmail}
          onChange={(e) => updateField("customerEmail", e.target.value)}
          {...fieldProps("customerEmail")}
        />
        {errorText("customerEmail")}
      </div>

      {mutation.isError && (
        <div
          role="alert"
          className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-200"
        >
          <p>{describeError(mutation.error)}</p>
          {unknownOutcome && (
            <>
              <p className="mt-2 text-xs text-red-300/80">
                It is safe to try again: the same booking is never created twice. Your details are
                locked so the retry stays identical.
              </p>
              <button
                type="button"
                onClick={startOver}
                className="mt-3 rounded-lg border border-red-800 px-3 py-1.5 text-xs hover:bg-red-950"
              >
                Edit details and start over
              </button>
              <p className="mt-1 text-xs text-red-300/80">
                If your earlier attempt did go through, starting over may create a second booking.
              </p>
            </>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={mutation.isPending}
        className="rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
      >
        {mutation.isPending ? "Booking…" : `Book now · ${formatPrice(total)}`}
      </button>
    </form>
  );
}
