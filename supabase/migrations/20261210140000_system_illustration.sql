-- Sidequest : illustration d'un système homebrew (comme le portrait d'une fiche).
--
-- illustration_url   : image en data URL (réduite côté client, 1200 px de côté au plus).
-- illustration_frame : cadrage {"x": 0-100, "y": 0-100, "zoom": 1-4} ; null = par défaut.
-- La copie reçue par code reprend l'illustration et son cadrage.

alter table public.game_systems
  add column if not exists illustration_url text,
  add column if not exists illustration_frame jsonb;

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
    raise exception 'Ce code de système est invalide ou a été révoqué.';
  end if;

  if v_source.owner_id = auth.uid() then
    return v_source.id;
  end if;

  select id into v_id from public.game_systems
  where owner_id = auth.uid() and copied_from = v_source.id
  limit 1;
  if found then
    return v_id;
  end if;

  insert into public.game_systems (owner_id, name, description, base, structure, copied_from, help_pdfs,
                                   illustration_url, illustration_frame)
  values (auth.uid(), v_source.name, v_source.description, v_source.base, v_source.structure, v_source.id,
          v_source.help_pdfs, v_source.illustration_url, v_source.illustration_frame)
  returning id into v_id;

  return v_id;
end $$;

revoke all on function public.import_shared_system(uuid) from public, anon;
grant execute on function public.import_shared_system(uuid) to authenticated;
