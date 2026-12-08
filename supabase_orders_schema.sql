-- Supabase `orders` table schema for Automated CJ Dropshipping Fulfillment & Fast2SMS Notifications
-- Run this in your Supabase Dashboard -> SQL Editor

create table if not exists public.orders (
  id text primary key,
  order_number text unique not null,
  user_id text,
  customer_name text,
  customer_phone text,
  customer_email text,
  total_amount numeric not null default 0,
  currency text default 'INR',
  payment_method text,
  payment_status text default 'pending',
  order_status text default 'Confirmed',
  razorpay_order_id text,
  razorpay_payment_id text,
  cj_order_id text,
  cj_order_status text,
  tracking_id text,
  tracking_url text,
  courier_partner text,
  shipping_address jsonb default '{}'::jsonb,
  items jsonb default '[]'::jsonb,
  sms_confirmed_sent boolean default false,
  sms_shipped_sent boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Safe migrations if your `orders` table already exists
alter table public.orders add column if not exists user_id text;
alter table public.orders add column if not exists order_number text;
alter table public.orders add column if not exists customer_name text;
alter table public.orders add column if not exists customer_phone text;
alter table public.orders add column if not exists customer_email text;
alter table public.orders add column if not exists payment_method text;
alter table public.orders add column if not exists payment_status text default 'pending';
alter table public.orders add column if not exists order_status text default 'Confirmed';
alter table public.orders add column if not exists razorpay_order_id text;
alter table public.orders add column if not exists razorpay_payment_id text;
alter table public.orders add column if not exists cj_order_id text;
alter table public.orders add column if not exists cj_order_status text;
alter table public.orders add column if not exists tracking_id text;
alter table public.orders add column if not exists tracking_url text;
alter table public.orders add column if not exists courier_partner text;
alter table public.orders add column if not exists shipping_address jsonb default '{}'::jsonb;
alter table public.orders add column if not exists items jsonb default '[]'::jsonb;
alter table public.orders add column if not exists sms_confirmed_sent boolean default false;
alter table public.orders add column if not exists sms_shipped_sent boolean default false;
alter table public.orders add column if not exists updated_at timestamptz default now();

create index if not exists idx_orders_user_id on public.orders (user_id);
create index if not exists idx_orders_order_number on public.orders (order_number);
create index if not exists idx_orders_cj_order_id on public.orders (cj_order_id);
create index if not exists idx_orders_razorpay_order_id on public.orders (razorpay_order_id);
create index if not exists idx_orders_tracking_id on public.orders (tracking_id);

-- Strict Row-Level Security (RLS) so authenticated users can only read/write their own orders
-- Note: Server-side routes (/api/orders/my) use SUPABASE_SERVICE_ROLE_KEY after verifying Firebase ID tokens and filtering .eq('user_id', uid)
alter table public.orders enable row level security;
alter table public.orders force row level security;

drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own"
  on public.orders for select
  using (user_id is not null and auth.uid() is not null and auth.uid()::text = user_id);

drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own"
  on public.orders for insert
  with check (user_id is not null and auth.uid() is not null and auth.uid()::text = user_id);

drop policy if exists "orders_update_own" on public.orders;
create policy "orders_update_own"
  on public.orders for update
  using (user_id is not null and auth.uid() is not null and auth.uid()::text = user_id)
  with check (user_id is not null and auth.uid() is not null and auth.uid()::text = user_id);

drop policy if exists "orders_delete_none" on public.orders;
create policy "orders_delete_none"
  on public.orders for delete
  using (false);

-- Admin Panel Store & Integration Settings table (Razorpay, Fast2SMS, CJ Dropshipping)
create table if not exists public.admin_settings (
  id text primary key,
  store_name text default 'Luz Bazaar',
  support_phone text default '',
  razorpay_mode text default 'test',
  razorpay_key_id text default '',
  razorpay_key_secret text default '',
  razorpay_webhook_secret text default '',
  fast2sms_api_key text default '',
  fast2sms_auto_confirmed boolean default true,
  fast2sms_auto_shipped boolean default true,
  cj_api_key text default '',
  updated_at timestamptz default now()
);

