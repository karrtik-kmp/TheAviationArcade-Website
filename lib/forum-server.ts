import { setting } from "@/lib/settings";
import { currentVisitorIp } from "@/lib/visitor-ip-server";
import { createForumReader } from "@/lib/forum";

/** The public forum reads, cached for this server process (see lib/forum.ts). */
export const forum = createForumReader({
  baseUrl: () => setting("GAME_API_BASE_URL"),
  clientIp: currentVisitorIp,
});
