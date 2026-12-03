-- ============================================================================
-- Salon Ritaj POS — schéma Supabase
-- À exécuter dans Supabase > SQL Editor si vous souhaitez brancher
-- l'application sur votre base (voir la note dans README.md).
-- ⚠️ Les valeurs ci-dessous sont des données de démonstration : changez les
-- codes PIN après la première connexion.
-- ============================================================================

create table if not exists public.settings (
  id text primary key default 'app',
  admin_pin text not null default '1234',
  updated_at timestamptz not null default now()
);

create table if not exists public.workers (
  id text primary key,
  name text not null,
  pin text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id text primary key,
  name text not null,
  price numeric(10, 2) not null default 0,
  product_cost numeric(10, 2) not null default 0,
  loyalty_enabled boolean not null default true,
  required_visits integer not null default 4,
  reward_type text not null default 'percentage'
    check (reward_type in ('percentage', 'free')),
  reward_value numeric(10, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.clients (
  id text primary key,
  name text not null,
  phone text not null unique,
  loyalty_counts jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.sales (
  id text primary key,
  date timestamptz not null default now(),
  client_id text references public.clients (id) on delete set null,
  client_name text,
  client_phone text,
  operator_name text,
  items jsonb not null default '[]'::jsonb,
  total_paid numeric(10, 2) not null default 0,
  total_cost numeric(10, 2) not null default 0,
  gross_profit numeric(10, 2) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists sales_date_idx on public.sales (date desc);
create index if not exists clients_phone_idx on public.clients (phone);

-- Données de départ (facultatives)
insert into public.settings (id) values ('app') on conflict (id) do nothing;

insert into public.workers (id, name, pin, active) values
  ('w1', 'Salma', '0000', true),
  ('w2', 'Khadija', '1111', true)
on conflict (id) do nothing;

insert into public.services
  (id, name, price, product_cost, loyalty_enabled, required_visits, reward_type, reward_value)
values
  ('srv_1', 'Brushing', 80, 10, true, 4, 'percentage', 50),
  ('srv_2', 'Soin Kératine', 350, 60, true, 3, 'percentage', 30),
  ('srv_3', 'Coloration', 250, 45, true, 4, 'percentage', 50),
  ('srv_4', 'Manucure Classique', 70, 10, true, 5, 'free', 100),
  ('srv_5', 'Coupe & Brushing', 130, 15, true, 4, 'percentage', 50)
on conflict (id) do nothing;

-- ============================================================================
-- Sécurité (démo) : accès complet au rôle anonyme.
-- ⚠️ À remplacer par Supabase Auth + politiques RLS restrictives
--    avant toute mise en production.
-- ============================================================================
alter table public.settings enable row level security;
alter table public.workers enable row level security;
alter table public.services enable row level security;
alter table public.clients enable row level security;
alter table public.sales enable row level security;

drop policy if exists demo_all_settings on public.settings;
drop policy if exists demo_all_workers on public.workers;
drop policy if exists demo_all_services on public.services;
drop policy if exists demo_all_clients on public.clients;
drop policy if exists demo_all_sales on public.sales;

create policy demo_all_settings on public.settings for all to anon using (true) with check (true);
create policy demo_all_workers on public.workers for all to anon using (true) with check (true);
create policy demo_all_services on public.services for all to anon using (true) with check (true);
create policy demo_all_clients on public.clients for all to anon using (true) with check (true);
create policy demo_all_sales on public.sales for all to anon using (true) with check (true);
