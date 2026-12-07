-- Sidequest : partage d'un système homebrew par lien (?system=<share_token>).
--
-- Ouvrir le lien donne à la personne connectée SA PROPRE COPIE du système (modifiable, partageable
-- à son tour avec son propre lien). Le système d'origine reste privé : seul son propriétaire le lit.
-- Les modifications faites ensuite sur l'original ne sont pas reportées sur les copies.
-- Révoquer un lien = régénérer share_token (le propriétaire peut le modifier, RLS existante).

alter table public.game_systems
  add column if not exists copied_from uuid references public.game_systems(id) on delete set null;
create index if not exists game_systems_copied_from_idx on public.game_systems(copied_from);

create or replace function public.import_shared_system(p_token uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_source public.game_systems%rowtype;
  v_id     uuid;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.';
  end if;

  select * into v_source from public.game_systems where share_token = p_token;
  if not found then
    raise exception 'Ce lien de système est invalide ou a été révoqué.';
  end if;

  -- Son propre système : rien à copier.
  if v_source.owner_id = auth.uid() then
    return v_source.id;
  end if;

  -- Déjà reçu : on renvoie la copie existante plutôt que d'en créer une deuxième.
  select id into v_id from public.game_systems
  where owner_id = auth.uid() and copied_from = v_source.id
  limit 1;
  if found then
    return v_id;
  end if;

  insert into public.game_systems (owner_id, name, description, base, structure, copied_from)
  values (auth.uid(), v_source.name, v_source.description, v_source.base, v_source.structure, v_source.id)
  returning id into v_id;

  return v_id;
end $$;

revoke all on function public.import_shared_system(uuid) from public, anon;
grant execute on function public.import_shared_system(uuid) to authenticated;
