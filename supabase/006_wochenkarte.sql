-- ============================================================
--  Die Milzmäuse – Erweiterung 006: Wochenkarte für die Rezeptbox
--  Rezepte werden nur markiert (nicht verschoben): Woche, optional Wochentag, wer kocht.
--  Ausführen in Supabase: SQL Editor → New query → alles einfügen → Run (einmalig)
-- ============================================================

alter table public.recipes
  add column if not exists plan_week date,                         -- Montag der Woche; leer = nicht eingeplant
  add column if not exists plan_day  int  check (plan_day between 0 and 6),      -- 0 = Mo … 6 = So; leer = irgendwann
  add column if not exists plan_cook text check (plan_cook in ('p','m','b')),    -- Püßmaus, Müßmaus, beide zusammen
  add column if not exists plan_done boolean not null default false;             -- in dieser Woche schon gekocht
