# Architecture

Kad.my ("kad" is Malay for card; working name) is a mobile-first TCG market and collection platform for Malaysia. All money is shown in RM.

## Stack

| Concern | Choice | Status |
| --- | --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript (strict) | In use |
| Styling | Tailwind CSS 4 with semantic design tokens (`app/globals.css`) | In use |
| Components | Own small component set in `components/ui` (no UI library) | In use |
| Charts | Hand-rolled SVG (`components/market/price-chart.tsx`) | In use |
| Tests | Vitest (pure logic + fixture-based adapter tests) | In use |
| Database | Supabase Postgres, schema in `supabase/migrations/0001_initial_schema.sql` | **Proposed, not applied** |
| Auth | Supabase Auth | Not yet; guest mode with browser storage |
| Image storage | Supabase Storage (listing photos) | Not yet |
| Scheduled jobs | Vercel Cron or Supabase cron for price imports | Not yet |

The runtime dependencies are still just `next`, `react` and `react-dom`.

## Layers

```
app/                     Routes (server components by default)
  api/market/valuations  POST: summaries + history for a set of variants
components/
  ui/                    Design-system primitives (badge, dialog, field, icons, styles)
  shell/                 Sidebar (desktop), top bar + bottom tabs (mobile)
  cards/ market/ explore/ dashboard/ collection/ lists/ profile/
lib/
  data/                  Repository interfaces + implementations
    types.ts             CatalogRepository, MarketRepository (the contract UI depends on)
    seed-repository.ts   Seed implementation (today)
    seed/                Sample catalog, deterministic sample prices, demo collection
    index.ts             Picks the implementation (swap to Supabase here)
  market/summary.ts      Market data service: estimate rules, asking stats, change %, series
  currency/fx.ts         Conversion to MYR (sample reference rates for now)
  user-data/             Guest-mode store: types, pure mutations, validation, valuation
  sources/               External catalog/price adapters (pokemontcg.io)
  explore/params.ts      URL ⇄ search params
types/                   Domain types (catalog, market, user-data, sources)
supabase/migrations/     Proposed SQL schema with RLS
```

### Data flow

* **Catalog and market data** are read on the server through `catalog` and `market` from `lib/data`. Pages never import seed data directly, so moving to Supabase means writing `supabase-repository.ts` against the same interfaces.
* **User data** (collection, purchase lists, alerts, preferences) lives in `localStorage` via `lib/user-data/store.ts` until accounts exist. State changes are pure functions in `mutations.ts` (unit-tested) so the same logic can back a server API later. Rows are shaped like the DB tables.
* **Valuations**: client views send `{variantId, condition}` pairs to `POST /api/market/valuations` and receive card info, a `MarketSummary` and optional daily history.

## Market data rules

Implemented in `lib/market/summary.ts`; covered by `summary.test.ts`.

