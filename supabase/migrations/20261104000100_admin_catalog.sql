-- Admin catalogue helpers (fork A1)

-- Filterable low-stock flag for editions (originals are single pieces).
alter table public.artworks
  add column if not exists is_low_stock boolean
  generated always as (edition_type <> 'original' and stock_quantity <= low_stock_threshold) stored;

create index if not exists artworks_low_stock_idx on public.artworks (is_low_stock) where is_low_stock;
