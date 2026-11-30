-- Выполнить целиком в Supabase → SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.road_reports (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 type text not null check (char_length(type) between 2 and 80),
 address text not null check (char_length(address) between 2 and 180),
 description text not null check (char_length(description) between 2 and 500),
 severity text not null default 'medium' check (severity in ('low','medium','high')),
 status text not null default 'open' check (status in ('open','review','fixed')),
 lat double precision not null check (lat between 55.0 and 56.0),
 lng double precision not null check (lng between 36.0 and 38.5),
 created_at timestamptz not null default now()
);
create table if not exists public.road_confirmations (
 id uuid primary key default gen_random_uuid(),
 report_id uuid not null references public.road_reports(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 unique(report_id,user_id)
);
alter table public.road_reports enable row level security;
alter table public.road_confirmations enable row level security;
drop policy if exists "Anyone can read reports" on public.road_reports;
create policy "Anyone can read reports" on public.road_reports for select using (true);
drop policy if exists "Signed-in users can add reports" on public.road_reports;
create policy "Signed-in users can add reports" on public.road_reports for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Authors or moderators can update reports" on public.road_reports;
create policy "Authors or moderators can update reports" on public.road_reports for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Anyone can read confirmations" on public.road_confirmations;
create policy "Anyone can read confirmations" on public.road_confirmations for select using (true);
drop policy if exists "Signed-in users can confirm once" on public.road_confirmations;
create policy "Signed-in users can confirm once" on public.road_confirmations for insert to authenticated with check (auth.uid() = user_id);
create or replace view public.road_reports_public as
select r.*, count(c.id)::integer as confirmations
from public.road_reports r left join public.road_confirmations c on c.report_id=r.id
group by r.id;
