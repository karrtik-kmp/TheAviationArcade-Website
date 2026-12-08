import { setting } from "@/lib/settings";
import { currentVisitorIp } from "@/lib/visitor-ip-server";
import { createPlaneOfTheDayCache, createPlaneOfTheDayGallery } from "@/lib/plane-of-the-day";

const deps = { baseUrl: () => setting("GAME_API_BASE_URL"), clientIp: currentVisitorIp };

/** Today's Plane of the Day, cached for this server process (see lib/plane-of-the-day.ts). */
export const getPlaneOfTheDay = createPlaneOfTheDayCache(deps);

/** The archive and one-feature reads, cached for this server process (same file). */
export const planeOfTheDayGallery = createPlaneOfTheDayGallery(deps);
