-- Supabase `products` table schema for Admin Product Management & CJ Dropshipping Sync
-- Run this in your Supabase SQL Editor if your `products` table does not yet have `sku`, `status`, or `variants`.

create table if not exists public.products (
  id text primary key,
  sku text unique,
  product_name text not null,
  price numeric not null default 0,
  original_price numeric default 0,
  images_urls jsonb default '[]'::jsonb,
  sizes jsonb default '["S","M","L","XL"]'::jsonb,
  colors jsonb default '[]'::jsonb,
  variants jsonb default '[]'::jsonb,
  stock_quantity integer default 100,
  in_stock boolean default true,
  status text not null default 'active' check (status in ('active', 'disabled')),
  category text default 'women_western',
  subcategory text default 'CJ Dropshipping',
  fabric text default 'Export Grade',
  description text default '',
  rating numeric default 4.7,
  reviews_count integer default 1,
  cj_pid text,
  retail_price_usd numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Safe migrations if `products` table already exists
alter table public.products add column if not exists sku text;
alter table public.products add column if not exists original_price numeric default 0;
alter table public.products add column if not exists colors jsonb default '[]'::jsonb;
alter table public.products add column if not exists variants jsonb default '[]'::jsonb;
alter table public.products add column if not exists status text not null default 'active';
alter table public.products add column if not exists subcategory text default 'CJ Dropshipping';
alter table public.products add column if not exists cj_pid text;
alter table public.products add column if not exists retail_price_usd numeric;
alter table public.products add column if not exists updated_at timestamptz default now();

create index if not exists idx_products_sku on public.products (sku);
create index if not exists idx_products_status on public.products (status);
