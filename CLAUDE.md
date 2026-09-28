# CLAUDE.md — TCG Price & WTB App

## What we're building
A web app for trading card game (TCG) collectors to **search cards across multiple games, compare prices from multiple sources, and build a "Want To Buy" (WTB) list that exports as a clean, shareable graphic** for posting on Carousell, Facebook groups, Instagram, and WhatsApp.

Primary market: Malaysia (prices shown in MYR by default, with source currency visible).

### Supported games
1. **Pokémon TCG** (English + Japanese): MVP
2. **One Piece Card Game**: Phase 2
3. **Gundam Card Game**: Phase 2

### Differentiator
Most TCG apps stop at price lookup. Our core feature is the **WTB List → Graphic export**: a user adds cards they want, sees all source prices side by side, and exports a well-designed image they can post as a buying listing.

---

## MVP scope (build this first, nothing more)
- [ ] Card search (Pokémon only): by name, set, card number
- [ ] Card detail page: image, set info, rarity, prices from each available source, last-updated time
- [ ] WTB list: add/remove cards, set quantity, optional target price and condition per card
- [ ] WTB graphic export: render the list as a PNG with 2–3 layout templates
- [ ] Price cache refreshed on a schedule (not live per request)
- [ ] Currency conversion to MYR

**Out of scope for MVP:** user accounts (use local storage or anonymous session for the WTB list), collection tracking, price history charts, native mobile app, selling features.

---

## Tech stack
- **Framework:** Next.js (App Router) + TypeScript (strict mode)
- **Styling:** Tailwind CSS
- **Database:** Supabase (Postgres) for cards, sets, cached prices
- **Image export:** `satori` + `@resvg/resvg-js` (or `@vercel/og`) to render WTB templates server-side as PNG
- **Scheduled jobs:** Supabase cron or Vercel Cron for price refresh
- **Hosting:** Vercel
- **Package manager:** pnpm

---

## Architecture

```
/app                 → Next.js routes (search, card/[id], wtb, api/*)
/components          → UI components
/components/wtb-templates → Graphic export layouts
/lib/sources         → One adapter per price/data source
/lib/currency        → FX conversion
/lib/db              → Supabase client + queries
/jobs                → Scheduled price-refresh scripts
/types               → Shared types
```

### Source adapter pattern (important)
Every data/price source lives in `/lib/sources/<source-name>.ts` and implements a shared interface:

```ts
interface PriceSource {
  id: string;                 // e.g. "tcgplayer", "yuyutei", "cardmarket"
  games: Game[];              // which games it covers
  currency: string;           // source currency, e.g. "USD", "JPY", "EUR"
  fetchPrices(cards: CardRef[]): Promise<PriceQuote[]>;
}
```

Adding a new source or game must not require touching UI code. The UI only reads normalized `PriceQuote` rows from the database.

### Data model (starting point)
- `games`: id, name
- `sets`: id, game_id, name, code, language, release_date
- `cards`: id, set_id, name, number, rarity, language, image_url, external_ids (jsonb)
- `price_quotes`: id, card_id, source_id, price, currency, condition, url, fetched_at
- `fx_rates`: currency, rate_to_myr, fetched_at

WTB list is client-side for MVP (local storage), shaped so it can move to the DB later.

---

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

## WTB graphic export — design requirements
This is the showcase feature. Prioritize polish here.

- **Output sizes:** 1080×1080 (Instagram/Carousell square), 1080×1350 (portrait post), 1080×1920 (story)
- **Templates (start with 3):**
  1. *Grid*: card art in a grid, name + target price under each
  2. *List*: compact rows with thumbnail, name, set code, qty, price range across sources
  3. *Showcase*: 1–3 hero cards large, rest as a smaller list
- **Content per card:** image, name, set code/number, language tag (EN/JP), quantity, price range or target price in MYR
- **Header/footer:** "WTB" title, optional user contact handle, date generated, small app watermark
- Must stay legible when a list has 1 card or 20+ cards (auto-paginate into multiple images if needed)
- Preview in-browser before export; download as PNG

---

## Design principles
- Mobile-first: most users will search and share from their phone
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
pnpm refresh      # run price refresh job manually
```

---

## Roadmap
- **Phase 1 (MVP):** Pokémon search, card detail, prices, WTB list + graphic export
- **Phase 2:** One Piece + Gundam, Yuyu-tei JP prices
- **Phase 3:** User accounts, saved WTB lists, shareable WTB link (web page, not just image)
- **Phase 4:** Price history charts, price alerts, collection tracking

## How to work with me
- Ask before adding new dependencies or changing the data model
- Build one checklist item at a time and show me the result before moving on
- When a data source is uncertain (API access, terms of use), flag it instead of guessing
