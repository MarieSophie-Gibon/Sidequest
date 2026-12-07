-- Sidequest : albums photos d'un personnage (onglet Notes).
--
-- Comme les notes, les albums sont privés : seul le propriétaire du personnage les voit
-- (ils ne sont pas partagés avec le MJ).
-- Fichiers dans le bucket privé « character-photos » : <user_id>/<character_id>/<uuid>.<ext>.

create table if not exists public.character_albums (
  id           uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  title        text not null default '' check (char_length(title) <= 80),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists character_albums_character_id_idx on public.character_albums(character_id);

create table if not exists public.character_photos (
  id           uuid primary key default gen_random_uuid(),
  album_id     uuid not null references public.character_albums(id) on delete cascade,
  character_id uuid not null references public.characters(id) on delete cascade,
  path         text not null unique,
  position     integer not null default 0,
  created_at   timestamptz not null default now()
);
create index if not exists character_photos_album_id_idx on public.character_photos(album_id);
create index if not exists character_photos_character_id_idx on public.character_photos(character_id);

alter table public.character_albums enable row level security;
alter table public.character_photos enable row level security;

drop policy if exists "Albums: owner only" on public.character_albums;
create policy "Albums: owner only" on public.character_albums
  for all to authenticated
  using (character_id in (select id from public.characters where user_id = auth.uid()))
  with check (character_id in (select id from public.characters where user_id = auth.uid()));

-- Une photo appartient à un album du même personnage, et son fichier est dans le dossier du personnage.
drop policy if exists "Photos: owner only" on public.character_photos;
create policy "Photos: owner only" on public.character_photos
  for all to authenticated
  using (character_id in (select id from public.characters where user_id = auth.uid()))
  with check (
    character_id in (select id from public.characters where user_id = auth.uid())
    and exists (select 1 from public.character_albums a where a.id = album_id and a.character_id = character_photos.character_id)
    and path like auth.uid()::text || '/' || character_id::text || '/%'
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('character-photos', 'character-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Character photos: read own" on storage.objects;
create policy "Character photos: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'character-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Character photos: upload for own character" on storage.objects;
create policy "Character photos: upload for own character" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'character-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.characters c
      where c.id::text = (storage.foldername(name))[2] and c.user_id = auth.uid()
    )
  );

drop policy if exists "Character photos: delete own" on storage.objects;
create policy "Character photos: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'character-photos' and (storage.foldername(name))[1] = auth.uid()::text);
