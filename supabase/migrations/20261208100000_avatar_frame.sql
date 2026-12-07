-- Cadrage du portrait d'un personnage : point visé (x, y en %) et zoom.
-- null = cadrage par défaut (image centrée, sans zoom).
alter table public.characters
  add column if not exists avatar_frame jsonb;

comment on column public.characters.avatar_frame is
  'Cadrage du portrait : {"x": 0-100, "y": 0-100, "zoom": 1-4} ; null = par défaut.';
