import { useId, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { describeError } from "../api/errors";
import { useLookupBooking } from "../api/queries";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { formatPrice } from "../lib/formatPrice";
import {
  validateLookup,
  type LookupFormErrors,
  type LookupFormValues,
} from "../lib/validateLookup";
import { pageTitle } from "../lib/siteName";

const emptyValues: LookupFormValues = { referenceCode: "", customerEmail: "" };

const inputClass =
  "w-full rounded-lg border border-field-line bg-canvas px-3 py-2 text-sm text-ink aria-[invalid=true]:border-danger-fg";
const labelClass = "mb-1 block text-xs text-muted";

export function BookingsPage() {
  useDocumentTitle(pageTitle("My bookings"));
  const idPrefix = useId();
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<LookupFormValues>(emptyValues);
  const [errors, setErrors] = useState<LookupFormErrors>({});
  const lookup = useLookupBooking();

  function updateField(name: keyof LookupFormValues, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      if (current[name] === undefined) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookup.isPending) return;
    lookup.reset();

    const found = validateLookup(values);
    setErrors(found);
    if (found.referenceCode !== undefined) {
      codeRef.current?.focus();
      return;
    }
    if (found.customerEmail !== undefined) {
      emailRef.current?.focus();
      return;
    }

    lookup.mutate(
      {
        referenceCode: values.referenceCode.trim().toUpperCase(),
        customerEmail: values.customerEmail.trim(),
      },
      { onSuccess: () => setValues(emptyValues) },
    );
  }

  const booking = lookup.data;

  return (
    <section className="max-w-xl">
      <h2 className="mb-2 text-2xl font-bold">My bookings</h2>
      <p className="mb-6 text-sm text-muted">
        Enter the reference code you received when you booked, together with the email you used.
      </p>

      {booking !== undefined ? (
        <div role="status" className="rounded-2xl border border-ok-line bg-ok-bg text-ok-fg p-6">
          <h3 className="text-lg font-semibold">Booking found</h3>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Reference code</dt>
              <dd className="font-mono">{booking.referenceCode}</dd>
            </div>
            <div>
              <dt className="text-muted">Activity</dt>
              <dd>
                <Link
                  to={`/activities/${booking.activitySlug}`}
                  className="text-link hover:underline"
                >
                  {booking.activityTitle}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-muted">Date</dt>
              <dd>{booking.date}</dd>
            </div>
            <div>
              <dt className="text-muted">Guests</dt>
              <dd>{booking.guests}</dd>
            </div>
            <div>
              <dt className="text-muted">Name</dt>
              <dd>{booking.customerName}</dd>
            </div>
            <div>
              <dt className="text-muted">Status</dt>
              <dd>{booking.status === "confirmed" ? "Confirmed" : "Cancelled"}</dd>
            </div>
            <div>
              <dt className="text-muted">Total</dt>
              <dd>{formatPrice(booking.totalPriceIsk)}</dd>
            </div>
          </dl>
          <button
            type="button"
            className="mt-6 rounded-lg border border-field-line px-4 py-2 text-sm hover:bg-surface-2"
            onClick={() => {
              lookup.reset();
              setValues(emptyValues);
              setErrors({});
            }}
          >
            Look up another booking
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6"
        >
          <p className="text-xs text-muted">
            Demo project: please do not enter real personal data.
          </p>

          <div>
            <label htmlFor={`${idPrefix}-code`} className={labelClass}>
              Reference code
            </label>
            <input
              ref={codeRef}
              id={`${idPrefix}-code`}
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              className={inputClass}
              value={values.referenceCode}
              onChange={(e) => updateField("referenceCode", e.target.value)}
              aria-invalid={errors.referenceCode !== undefined}
              aria-describedby={errors.referenceCode ? `${idPrefix}-code-error` : undefined}
            />
            {errors.referenceCode && (
              <p id={`${idPrefix}-code-error`} role="alert" className="mt-1 text-xs text-danger-fg">
                {errors.referenceCode}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={`${idPrefix}-email`} className={labelClass}>
              Email
            </label>
            <input
              ref={emailRef}
              id={`${idPrefix}-email`}
              type="email"
              autoComplete="email"
              maxLength={254}
              className={inputClass}
              value={values.customerEmail}
              onChange={(e) => updateField("customerEmail", e.target.value)}
              aria-invalid={errors.customerEmail !== undefined}
              aria-describedby={errors.customerEmail ? `${idPrefix}-email-error` : undefined}
            />
            {errors.customerEmail && (
              <p
                id={`${idPrefix}-email-error`}
                role="alert"
                className="mt-1 text-xs text-danger-fg"
              >
                {errors.customerEmail}
              </p>
            )}
          </div>

          {lookup.isError && (
            <p
              role="alert"
              className="rounded-lg border border-danger-line bg-danger-bg p-3 text-sm text-danger-fg"
            >
              {describeError(lookup.error)}
            </p>
          )}

          <button
            type="submit"
            disabled={lookup.isPending}
            className="rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-accent-fg hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted"
          >
            {lookup.isPending ? "Looking up…" : "Look up booking"}
          </button>
        </form>
      )}
    </section>
  );
}
