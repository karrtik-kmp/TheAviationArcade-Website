/**
 * The visitor's IP for the backend's per-IP limit on public reads (audit 2026-12-08 finding 4). The website reaches
 * the backend from 127.0.0.1, so without it every visitor shares one budget. Only nginx's `X-Real-IP` is used: nginx
 * overwrites it, while the visitor's own `X-Forwarded-For` is whatever they typed. Relative imports only.
 */
export function visitorIp(headers: { get(name: string): string | null }): string | undefined {
  const ip = headers.get("x-real-ip")?.trim();
  return ip && /^[0-9A-Fa-f.:]{2,45}$/.test(ip) ? ip : undefined;
}

/** Request headers for a public backend read, with the visitor's IP when there is one. */
export const publicReadHeaders = (ip: string | undefined, extra: Record<string, string> = {}): Record<string, string> => ({
  Accept: "application/json",
  ...extra,
  ...(ip ? { "X-Forwarded-For": ip } : {}),
});
