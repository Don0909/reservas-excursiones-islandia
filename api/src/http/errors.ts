import type { Response } from "express";

export interface ErrorDetail {
  field: string;
  message: string;
}

export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: ErrorDetail[],
) {
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
}

export function sendValidationError(
  res: Response,
  code: string,
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
) {
  sendError(
    res,
    400,
    code,
    "Some fields are not valid.",
    issues.map((issue) => ({
      field: issue.path.map(String).join("."),
      message: issue.message,
    })),
  );
}
