import { EMAIL_PATTERN } from "./validateBooking";

export interface LookupFormValues {
  referenceCode: string;
  customerEmail: string;
}

export type LookupFormErrors = Partial<Record<keyof LookupFormValues, string>>;

export function validateLookup(values: LookupFormValues): LookupFormErrors {
  const errors: LookupFormErrors = {};

  const code = values.referenceCode.trim();
  if (code === "") errors.referenceCode = "Please enter your reference code.";
  else if (code.length > 30) errors.referenceCode = "That reference code is too long.";

  const email = values.customerEmail.trim();
  if (email.length === 0 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.customerEmail = "Please enter a valid email address.";
  }

  return errors;
}
