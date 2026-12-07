-- Sidequest : champs de capacité définis par le MJ d'un système homebrew (Puissance, Bonus, Malus si relance…).
-- Valeurs de la capacité, par id de champ : nombre, texte, ou { "current", "max" } pour une valeur suivie.
alter table public.features
  add column if not exists custom jsonb;
