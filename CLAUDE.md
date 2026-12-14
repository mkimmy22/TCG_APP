# CLAUDE.md — Kad.my (Malaysia TCG Market & Collection Platform)

## What we're building
A mobile-first platform for Malaysian trading card collectors to:
1. Track market prices (in RM) across TCGs
2. Manage collections and see estimated value, cost basis and gain/loss
3. Build purchase lists (WTB) and selling lists (WTS)
4. Generate shareable WTB/WTS posts (text + image) for Facebook groups, WhatsApp, Instagram, Carousell
5. Browse a local marketplace (listings + contact; no payments yet)

Games: Pokémon, One Piece, Gundam, Digimon, Yu-Gi-Oh!, Magic, Dragon Ball Super, and more later. Franchises are data, not code.

See `docs/ARCHITECTURE.md` for layers, market-data rules, the sample-data policy and milestones.

## Current state
- Done: foundation (tokens, shell, navigation), repositories, Explore, card detail, Home dashboard, Collection Manager (folders, edit, filters, analytics), WTB lists with post generator (text + PNG export, `lib/posts`, `/api/posts/image`), WTS selling lists with device photos and WTS posts (`lib/user-data/selling.ts`, `lib/photos`, `/lists/sell/[id]/post`), guest mode in localStorage (photos in IndexedDB)
- Runs on **illustrative sample data** (`lib/data/seed`). Every sample value is flagged and labelled in the UI.
- Supabase schema is proposed in `supabase/migrations/0001_initial_schema.sql` but not applied.

## Tech stack
- **Framework:** Next.js 16 (App Router) + TypeScript (strict). Read `node_modules/next/dist/docs/` before using Next APIs (see AGENTS.md).
- **Styling:** Tailwind CSS 4 using the semantic tokens in `app/globals.css` (no raw hex in components)
- **UI:** own primitives in `components/ui`; charts are hand-rolled SVG
- **Database (planned):** Supabase Postgres + Auth + Storage
- **Tests:** Vitest
- **Package manager:** pnpm

## Architecture

```
/app                  → routes (/, /explore, /cards/[id], /collection, /marketplace, /lists, /profile, /api/*)
/components/ui        → design-system primitives
/components/*         → feature components (cards, market, explore, dashboard, collection, lists, profile, shell)
/lib/data             → CatalogRepository + MarketRepository interfaces, seed implementation, sample data
/lib/market           → market data service (estimate rules, stats, series)
/lib/currency         → FX conversion to MYR
/lib/user-data        → guest-mode store, pure mutations, validation, valuation, selling lists
/lib/photos           → listing photo rules, browser processing, IndexedDB store
/lib/posts            → WTB/WTS post text, pagination, image payload
/lib/sources          → external catalog/price adapters
/types                → domain types
/supabase/migrations  → SQL schema
```

### Rules that matter
- UI reads only through `lib/data` repository interfaces; never import seed data into pages.
- A card has one identity; prices, collection entries and listings reference a **variant** (language/edition/finish) + condition.
- Keep **asking**, **sold** and **estimate** prices separate. Market prices are separate from user asking prices.
- Never present international prices converted to RM as Malaysian prices; label them "Intl ref".
- Never fabricate live prices, sales or listings. Sample data must be flagged `isSample` and visibly labelled.

### Source adapter pattern
Every external data/price source lives in `/lib/sources/<source-name>.ts`, is used only by import jobs (never per user request), and has a fixture-based parsing test. Adding a source or game must not require UI changes.

## Data sources — rules and notes
- **Pokémon card data:** pokemontcg.io API (includes some TCGplayer / Cardmarket pricing). Use this first.
- **TCGplayer:** Direct API access for new developers may be closed; verify before building. Fall back to prices included via pokemontcg.io, or PriceCharting (paid API).
- **Yuyu-tei (Japanese prices):** No public API. If scraping:
  - Check their terms of service and robots.txt first
  - Scrape **only in the scheduled job**, never on user request
  - Rate-limit (≥ 2s between requests), set a clear User-Agent, cache results
- **One Piece / Gundam:** Research card databases before Phase 2. Card lists may need to be imported from official card list pages or community datasets.
- Always store `fetched_at` and show "Updated X ago" in the UI. Never present stale prices as live.
- Always link back to the source listing.

---

## WTB/WTS post generator — design requirements (milestone 4)
A key differentiator. Prioritize polish here. Generate editable post text (Facebook/WhatsApp templates) and an image version.

- **Output sizes:** 1080×1080 (Instagram/Carousell square), 1080×1350 (portrait post), 1080×1920 (story)
- **Templates (start with 3):**
  1. *Grid*: card art in a grid, name + target price under each
  2. *List*: compact rows with thumbnail, name, set code, qty, price range across sources
  3. *Showcase*: 1–3 hero cards large, rest as a smaller list
- **Content per card:** image, name, set code/number, language tag (EN/JP), quantity, condition, target/asking price or market reference in RM (user chooses)
- **Header/footer:** "WTB"/"WTS" title, franchise, estimated total, contact handle, date generated, small app watermark
- Must stay legible when a list has 1 card or 20+ cards (auto-paginate into multiple images if needed)
- Preview in-browser before export; copy text, download PNG, share via Web Share API where supported

---

## Design principles
- Mobile-first: most users will search and share from their phone. Bottom tabs on mobile (Home, Explore, Collection, Market, My Lists); sidebar on desktop
- Avoid generic SaaS-dashboard looks: no heavy gradients, glassmorphism or glows
- Card art is the hero; keep chrome minimal
- Prices must be scannable: clear source labels, MYR conversion shown, original currency on tap/hover
- Dark mode supported from day one (card art pops on dark backgrounds)
- Accessible: sufficient contrast, tappable targets ≥ 44px

---

## Conventions
- TypeScript strict; no `any` without a comment explaining why
- Server components by default; client components only where interaction needs them
- Keep secrets in `.env.local`; never commit keys
- Write small, focused components; one feature per PR/commit
- Add a basic test for each source adapter's parsing logic (use saved fixture responses, not live calls)

## Commands
```
pnpm dev          # run locally
pnpm build        # production build
pnpm test         # run tests
pnpm lint         # eslint
pnpm typecheck    # route types + tsc
```

---

## Roadmap
See the milestone list in `docs/ARCHITECTURE.md`. Milestone 4 is complete. Next up: milestone 5 (accounts and database), pending decisions on Supabase setup.

## How to work with me
- Ask before adding new dependencies or changing the data model
- Build one checklist item at a time and show me the result before moving on
- When a data source is uncertain (API access, terms of use), flag it instead of guessing
