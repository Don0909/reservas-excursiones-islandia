import { ApiError } from "./client";

export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "network_error") return error.message;
    if (error.status >= 500 || error.code === "unexpected_response") {
      return "The server had a problem. Please try again in a moment.";
    }
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
