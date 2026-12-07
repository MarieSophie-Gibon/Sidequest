-- Sidequest : PDF d'aide-mémoire joint à un système homebrew.
--
-- Fichiers dans le bucket privé « system-files », rangés par propriétaire : <user_id>/<uuid>.pdf.
-- Lecture : le propriétaire du dossier, ou quiconque possède un système qui référence ce fichier
-- (copie reçue par lien, juste avant que le client ne copie le PDF dans son propre dossier).
-- Écriture / suppression : uniquement dans son propre dossier.

alter table public.game_systems
  add column if not exists help_pdf_path text,
  add column if not exists help_pdf_name text check (help_pdf_name is null or char_length(help_pdf_name) <= 200);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('system-files', 'system-files', false, 20971520, array['application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "System files: read own or referenced" on storage.objects;
create policy "System files: read own or referenced" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'system-files'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.game_systems g
        where g.owner_id = auth.uid() and g.help_pdf_path = storage.objects.name
      )
    )
  );

drop policy if exists "System files: upload in own folder" on storage.objects;
create policy "System files: upload in own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'system-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "System files: update own" on storage.objects;
create policy "System files: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'system-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "System files: delete own" on storage.objects;
create policy "System files: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'system-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- La copie reçue par lien garde la référence au PDF de l'original ; le client le copie ensuite
-- dans le dossier de la personne (voir useGameSystems.acceptSystemShare).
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

  if v_source.owner_id = auth.uid() then
    return v_source.id;
  end if;

  select id into v_id from public.game_systems
  where owner_id = auth.uid() and copied_from = v_source.id
  limit 1;
  if found then
    return v_id;
  end if;

  insert into public.game_systems (owner_id, name, description, base, structure, copied_from, help_pdf_path, help_pdf_name)
  values (auth.uid(), v_source.name, v_source.description, v_source.base, v_source.structure, v_source.id,
          v_source.help_pdf_path, v_source.help_pdf_name)
  returning id into v_id;

  return v_id;
end $$;

revoke all on function public.import_shared_system(uuid) from public, anon;
grant execute on function public.import_shared_system(uuid) to authenticated;
