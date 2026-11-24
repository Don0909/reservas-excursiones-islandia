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
