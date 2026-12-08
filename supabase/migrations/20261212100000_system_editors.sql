-- Sidequest : nouveau partage des systèmes homebrew (créateur, co-MJ, joueurs).
--
-- • Joueurs : le code de partage donne une copie EN LECTURE SEULE (copied_from). Seule la mise à jour depuis
--   l'original (pull_system_update) change son contenu. Pour en faire une version à soi : export / import.
-- • Co-MJ : le créateur donne un code d'édition (system_transfers.kind = 'editor', 7 jours, usage unique).
--   La personne qui le saisit modifie l'ORIGINAL (table game_system_editors) : ses changements arrivent donc
--   aussi chez les joueurs. Seul le créateur supprime le système, régénère le code, gère les co-MJ et transfère.
-- • Transfert (kind = 'transfer') : l'ancien propriétaire devient co-MJ (au lieu de recevoir une copie).
--
-- Les modifications réservées (propriétaire, rattachement, code) passent par les fonctions ci-dessous, qui
-- lèvent le garde-fou via le réglage de transaction sidequest.system_admin.

-- ── Co-MJ ───────────────────────────────────────────────────────────────────

create table if not exists public.game_system_editors (
  system_id  uuid not null references public.game_systems(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  user_name  text,
  created_at timestamptz not null default now(),
  primary key (system_id, user_id)
);
create index if not exists game_system_editors_user_id_idx on public.game_system_editors(user_id);

-- security definer : évite la récursion entre les règles de game_systems et de game_system_editors.
create or replace function public.is_system_editor(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.game_system_editors e where e.system_id = sid and e.user_id = auth.uid());
$$;

create or replace function public.can_edit_system(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.game_systems g where g.id = sid and g.owner_id = auth.uid())
      or exists (select 1 from public.game_system_editors e where e.system_id = sid and e.user_id = auth.uid());
$$;

revoke all on function public.is_system_editor(uuid) from public, anon;
revoke all on function public.can_edit_system(uuid) from public, anon;
grant execute on function public.is_system_editor(uuid) to authenticated;
grant execute on function public.can_edit_system(uuid) to authenticated;

alter table public.game_system_editors enable row level security;
-- Le créateur voit et retire ses co-MJ ; un co-MJ se voit et peut quitter. Ajout : accept_system_transfer.
drop policy if exists "Editors and owners read editors" on public.game_system_editors;
create policy "Editors and owners read editors" on public.game_system_editors
  for select using (user_id = auth.uid() or public.owns_system(system_id));
drop policy if exists "Owners remove editors, editors leave" on public.game_system_editors;
create policy "Owners remove editors, editors leave" on public.game_system_editors
  for delete using (user_id = auth.uid() or public.owns_system(system_id));

-- ── Accès aux systèmes ──────────────────────────────────────────────────────

drop policy if exists "Owners manage their game systems" on public.game_systems;
drop policy if exists "Owners and editors read game systems" on public.game_systems;
drop policy if exists "Owners create game systems" on public.game_systems;
drop policy if exists "Owners and editors update game systems" on public.game_systems;
drop policy if exists "Owners delete game systems" on public.game_systems;

create policy "Owners and editors read game systems" on public.game_systems
  for select using (owner_id = auth.uid() or public.is_system_editor(id));
create policy "Owners create game systems" on public.game_systems
  for insert with check (owner_id = auth.uid() and copied_from is null);
create policy "Owners and editors update game systems" on public.game_systems
  for update using (owner_id = auth.uid() or public.is_system_editor(id))
  with check (owner_id = auth.uid() or public.is_system_editor(id));
create policy "Owners delete game systems" on public.game_systems
  for delete using (owner_id = auth.uid());

-- Garde-fou des modifications directes (client) ; les fonctions ci-dessous le lèvent.
create or replace function public.guard_game_system_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_setting('sidequest.system_admin', true) = 'on' then
    return new;
  end if;
  if new.owner_id is distinct from old.owner_id
     or new.copied_from is distinct from old.copied_from
     or new.synced_revision is distinct from old.synced_revision then
    raise exception 'Modification non autorisée.';
  end if;
  if old.owner_id is distinct from auth.uid()
     and (new.share_token is distinct from old.share_token or new.share_code is distinct from old.share_code) then
    raise exception 'Seul le créateur du système peut changer son code de partage.';
  end if;
  -- Copie reçue : lecture seule. Le client peut seulement recopier les PDF dans son dossier (mêmes noms).
  if old.copied_from is not null and (
       new.name is distinct from old.name
       or new.description is distinct from old.description
       or new.base is distinct from old.base
       or new.structure is distinct from old.structure
       or public.help_pdf_names(new.help_pdfs) is distinct from public.help_pdf_names(old.help_pdfs)
       or new.illustration_url is distinct from old.illustration_url
       or new.illustration_frame is distinct from old.illustration_frame) then
    raise exception 'Ce système est en lecture seule : il se met à jour depuis l’original.';
  end if;
  return new;
end $$;

drop trigger if exists game_systems_guard_update on public.game_systems;
create trigger game_systems_guard_update
  before update on public.game_systems
  for each row execute function public.guard_game_system_update();

-- PDF d'aide-mémoire : lisibles aussi par les co-MJ du système qui les référence.
drop policy if exists "System files: read own or referenced" on storage.objects;
create policy "System files: read own or referenced" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'system-files'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.game_systems g
        where (g.owner_id = auth.uid() or public.is_system_editor(g.id))
          and g.help_pdfs @> jsonb_build_array(jsonb_build_object('path', storage.objects.name))
      )
    )
  );

