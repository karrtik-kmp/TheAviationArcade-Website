import { setting } from "@/lib/settings";
import { currentVisitorIp } from "@/lib/visitor-ip-server";
import { createAviationCommunityReader } from "@/lib/aviation-community";

/** The published Aviation Community directory, cached for this server process (see lib/aviation-community.ts). */
export const aviationCommunity = createAviationCommunityReader({
  baseUrl: () => setting("GAME_API_BASE_URL"),
  clientIp: currentVisitorIp,
});
