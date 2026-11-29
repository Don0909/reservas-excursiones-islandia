import { addDays, isRealDate, toIsoDate } from "./dates";

export interface BookingFormValues {
  date: string;
  guests: string;
  customerName: string;
  customerEmail: string;
}

export type BookingFormErrors = Partial<Record<keyof BookingFormValues, string>>;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateBooking(
  values: BookingFormValues,
  today: string,
  maxGuests = 10,
): BookingFormErrors {
  const errors: BookingFormErrors = {};
  const lastDay = toIsoDate(addDays(new Date(`${today}T00:00:00Z`), 365));

  if (values.date === "") errors.date = "Please choose a date.";
  else if (!isRealDate(values.date)) errors.date = "Please choose a valid date.";
  else if (values.date < today) errors.date = "The date cannot be in the past.";
  else if (values.date > lastDay) errors.date = "Bookings open up to one year ahead.";

  const guests = Number(values.guests);
  if (!/^\d+$/.test(values.guests) || guests < 1 || guests > maxGuests) {
    errors.guests = `Choose between 1 and ${maxGuests} guests.`;
  }

  const name = values.customerName.trim();
  if (name === "") errors.customerName = "Please enter your name.";
  else if (name.length > 100)
    errors.customerName = "The name is too long (100 characters maximum).";

  const email = values.customerEmail.trim();
  if (email.length === 0 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.customerEmail = "Please enter a valid email address.";
  }

  return errors;
}
