import { createDemoBackend } from "./demoBackend";

export const demoFetch = createDemoBackend({ latencyMs: 300, withDemoBookings: true }).fetch;
