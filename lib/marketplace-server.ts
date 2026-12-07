import { setting } from "@/lib/settings";
import { createMarketplaceReader } from "@/lib/marketplace";

/** The backend's published Marketplace, cached for this server process (see lib/marketplace.ts). */
const reader = createMarketplaceReader({ baseUrl: () => setting("GAME_API_BASE_URL") });

export const getMarketplaceCategories = reader.categories;
export const getMarketplacePage = reader.page;
export const getMarketplaceProduct = reader.product;
export const searchMarketplace = reader.search;
