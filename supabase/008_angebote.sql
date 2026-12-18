-- ============================================================
--  Die Milzmäuse – Erweiterung 008: Angebote auf der Einkaufsliste
--  Ausführen in Supabase: SQL Editor → New query → alles einfügen → Run (einmalig)
-- ============================================================

alter table public.shopping_items
  add column if not exists offer       boolean not null default false, -- 🏷️ Angebot aus dem Prospekt
  add column if not exists shop        text,                           -- Laden, z. B. Aldi (null = egal wo)
  add column if not exists offer_price numeric,                        -- Angebotspreis in €
  add column if not exists offer_from  date,                           -- gültig ab (optional)
  add column if not exists offer_until date;                           -- gültig bis
