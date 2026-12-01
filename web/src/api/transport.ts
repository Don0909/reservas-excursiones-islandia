export function isDemoMode(): boolean {
  return import.meta.env.MODE === "demo";
}

export async function transport(path: string, init: RequestInit): Promise<Response> {
  if (import.meta.env.MODE === "demo") {
    const { demoFetch } = await import("../demo/demoFetch");
    return demoFetch(path, init);
  }
  return fetch(path, init);
}
