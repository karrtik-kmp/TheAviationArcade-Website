import { headers } from "next/headers";
import { visitorIp } from "@/lib/visitor-ip";

/** The current request's visitor IP (see lib/visitor-ip.ts); undefined outside a request. */
export async function currentVisitorIp(): Promise<string | undefined> {
  try {
    return visitorIp(await headers());
  } catch {
    return undefined;
  }
}
