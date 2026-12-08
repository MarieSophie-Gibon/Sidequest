-- Sidequest : suivre l'original d'un système reçu, et confier un système à quelqu'un d'autre.
--
-- 1. Versions : game_systems.revision augmente à chaque changement de contenu (nom, description, base,
--    structure, PDF, illustration). Une copie retient synced_revision, la version de l'original qu'elle a
--    reprise. Une copie est en retard quand original.revision > copie.synced_revision.
--    system_updates() liste les copies en retard ; pull_system_update() les met à jour.
-- 2. Transfert : le propriétaire crée un code de transfert (system_transfers, 7 jours, usage unique).
--    La personne qui le saisit devient propriétaire de l'original (mêmes copies rattachées, même code de
--    partage). L'ancien propriétaire reçoit une copie qui suit l'original, et ses fiches y sont rattachées.
--    Si la personne qui reprend le système en avait déjà une copie, les deux sont fusionnés : ses fiches
--    passent sur l'original et sa copie est supprimée (on peut ainsi se repasser un système sans doublon).

-- ── Versions ────────────────────────────────────────────────────────────────

alter table public.game_systems
  add column if not exists revision integer not null default 1,
  add column if not exists synced_revision integer;

-- Noms des PDF seulement : recopier un PDF dans son dossier (nouveau chemin) n'est pas une nouvelle version.
create or replace function public.help_pdf_names(p jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_agg(e->'name' order by i), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p, '[]'::jsonb)) with ordinality as t(e, i);
$$;

create or replace function public.bump_system_revision()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.name is distinct from old.name
     or new.description is distinct from old.description
     or new.base is distinct from old.base
     or new.structure is distinct from old.structure
     or public.help_pdf_names(new.help_pdfs) is distinct from public.help_pdf_names(old.help_pdfs)
     or new.illustration_url is distinct from old.illustration_url
     or new.illustration_frame is distinct from old.illustration_frame then
    new.revision := old.revision + 1;
  else
    new.revision := old.revision; -- le client ne fixe pas la version lui-même
  end if;
  return new;
end $$;

drop trigger if exists game_systems_bump_revision on public.game_systems;
create trigger game_systems_bump_revision
  before update on public.game_systems
  for each row execute function public.bump_system_revision();

-- Copies existantes : à jour si l'original n'a pas changé depuis leur création, sinon une mise à jour est
-- proposée (on ne sait pas ce qui a changé).
update public.game_systems c
set synced_revision = case when o.updated_at > c.created_at then 0 else o.revision end
from public.game_systems o
where c.copied_from = o.id and c.synced_revision is null;

-- ── Réception par code : la copie retient la version reprise ───────────────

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
                                   illustration_url, illustration_frame, synced_revision)
  values (auth.uid(), v_source.name, v_source.description, v_source.base, v_source.structure, v_source.id,
          v_source.help_pdfs, v_source.illustration_url, v_source.illustration_frame, v_source.revision)
  returning id into v_id;

  return v_id;
end $$;

revoke all on function public.import_shared_system(uuid) from public, anon;
grant execute on function public.import_shared_system(uuid) to authenticated;

-- ── Mises à jour depuis l'original ──────────────────────────────────────────

