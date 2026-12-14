import { seedCatalog, seedMarket } from "./seed-repository";
import type { CatalogRepository, MarketRepository } from "./types";

/**
 * Data access entry point for server code. Swap these for Supabase-backed
 * implementations once the database is provisioned; UI code only depends on
 * the repository interfaces in ./types.
 */
export const catalog: CatalogRepository = seedCatalog;
export const market: MarketRepository = seedMarket;

/** True while the app runs on illustrative seed data rather than real feeds. */
export const USING_SAMPLE_DATA = true;

export type * from "./types";
