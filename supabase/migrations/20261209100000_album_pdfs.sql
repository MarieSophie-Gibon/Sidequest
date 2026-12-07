-- Sidequest : PDF dans les albums de l'onglet Notes (cartes, handouts, règles…).
-- Le bucket character-photos accepte aussi les PDF (20 Mo au plus) ; chaque fichier garde son nom d'origine.

alter table public.character_photos
  add column if not exists name text check (name is null or char_length(name) <= 200);

update storage.buckets
  set file_size_limit = 20971520,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
  where id = 'character-photos';
