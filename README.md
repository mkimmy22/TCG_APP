# TCG Price & WTB

Search trading cards, compare prices in MYR, and export WTB lists as shareable images. See `CLAUDE.md` for scope and architecture.

## Setup

```bash
pnpm install
cp .env.example .env.local   # optional: add a pokemontcg.io API key
pnpm dev                     # http://localhost:3000
```

## Scripts

- `pnpm dev`: run locally
- `pnpm build`: production build
- `pnpm test`: unit tests (source adapters are tested against saved fixtures)
- `pnpm lint` / `pnpm typecheck`
