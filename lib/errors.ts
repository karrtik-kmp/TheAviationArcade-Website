/**
 * HTTP errors and JSON responses with no Worker or framework imports, so the router, the route
 * table and their tests can load them under plain `node --test`.
 */
export class HttpError extends Error {
  status: number;
  code?: string;
  /** Every reason a request was refused, for forms that list them (a release check). */
  errors?: string[];
  /** Whole seconds to wait, sent as `Retry-After` and `retryAfter` (rate limits, storage outages). */
  retryAfter?: number;
  // Plain fields, not parameter properties: node --test strips types and cannot run those.
  constructor(status: number, message: string, code?: string, errors?: string[], retryAfter?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.retryAfter = retryAfter;
  }
}
export function sameOrigin(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    throw new HttpError(403, "This request must come from this website.");
}
export function respond(data: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}
export function failure(error: unknown) {
  if (error instanceof HttpError)
    return respond(
      {
        error: error.message,
        ...(error.code ? { code: error.code } : {}),
        ...(error.errors?.length ? { errors: error.errors } : {}),
        ...(error.retryAfter !== undefined ? { retryAfter: error.retryAfter } : {}),
      },
      error.status,
      error.retryAfter !== undefined ? { "Retry-After": String(error.retryAfter) } : undefined,
    );
  console.error(
    "Content request failed",
    error instanceof Error ? error.name : "unknown",
  );
  return respond(
    {
      error:
        "Something went wrong. Your work has not been published. Please retry.",
    },
    500,
  );
}