* Three price types are kept apart: **asking** (listing), **sold** (completed transaction), **estimate** (a source's reference value).
* Each record has source, region (`MY` / `INTL`), currency, condition, collected-at and `isSample`.
* Estimated market price, strongest evidence first:
  1. ≥ 3 Malaysian sold prices in 30 days → median (medium; high at ≥ 8)
  2. ≥ 2 Malaysian asking prices in 14 days → median (low)
  3. International reference in 30 days → converted to RM, labelled **Intl ref**, never shown as a Malaysian price (low)
  4. Otherwise no estimate. Prices are never guessed.
* Windows anchor on the newest observation; data older than 7 days is flagged **Outdated**.
* 30-day change compares estimates with the **same basis** only.
* Variants (language, edition, finish) and conditions are never merged.

## Sample data policy

* All prices come from `lib/data/seed/prices.ts`. The generator is deterministic and anchored to a fixed date (`SAMPLE_AS_OF`). Every record has `isSample: true` and a `sample-*` source.
* The UI shows a **Sample** badge on every sample-derived value and a persistent notice on Explore, card pages and Profile.
* The sample catalog uses real card names and numbers where known, but is labelled as illustrative. Gundam, Digimon and Dragon Ball are registered without cards ("coming soon") instead of having invented ones.
* The marketplace shows an empty state, not fake listings.

## Adding a franchise

1. Insert a `franchises` row (seed: `SEED_FRANCHISES`).
2. Add a catalog importer in `lib/sources/<source>.ts` that outputs `SourceCard` and is tested against a saved fixture.
3. Add price sources as `data_sources` rows and importers that write `price_records`.

No UI changes are needed: filters, chips and pages read franchises as data.

## Integrations to verify before building

| Integration | Notes |
| --- | --- |
| pokemontcg.io | Card data (EN). Adapter exists. Pricing it includes is US/EU and would be `INTL` only. |
| TCGplayer / Cardmarket APIs | Access for new developers may be closed or restricted. Check before building. |
| Yuyu-tei, other JP shops | No public API. Review the terms of service and robots.txt first; scheduled job only, rate-limited. |
| One Piece / Gundam / Digimon / DBS card lists | Need a licensed or permitted dataset. |
| Malaysian sold prices | No known public feed. Options: user-reported sales, partner shops, or the platform's own marketplace once it exists. |
| FX rates | e.g. Bank Negara Malaysia published rates, via a scheduled job into `fx_rates`. |

## Milestones

1. **Foundation** (done): architecture, tokens, shell and navigation, schema proposal, repositories.
2. **Market tracker** (first version done): search and filters, card detail, estimate rules, history chart, add-to-collection, WTB and alert actions.
3. **Collection manager** (done, CSV import deferred): folders, edit/remove dialog, filters (game, folder, condition, for sale/trade, duplicates) and sorting, analytics (investment vs value, value over time, by game, by rarity, most valuable, duplicates, recently added). Logic in `lib/user-data/analytics.ts`.
4. **WTB/WTS lists** (done): list editing (rename, edit entries, priority order); post generator with Facebook/WhatsApp text and PNG images (Grid/List/Showcase × 1080² / 1080×1350 / 1080×1920, auto-paginated), download and Web Share. Pure logic in `lib/posts/`; images are rendered by `GET /api/posts/image` with `next/og` (no extra dependency). The browser sends only variant ids, quantities and the user's own prices; card names, art and market references are resolved on the server. Fonts: Geist (OFL) in `assets/fonts/`. WTS selling lists are built from the collection (`lib/user-data/selling.ts`): drafts → published ↔ reserved → sold (partial sales split the listing; sold copies can leave the collection), never listing more copies than owned. WTS posts (`/lists/sell/[id]/post`) reuse the same composer: published and reserved listings by default (drafts optional, sold never), "Reserved" marked on image and text, "RM450 nego" pricing, the first line of the description in text posts. Seller photos: the browser sends each listing's cover **thumbnail** (≤300 KB JPEG data URI, magic bytes checked, max 16) with `POST /api/posts/image`; it replaces catalog art for that render only and is not stored. Invalid photos fall back to catalog art. Sharing can also attach the original photos.

### Listing photos
- **Capture:** "Take photo" (`<input capture="environment">`, shown on touch devices) and "Upload" (multi-select, JPEG/PNG/WebP/HEIC). Max 8 per listing; first is the cover.
- **Processing in the browser before storage** (`lib/photos/process.ts`): EXIF orientation applied, long edge 2048px (JPEG q0.85) plus a 480px thumbnail, re-encoded so all metadata including GPS is removed. Files over 25 MB or under 400px are rejected with a clear message; HEIC that the browser can't decode gets iPhone-specific advice.
- **Guest storage:** IndexedDB (`lib/photos/store.ts`), referenced by id from user data; `navigator.storage.persist()` requested; unreferenced photos are deleted on update, on dialog cancel, and by a 24h garbage collector. The UI says photos aren't backed up yet.
- **With accounts (planned):** upload the processed JPEGs to a private Supabase Storage bucket via short-lived signed upload URLs; the server re-checks type (magic bytes), size and dimensions with the same rules (`lib/photos/rules.ts`), stores rows in `listing_photos`, and serves published photos through signed/CDN URLs. Moderation and duplicate/stock-image checks (perceptual hash) before public marketplace launch.
5. **Accounts and DB**: Supabase Auth, migrate guest data on sign-in, swap repositories.
6. **Marketplace**: listings, browse and filter, seller profiles and ratings, contact, favourites.
7. **Real data**: catalog imports, price feeds, scheduled summaries, FX job, alert delivery.
8. **Hardening**: end-to-end flows, accessibility audit, performance.
