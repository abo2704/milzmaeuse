-- ============================================================
--  Die Milzmäuse – Erweiterung 009: Packlisten
--  Bausteine (wiederverwendbar) → Reise (wer fährt, wann) → Einträge zum Abhaken
--  Ausführen in Supabase: SQL Editor → New query → alles einfügen → Run (einmalig)
-- ============================================================

create table public.pack_modules (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household() references public.households on delete cascade,
  emoji        text not null default '🧳',
  name         text not null,
  sort         int  not null default 0,
  created_at   timestamptz not null default now()
);

create table public.pack_items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household() references public.households on delete cascade,
  module_id    uuid not null references public.pack_modules on delete cascade,
  name         text not null,
  owner        text not null default 'e' check (owner in ('e','g','p','m')), -- e = jede Maus, g = einmal gemeinsam
  cat          text not null default 'Sonstiges',
  qty          int  not null default 1,
  per_night    boolean not null default false,  -- Menge = Nächte + 1 (max. 7)
  created_at   timestamptz not null default now()
);

create table public.trips (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household() references public.households on delete cascade,
  name         text not null,
  start_date   date,
  end_date     date,
  who          text not null default 'b' check (who in ('b','p','m')),  -- wer fährt
  modules      uuid[] not null default '{}',
  packed_at    timestamptz,     -- alles eingepackt (Käse-Bonus nur einmal)
  reviewed     boolean not null default false,
  created_by   text,
  created_at   timestamptz not null default now()
);

create table public.trip_items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household() references public.households on delete cascade,
  trip_id      uuid not null references public.trips on delete cascade,
  module_id    uuid,            -- aus welchem Baustein (null = nur diesmal)
  name         text not null,
  owner        text not null default 'g' check (owner in ('g','p','m')),
  cat          text not null default 'Sonstiges',
  qty          int  not null default 1,
  per_night    boolean not null default false,
  packed       boolean not null default false,
  packed_by    text,
  created_at   timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['pack_modules','pack_items','trips','trip_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Haushalt" on public.%I for all using (household_id = public.my_household()) with check (household_id = public.my_household())', t);
  end loop;
end $$;

alter publication supabase_realtime add table public.pack_modules, public.pack_items, public.trips, public.trip_items;
