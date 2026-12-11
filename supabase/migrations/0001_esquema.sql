-- Tus Peluditos OS: esquema inicial. Todas las tablas con RLS (user_id = auth.uid()).
create extension if not exists pgcrypto;

create table public.settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  store_name text not null default 'Tus Peluditos',
  logo text,
  colors jsonb not null default '{}'::jsonb,
  monthly_goal numeric,
  min_margin numeric not null default 30,
  launch_date date,
  channels jsonb not null default '[]'::jsonb,
  regions jsonb not null default '[]'::jsonb,
  modules jsonb not null default '[]'::jsonb,
  cards jsonb not null default '[]'::jsonb,
  hidden_alerts jsonb not null default '[]'::jsonb,
  ref_method uuid,
  updated_at timestamptz not null default now()
);

create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  pct numeric not null default 0,
  fixed numeric not null default 0,
  kind text not null default 'gateway' check (kind in ('always','gateway')),
  active boolean not null default true,
  sort int not null default 0
);

create table public.warranties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  days int not null default 0,
  sort int not null default 0
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  note text not null default '',
  archived boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.variants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null,
  price numeric not null default 0,
  cost numeric not null default 0,
  tax numeric not null default 0,
  ali_shipping numeric not null default 0,
  packaging numeric not null default 0,
  ali_link text not null default '',
  photo_url text not null default '',
  sort int not null default 0
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  email text not null default '',
  phone text not null default '',
  region text not null default '',
  marketing boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code text not null,
  pct numeric not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  number int not null,
  date date not null default current_date,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.variants(id) on delete set null,
  product_name text not null default '',
  variant_name text not null default '',
  qty int not null default 1 check (qty > 0),
  unit_price numeric not null default 0,
  unit_cost numeric not null default 0,
  coupon_id uuid references public.coupons(id) on delete set null,
  coupon_code text not null default '',
  total numeric not null default 0,
  method_id uuid references public.commissions(id) on delete set null,
  method_name text not null default '',
  commission numeric not null default 0,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null default '',
  region text not null default '',
  channel text not null default '',
  note text not null default '',
  status text not null default 'pagado'
    check (status in ('pagado','comprado','en_camino','entregado','garantia','reembolso','cancelado')),
  ali_order text not null default '',
  ali_cost numeric,
  tracking text not null default '',
  tracking_url text not null default '',
  delivered_on date,
  refund numeric,
  created_at timestamptz not null default now()
);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  note text not null default '',
  at timestamptz not null default now()
);

create table public.fixed_costs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  amount numeric not null default 0,
  frequency text not null default 'monthly' check (frequency in ('monthly','yearly')),
  active boolean not null default true
);

create table public.ad_spend (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null default current_date,
  platform text not null default '',
  campaign text not null default '',
  amount numeric not null default 0,
  note text not null default ''
);

create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['settings','commissions','warranties','products','variants','customers','coupons',
                           'orders','order_events','fixed_costs','ad_spend','scenarios']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('create policy "solo_duenio" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
    if t <> 'settings' then
      execute format('create index on public.%I (user_id)', t);
    end if;
  end loop;
end $$;

create index on public.variants (product_id);
create index on public.orders (user_id, date);
create index on public.order_events (order_id);
