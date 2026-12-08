-- Sidequest : partage par code court (ex. « K7QM-3XPA ») saisi dans l'app, à la place des liens
-- ?share=<jeton> (fiche → MJ) et ?system=<jeton> (système homebrew).
--
-- • share_invites.code    : code d'une invitation de fiche (7 jours, comme le jeton).
-- • game_systems.share_code : code permanent d'un système, régénérable (révoque l'ancien).
-- • redeem_share_code()   : une seule entrée pour les deux ; renvoie { kind, id }.
--
-- Alphabet sans caractères ambigus (pas de 0/O, 1/I/L) : 31 symboles, 8 caractères ≈ 8,5·10¹¹ codes.

create or replace function public.generate_share_code()
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code  text;
begin
  loop
    -- gen_random_uuid() : aléa cryptographique, sans dépendre de pgcrypto.
    v_bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(v_alphabet, 1 + get_byte(v_bytes, i) % length(v_alphabet), 1);
    end loop;
    -- Codes uniques entre les deux tables : un code désigne une seule chose.
    exit when not exists (select 1 from public.share_invites where code = v_code)
          and not exists (select 1 from public.game_systems where share_code = v_code);
  end loop;
  return v_code;
end $$;

-- Ordre : la fonction lit les deux colonnes, elles doivent exister avant le premier appel.
alter table public.share_invites add column if not exists code text;
alter table public.game_systems  add column if not exists share_code text;

update public.share_invites set code = public.generate_share_code() where code is null;
update public.game_systems  set share_code = public.generate_share_code() where share_code is null;

alter table public.share_invites alter column code set default public.generate_share_code();
alter table public.share_invites alter column code set not null;
alter table public.game_systems  alter column share_code set default public.generate_share_code();
alter table public.game_systems  alter column share_code set not null;

create unique index if not exists share_invites_code_key on public.share_invites(code);
create unique index if not exists game_systems_share_code_key on public.game_systems(share_code);

-- Nouveau code pour un système (le propriétaire seulement) ; renvoie le code.
create or replace function public.regenerate_system_share_code(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_code text := public.generate_share_code();
begin
  update public.game_systems
  set share_code = v_code, share_token = gen_random_uuid()
  where id = p_id and owner_id = auth.uid();
  if not found then
    raise exception 'Système introuvable.';
  end if;
  return v_code;
end $$;

revoke all on function public.regenerate_system_share_code(uuid) from public, anon;
grant execute on function public.regenerate_system_share_code(uuid) to authenticated;

-- Saisie d'un code : fiche partagée (accès MJ en lecture seule) ou système (copie dans le compte).
-- Tirets, espaces et minuscules acceptés. Réutilise accept_share / import_shared_system.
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

  raise exception 'Ce code est invalide, a expiré ou a été révoqué.';
end $$;

revoke all on function public.redeem_share_code(text) from public, anon;
grant execute on function public.redeem_share_code(text) to authenticated;
-- Valeur par défaut des colonnes : appelée lors des insertions des joueurs. security definer pour
-- vérifier l'unicité au-delà de ce que la RLS laisse voir.
revoke all on function public.generate_share_code() from public, anon;
grant execute on function public.generate_share_code() to authenticated;