-- Copies de l'utilisateur dont l'original a changé (l'original reste illisible : RLS propriétaire seul).
create or replace function public.system_updates()
returns table (system_id uuid, original_revision integer)
language sql stable security definer set search_path = public as $$
  select c.id, o.revision
  from public.game_systems c
  join public.game_systems o on o.id = c.copied_from
  where c.owner_id = auth.uid() and o.revision > coalesce(c.synced_revision, 0);
$$;

revoke all on function public.system_updates() from public, anon;
grant execute on function public.system_updates() to authenticated;

-- Remplace le contenu de la copie par celui de l'original (code de partage et lien gardés).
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

  return v_copy.id;
end $$;

revoke all on function public.pull_system_update(uuid) from public, anon;
grant execute on function public.pull_system_update(uuid) to authenticated;

-- ── Transfert ───────────────────────────────────────────────────────────────

create table if not exists public.system_transfers (
  code       text primary key,
  system_id  uuid not null references public.game_systems(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index if not exists system_transfers_system_id_idx on public.system_transfers(system_id);

-- Les codes restent uniques entre partages de fiche, systèmes et transferts.
create or replace function public.generate_share_code()
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code  text;
begin
  loop
    v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(v_alphabet, 1 + get_byte(v_bytes, i) % length(v_alphabet), 1);
    end loop;
    exit when not exists (select 1 from public.share_invites where code = v_code)
          and not exists (select 1 from public.game_systems where share_code = v_code)
          and not exists (select 1 from public.system_transfers where code = v_code);
  end loop;
  return v_code;
end $$;

alter table public.system_transfers alter column code set default public.generate_share_code();

create or replace function public.owns_system(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.game_systems g where g.id = sid and g.owner_id = auth.uid());
$$;

alter table public.system_transfers enable row level security;
drop policy if exists "Owners manage transfers of their systems" on public.system_transfers;
create policy "Owners manage transfers of their systems" on public.system_transfers
  for all
  using (created_by = auth.uid() and public.owns_system(system_id))
  with check (created_by = auth.uid() and public.owns_system(system_id));

-- Saisie d'un code de transfert : la personne connectée devient propriétaire du système.
create or replace function public.accept_system_transfer(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_transfer public.system_transfers%rowtype;
  v_system   public.game_systems%rowtype;
  v_copy     uuid;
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
    raise exception 'Ce code de transfert n’est plus valable.';
  end if;

  if v_system.owner_id = auth.uid() then
    delete from public.system_transfers where code = p_code;
    return v_system.id; -- son propre système : rien à transférer
  end if;

  -- Copie pour l'ancien propriétaire, qui suit l'original ; ses fiches y sont rattachées.
  insert into public.game_systems (owner_id, name, description, base, structure, copied_from, help_pdfs,
                                   illustration_url, illustration_frame, synced_revision)
  values (v_system.owner_id, v_system.name, v_system.description, v_system.base, v_system.structure, v_system.id,
          v_system.help_pdfs, v_system.illustration_url, v_system.illustration_frame, v_system.revision)
  returning id into v_copy;

  update public.characters
  set game_system_id = v_copy
  where game_system_id = v_system.id and user_id = v_system.owner_id;

  update public.game_systems set owner_id = auth.uid() where id = v_system.id;
  delete from public.system_transfers where system_id = v_system.id;

  -- La personne avait déjà une copie de ce système (reçue comme joueur, ou laissée par un transfert
  -- précédent) : fusion. Ses fiches passent sur l'original, ses copies sont supprimées (leurs PDF sont
  -- nettoyés par le client), pour ne pas garder deux fois le même système.
  update public.characters
  set game_system_id = v_system.id
  where user_id = auth.uid()
    and game_system_id in (select id from public.game_systems where owner_id = auth.uid() and copied_from = v_system.id);
  delete from public.game_systems where owner_id = auth.uid() and copied_from = v_system.id;

  return v_system.id;
end $$;

revoke all on function public.accept_system_transfer(text) from public, anon;
grant execute on function public.accept_system_transfer(text) to authenticated;

-- ── Saisie d'un code : fiche, système ou transfert ──────────────────────────

create or replace function public.redeem_share_code(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_code  text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_token uuid;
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

  if exists (select 1 from public.system_transfers where code = v_code) then
    return json_build_object('kind', 'transfer', 'id', public.accept_system_transfer(v_code));
  end if;

  raise exception 'Ce code est invalide, a expiré ou a été révoqué.';
end $$;

revoke all on function public.redeem_share_code(text) from public, anon;
grant execute on function public.redeem_share_code(text) to authenticated;
