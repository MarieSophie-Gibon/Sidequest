-- Homebrew : une capacité peut être reliée à une caractéristique du système (id de la caractéristique).
alter table public.features add column if not exists stat_id text;
