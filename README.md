# Kad.my — TCG prices & collection for Malaysia

Track trading card prices in RM, manage your collection, and build WTB/WTS lists. Mobile-first, multi-game.

> **Sample data:** prices, listings and sales are illustrative sample data until real, permitted feeds are connected. They are labelled as such in the app.

See `CLAUDE.md` for scope and rules, and `docs/ARCHITECTURE.md` for architecture, market-data rules and milestones.

## Setup

```bash
pnpm install
pnpm dev                     # http://localhost:3000
```

No environment variables are needed for the sample-data build. `.env.example` lists optional keys for data-source adapters.

## Scripts

- `pnpm dev`: run locally
- `pnpm build`: production build
- `pnpm test`: unit tests (market rules, user-data logic, repositories, adapters)
- `pnpm lint` / `pnpm typecheck`
