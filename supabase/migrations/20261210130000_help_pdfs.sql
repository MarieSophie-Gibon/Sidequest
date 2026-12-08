-- Sidequest : plusieurs PDF d'aide-mémoire par système homebrew.
--
-- help_pdf_path / help_pdf_name (un seul PDF) deviennent help_pdfs : liste ordonnée de
-- { "path": "<user_id>/<uuid>.pdf", "name": "Règles.pdf" }. Le PDF existant est repris en tête de liste.

alter table public.game_systems
  add column if not exists help_pdfs jsonb not null default '[]'::jsonb;

alter table public.game_systems drop constraint if exists game_systems_help_pdfs_check;
alter table public.game_systems
  add constraint game_systems_help_pdfs_check
  check (jsonb_typeof(help_pdfs) = 'array' and jsonb_array_length(help_pdfs) <= 20);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'game_systems' and column_name = 'help_pdf_path'
  ) then
    update public.game_systems
    set help_pdfs = jsonb_build_array(jsonb_build_object('path', help_pdf_path, 'name', coalesce(help_pdf_name, 'aide-memoire.pdf')))
    where help_pdf_path is not null and help_pdfs = '[]'::jsonb;
  end if;
end $$;

-- Lecture d'un fichier : son dossier, ou un fichier référencé par un de ses systèmes.
drop policy if exists "System files: read own or referenced" on storage.objects;
create policy "System files: read own or referenced" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'system-files'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.game_systems g
        where g.owner_id = auth.uid()
          and g.help_pdfs @> jsonb_build_array(jsonb_build_object('path', storage.objects.name))
      )
    )
  );

-- La copie reçue garde les références aux PDF de l'original ; le client les copie ensuite dans le
-- dossier de la personne (voir useGameSystems.receiveSystem).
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

  insert into public.game_systems (owner_id, name, description, base, structure, copied_from, help_pdfs)
  values (auth.uid(), v_source.name, v_source.description, v_source.base, v_source.structure, v_source.id,
          v_source.help_pdfs)
  returning id into v_id;

  return v_id;
end $$;

revoke all on function public.import_shared_system(uuid) from public, anon;
grant execute on function public.import_shared_system(uuid) to authenticated;

alter table public.game_systems
  drop column if exists help_pdf_path,
  drop column if exists help_pdf_name;
