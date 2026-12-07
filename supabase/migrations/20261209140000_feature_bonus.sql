-- Homebrew : bonus éventuel d'une capacité (texte libre, ex. « +2 » ou « +1d8 »).
alter table public.features add column if not exists bonus text;
