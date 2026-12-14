-- Kad.my — initial schema (Postgres / Supabase)
-- Status: PROPOSED. Not yet applied; the app currently runs on seed data
-- through the repository interfaces in lib/data/types.ts.
--
-- Principles
--  * One central identity per printed card (cards); purchasable variants
--    (language / edition / finish) are separate rows so they are never merged.
--  * Market price records are separate from user asking prices (listings).
--  * Every price row carries source, currency, collected_at, price_type,
--    condition and an is_sample flag.
--  * User-owned rows are protected by row-level security (auth.uid()).

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ─── Reference ────────────────────────────────────────────────────────────

create type price_type as enum ('asking', 'sold', 'estimate');
create type market_region as enum ('MY', 'INTL');
create type card_condition as enum ('NM', 'LP', 'MP', 'HP', 'DMG');
create type card_finish as enum ('normal', 'holo', 'reverse-holo', 'foil', 'parallel');
create type source_kind as enum ('sample', 'api', 'feed', 'marketplace', 'manual');
create type list_priority as enum ('high', 'medium', 'low');
create type listing_status as enum ('draft', 'published', 'reserved', 'sold', 'withdrawn');

create table franchises (
  id                text primary key,                 -- 'pokemon', 'one-piece', ...
  name              text not null,
  short_name        text not null,
  color             text not null,
  catalog_available boolean not null default false,
  created_at        timestamptz not null default now()
);

create table card_sets (
  id           text primary key,
  franchise_id text not null references franchises(id),
  name         text not null,
  code         text not null,
  language     text not null,                         -- 'en', 'ja', or 'multi'
  release_date date,
  unique (franchise_id, code, language)
);

create table cards (
  id           text primary key,
  franchise_id text not null references franchises(id),
  set_id       text not null references card_sets(id),
  name         text not null,
  number       text not null,
  rarity       text,
  image_url    text,
  external_ids jsonb not null default '{}'::jsonb,    -- { "pokemontcg": "sv3pt5-199" }
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (set_id, number, name)
);
create index cards_franchise_idx on cards (franchise_id);
create index cards_name_trgm_idx on cards using gin (lower(name) gin_trgm_ops);
create index cards_external_ids_idx on cards using gin (external_ids);

create table card_variants (
  id       text primary key,
  card_id  text not null references cards(id) on delete cascade,
  language text not null,
  edition  text not null default 'standard',          -- 'standard', '1st-edition', 'unlimited', ...
  finish   card_finish not null default 'normal',
  label    text not null,
  unique (card_id, language, edition, finish)
);

-- ─── Market data ──────────────────────────────────────────────────────────

create table data_sources (
  id        text primary key,
  name      text not null,
  kind      source_kind not null,
  region    market_region not null,
  url       text,
  is_sample boolean not null default false,
  -- Terms-of-use review before enabling a source (scraping, API licence).
  terms_reviewed_at timestamptz
);

create table price_records (
  id           uuid primary key default gen_random_uuid(),
  variant_id   text not null references card_variants(id) on delete cascade,
  source_id    text not null references data_sources(id),
  price_type   price_type not null,
  region       market_region not null,
  amount       numeric(12, 2) not null check (amount >= 0),
  currency     char(3) not null,
  condition    card_condition not null,
  collected_at timestamptz not null,
  url          text,
  is_sample    boolean not null default false,
  -- Optional external id to de-duplicate re-imported observations.
  external_ref text,
  unique (source_id, external_ref)
);
create index price_records_lookup_idx on price_records (variant_id, condition, collected_at desc);

-- Latest computed summary per variant/condition, refreshed by a scheduled job
-- (lib/market/summary.ts rules) so pages don't aggregate on every request.
create table market_summaries (
  variant_id   text not null references card_variants(id) on delete cascade,
  condition    card_condition not null,
  estimate_myr numeric(12, 2),
  basis        text not null check (basis in ('my-sold', 'my-asking', 'intl-reference', 'none')),
  confidence   text check (confidence in ('high', 'medium', 'low')),
  asking_low   numeric(12, 2),
  asking_avg   numeric(12, 2),
  asking_high  numeric(12, 2),
  asking_count integer not null default 0,
  sold_count   integer not null default 0,
  last_sold_myr numeric(12, 2),
  change_pct   numeric(8, 2),
  as_of        timestamptz,
  is_sample    boolean not null default false,
  computed_at  timestamptz not null default now(),
  primary key (variant_id, condition)
);

