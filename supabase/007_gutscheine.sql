-- ============================================================
--  Die Milzmäuse – Erweiterung 007: Gutscheine (+ Anhänge)
--  Ausführen in Supabase: SQL Editor → New query → alles einfügen → Run (einmalig)
-- ============================================================

create table public.vouchers (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null default public.my_household() references public.households on delete cascade,
  title        text not null,                   -- z. B. „Thalia-Gutschein von Oma“
  shop         text not null default '',        -- wo gültig
  value        numeric,                         -- Wert in € (optional)
  valid_until  date,                            -- gültig bis (optional)
  place        text not null default '',        -- physischer Ablageort (optional)
  code         text not null default '',        -- Gutscheincode/PIN bei digitalen Gutscheinen (optional)
  owner        text not null default 'g' check (owner in ('g','p','m')),
  note         text not null default '',
  file_path    text,                            -- Anhang im Speicher-Bucket „gutscheine“
  file_name    text,
  used_at      date,                            -- eingelöst am (null = noch offen)
  created_by   text,
  created_at   timestamptz not null default now()
);

alter table public.vouchers enable row level security;
create policy "Haushalt" on public.vouchers for all
  using (household_id = public.my_household()) with check (household_id = public.my_household());

alter publication supabase_realtime add table public.vouchers;

-- Privater Speicher für Anhänge (PDF/Bilder, max. 10 MB je Datei).
-- Dateien liegen unter <household_id>/…, sehen können sie nur die Mäuse des eigenen Haushalts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gutscheine', 'gutscheine', false, 10485760, array['application/pdf', 'image/*'])
on conflict (id) do nothing;

create policy "Gutscheine lesen" on storage.objects for select to authenticated
  using (bucket_id = 'gutscheine' and (storage.foldername(name))[1] = public.my_household()::text);
create policy "Gutscheine hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'gutscheine' and (storage.foldername(name))[1] = public.my_household()::text);
create policy "Gutscheine löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'gutscheine' and (storage.foldername(name))[1] = public.my_household()::text);