-- ── Code de partage : copie en lecture seule de l'original ──────────────────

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
  -- Code d'une copie (anciens partages) : on remonte à l'original.
  while v_source.copied_from is not null loop
    select * into v_source from public.game_systems where id = v_source.copied_from;
    exit when not found;
  end loop;

  -- Créateur ou co-MJ : il a déjà l'original.
  if v_source.owner_id = auth.uid()
     or exists (select 1 from public.game_system_editors where system_id = v_source.id and user_id = auth.uid()) then
    return v_source.id;
  end if;

  select id into v_id from public.game_systems
  where owner_id = auth.uid() and copied_from = v_source.id
  limit 1;
  if found then
    return v_id;
  end if;

  insert into public.game_systems (owner_id, name, description, base, structure, copied_from, help_pdfs,
                                   illustration_url, illustration_frame, synced_revision)
  values (auth.uid(), v_source.name, v_source.description, v_source.base, v_source.structure, v_source.id,
          v_source.help_pdfs, v_source.illustration_url, v_source.illustration_frame, v_source.revision)
  returning id into v_id;

  return v_id;
end $$;

revoke all on function public.import_shared_system(uuid) from public, anon;
grant execute on function public.import_shared_system(uuid) to authenticated;

-- Mise à jour d'une copie : seule voie de modification de son contenu.
create or replace function public.pull_system_update(p_system_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_copy   public.game_systems%rowtype;
  v_source public.game_systems%rowtype;
begin
  select * into v_copy from public.game_systems where id = p_system_id and owner_id = auth.uid();
  if not found then
    raise exception 'Système introuvable.';
  end if;
  select * into v_source from public.game_systems where id = v_copy.copied_from;
  if not found then
    raise exception 'Le système d’origine n’existe plus.';
  end if;

  perform set_config('sidequest.system_admin', 'on', true);
  update public.game_systems
  set name = v_source.name,
      description = v_source.description,
      base = v_source.base,
      structure = v_source.structure,
      help_pdfs = v_source.help_pdfs,
      illustration_url = v_source.illustration_url,
      illustration_frame = v_source.illustration_frame,
      synced_revision = v_source.revision
  where id = v_copy.id;
  perform set_config('sidequest.system_admin', 'off', true);

  return v_copy.id;
end $$;

revoke all on function public.pull_system_update(uuid) from public, anon;
grant execute on function public.pull_system_update(uuid) to authenticated;

-- ── Codes d'édition et de transfert ─────────────────────────────────────────

alter table public.system_transfers
  add column if not exists kind text not null default 'transfer';
alter table public.system_transfers drop constraint if exists system_transfers_kind_check;
alter table public.system_transfers
  add constraint system_transfers_kind_check check (kind in ('transfer', 'editor'));

-- Saisie d'un code d'édition ou de transfert. Si la personne avait une copie de ce système, elle est fusionnée :
-- ses fiches passent sur l'original et sa copie est supprimée (PDF nettoyés par le client).
create or replace function public.accept_system_transfer(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_transfer public.system_transfers%rowtype;
  v_system   public.game_systems%rowtype;
  v_old_owner_name text;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.';
  end if;

  select * into v_transfer from public.system_transfers where code = p_code and expires_at > now();
  if not found then
    raise exception 'Ce code est invalide, a expiré ou a été révoqué.';
  end if;
  select * into v_system from public.game_systems where id = v_transfer.system_id for update;

  -- Le code n'est valable que tant que son auteur possède encore le système.
  if v_system.owner_id <> v_transfer.created_by then
    delete from public.system_transfers where system_id = v_system.id;
    raise exception 'Ce code n’est plus valable.';
  end if;

  if v_system.owner_id = auth.uid() then
    delete from public.system_transfers where code = p_code;
    return v_system.id; -- son propre système : rien à faire
  end if;

  perform set_config('sidequest.system_admin', 'on', true);

  if v_transfer.kind = 'editor' then
    insert into public.game_system_editors (system_id, user_id, user_name)
    values (v_system.id, auth.uid(), coalesce(auth.jwt()->'user_metadata'->>'username', auth.jwt()->>'email'))
    on conflict (system_id, user_id) do nothing;
    delete from public.system_transfers where code = p_code;
  else
    -- Transfert : l'ancien propriétaire devient co-MJ (ses fiches restent sur l'original).
    select coalesce(raw_user_meta_data->>'username', email) into v_old_owner_name from auth.users where id = v_system.owner_id;
    update public.game_systems set owner_id = auth.uid() where id = v_system.id;
    delete from public.game_system_editors where system_id = v_system.id and user_id = auth.uid();
    insert into public.game_system_editors (system_id, user_id, user_name)
    values (v_system.id, v_system.owner_id, v_old_owner_name)
    on conflict (system_id, user_id) do nothing;
    delete from public.system_transfers where system_id = v_system.id;
  end if;

  update public.characters
  set game_system_id = v_system.id
  where user_id = auth.uid()
    and game_system_id in (select id from public.game_systems where owner_id = auth.uid() and copied_from = v_system.id);
  delete from public.game_systems where owner_id = auth.uid() and copied_from = v_system.id;

  perform set_config('sidequest.system_admin', 'off', true);
  return v_system.id;
end $$;

revoke all on function public.accept_system_transfer(text) from public, anon;
grant execute on function public.accept_system_transfer(text) to authenticated;

-- ── Saisie d'un code : fiche, système, co-MJ ou transfert ───────────────────

create or replace function public.redeem_share_code(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code  text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_token uuid;
  v_kind  text;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.';
  end if;

  select token into v_token from public.share_invites where code = v_code and expires_at > now();
  if found then
    return json_build_object('kind', 'character', 'id', public.accept_share(v_token));
  end if;

  select share_token into v_token from public.game_systems where share_code = v_code;
  if found then
    return json_build_object('kind', 'system', 'id', public.import_shared_system(v_token));
  end if;

  select kind into v_kind from public.system_transfers where code = v_code;
  if found then
    return json_build_object('kind', v_kind, 'id', public.accept_system_transfer(v_code));
  end if;

  raise exception 'Ce code est invalide, a expiré ou a été révoqué.';
end $$;

revoke all on function public.redeem_share_code(text) from public, anon;
grant execute on function public.redeem_share_code(text) to authenticated;