create table fx_rates (
  currency    char(3) not null,
  rate_to_myr numeric(14, 6) not null check (rate_to_myr > 0),
  source      text not null,
  fetched_at  timestamptz not null,
  primary key (currency, fetched_at)
);

-- ─── Users ────────────────────────────────────────────────────────────────

create table profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  display_name   text not null,
  contact_handle text,
  theme          text not null default 'system' check (theme in ('system', 'light', 'dark')),
  created_at     timestamptz not null default now()
);

create table seller_profiles (
  user_id      uuid primary key references profiles(id) on delete cascade,
  shop_name    text,
  location     text,                                  -- state / city in Malaysia
  bio          text,
  rating_avg   numeric(3, 2),
  rating_count integer not null default 0,
  verified_at  timestamptz,
  created_at   timestamptz not null default now()
);

-- ─── Collections ──────────────────────────────────────────────────────────

create table collection_folders (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table collection_entries (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references profiles(id) on delete cascade,
  variant_id         text not null references card_variants(id),
  folder_id          uuid references collection_folders(id) on delete set null,
  quantity           integer not null check (quantity > 0),
  condition          card_condition not null,
  purchase_price_myr numeric(12, 2) check (purchase_price_myr >= 0),
  purchase_date      date,
  for_sale           boolean not null default false,
  for_trade          boolean not null default false,
  notes              text not null default '',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index collection_entries_user_idx on collection_entries (user_id);

-- Individual purchases (cost-basis lots) when a user buys the same card more than once.
create table purchase_records (
  id                  uuid primary key default gen_random_uuid(),
  collection_entry_id uuid not null references collection_entries(id) on delete cascade,
  quantity            integer not null check (quantity > 0),
  unit_price_myr      numeric(12, 2) not null check (unit_price_myr >= 0),
  purchased_on        date,
  seller_note         text
);

-- ─── Purchase lists (WTB) ─────────────────────────────────────────────────

create table purchase_lists (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table purchase_list_entries (
  id               uuid primary key default gen_random_uuid(),
  list_id          uuid not null references purchase_lists(id) on delete cascade,
  variant_id       text not null references card_variants(id),
  quantity         integer not null check (quantity > 0),
  target_price_myr numeric(12, 2) check (target_price_myr >= 0),
  condition        card_condition not null,
  priority         list_priority not null default 'medium',
  created_at       timestamptz not null default now(),
  unique (list_id, variant_id, condition)           -- same card may appear on different lists
);

-- ─── Selling lists (WTS) & marketplace ────────────────────────────────────

create table selling_lists (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now()
);

create table marketplace_listings (
  id                  uuid primary key default gen_random_uuid(),
  seller_id           uuid not null references profiles(id) on delete cascade,
  selling_list_id     uuid references selling_lists(id) on delete set null,
  -- Listings are created from the seller's collection and always point at the
  -- central card variant, never a free-text card.
  collection_entry_id uuid references collection_entries(id) on delete set null,
  variant_id          text not null references card_variants(id),
  condition           card_condition not null,
  quantity            integer not null check (quantity > 0),
  -- Drafts may have no price yet; publishing requires one (app-enforced).
  asking_price_myr    numeric(12, 2) check (asking_price_myr > 0),
  negotiable          boolean not null default false,
  description         text not null default '' check (char_length(description) <= 500),
  status              listing_status not null default 'draft',
  published_at        timestamptz,
  sold_at             timestamptz,
  sold_price_myr      numeric(12, 2) check (sold_price_myr >= 0),  -- private to the seller
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index marketplace_listings_browse_idx on marketplace_listings (status, variant_id);

create table listing_photos (
  id           uuid primary key default gen_random_uuid(),
  listing_id   uuid not null references marketplace_listings(id) on delete cascade,
  storage_path text not null,                         -- Supabase Storage object (private bucket)
  thumb_path   text not null,
  width        integer not null check (width > 0),
  height       integer not null check (height > 0),
  bytes        integer not null check (bytes > 0),
  position     smallint not null default 0 check (position between 0 and 7),
  created_at   timestamptz not null default now(),
  unique (listing_id, position)
);

create table seller_ratings (
  id         uuid primary key default gen_random_uuid(),
  seller_id  uuid not null references profiles(id) on delete cascade,
  rater_id   uuid not null references profiles(id) on delete cascade,
  listing_id uuid references marketplace_listings(id) on delete set null,
  score      smallint not null check (score between 1 and 5),
  comment    text,
  created_at timestamptz not null default now(),
  unique (rater_id, listing_id),
  check (seller_id <> rater_id)
);

create table favourites (
  user_id    uuid not null references profiles(id) on delete cascade,
  listing_id uuid not null references marketplace_listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- ─── Alerts, posts, activity ──────────────────────────────────────────────

create table price_alerts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles(id) on delete cascade,
  variant_id   text not null references card_variants(id),
  condition    card_condition not null,
  direction    text not null check (direction in ('below', 'above')),
  target_myr   numeric(12, 2) not null check (target_myr > 0),
  triggered_at timestamptz,
  created_at   timestamptz not null default now()
);

create table social_post_templates (
  id         text primary key,                        -- 'fb-group-wtb', 'whatsapp-wts', ...
  kind       text not null check (kind in ('wtb', 'wts')),
  channel    text not null check (channel in ('facebook', 'whatsapp', 'instagram', 'generic')),
  name       text not null,
  body       text not null,                           -- template with placeholders
  is_default boolean not null default false
);

create table activity_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  type       text not null,
  variant_id text references card_variants(id),
  message    text not null,
  at         timestamptz not null default now()
);
create index activity_events_user_idx on activity_events (user_id, at desc);

-- ─── Row-level security ───────────────────────────────────────────────────
-- Catalog and market tables: public read, service-role write.
alter table franchises enable row level security;
alter table card_sets enable row level security;
alter table cards enable row level security;
alter table card_variants enable row level security;
alter table data_sources enable row level security;
alter table price_records enable row level security;
alter table market_summaries enable row level security;
alter table fx_rates enable row level security;
create policy "public read" on franchises for select using (true);
create policy "public read" on card_sets for select using (true);
create policy "public read" on cards for select using (true);
create policy "public read" on card_variants for select using (true);
create policy "public read" on data_sources for select using (true);
create policy "public read" on price_records for select using (true);
create policy "public read" on market_summaries for select using (true);
create policy "public read" on fx_rates for select using (true);

-- User-owned tables: owner only.
alter table profiles enable row level security;
create policy "own profile" on profiles for all using (id = auth.uid()) with check (id = auth.uid());

alter table collection_folders enable row level security;
create policy "own rows" on collection_folders for all using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table collection_entries enable row level security;
create policy "own rows" on collection_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table purchase_lists enable row level security;
create policy "own rows" on purchase_lists for all using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table selling_lists enable row level security;
create policy "own rows" on selling_lists for all using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table price_alerts enable row level security;
create policy "own rows" on price_alerts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table activity_events enable row level security;
create policy "own rows" on activity_events for all using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table favourites enable row level security;
create policy "own rows" on favourites for all using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table purchase_list_entries enable row level security;
create policy "via own list" on purchase_list_entries for all
  using (exists (select 1 from purchase_lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from purchase_lists l where l.id = list_id and l.user_id = auth.uid()));

alter table purchase_records enable row level security;
create policy "via own entry" on purchase_records for all
  using (exists (select 1 from collection_entries e where e.id = collection_entry_id and e.user_id = auth.uid()))
  with check (exists (select 1 from collection_entries e where e.id = collection_entry_id and e.user_id = auth.uid()));

-- Marketplace: anyone can read published listings; sellers manage their own.
alter table marketplace_listings enable row level security;
create policy "read published" on marketplace_listings for select using (status = 'published' or seller_id = auth.uid());
create policy "seller writes" on marketplace_listings for insert with check (seller_id = auth.uid());
create policy "seller updates" on marketplace_listings for update using (seller_id = auth.uid()) with check (seller_id = auth.uid());
create policy "seller deletes" on marketplace_listings for delete using (seller_id = auth.uid());

alter table listing_photos enable row level security;
create policy "read with listing" on listing_photos for select
  using (exists (select 1 from marketplace_listings m where m.id = listing_id and (m.status = 'published' or m.seller_id = auth.uid())));
create policy "seller manages" on listing_photos for all
  using (exists (select 1 from marketplace_listings m where m.id = listing_id and m.seller_id = auth.uid()))
  with check (exists (select 1 from marketplace_listings m where m.id = listing_id and m.seller_id = auth.uid()));

alter table seller_profiles enable row level security;
create policy "public read" on seller_profiles for select using (true);
create policy "own seller profile" on seller_profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table seller_ratings enable row level security;
create policy "public read" on seller_ratings for select using (true);
create policy "rate as self" on seller_ratings for insert with check (rater_id = auth.uid());

alter table social_post_templates enable row level security;
create policy "public read" on social_post_templates for select using (true);
