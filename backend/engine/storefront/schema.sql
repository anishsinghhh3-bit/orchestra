create table if not exists public.shop_orders (
 id uuid primary key,
 created_at timestamptz not null default now(),
 items jsonb not null,
 total_cents integer not null check(total_cents > 0),
 delivery jsonb not null,
 status text not null default 'placed'
);
alter table public.shop_orders enable row level security;
revoke all on public.shop_orders from public, anon, authenticated;
grant select,insert on public.shop_orders to service_role;
