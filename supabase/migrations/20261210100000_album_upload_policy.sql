-- Sidequest : l'envoi de photos dans l'album était refusé (« new row violates row-level security policy »).
--
-- La règle d'envoi lisait public.characters directement depuis storage.objects ; cette lecture est soumise
-- aux règles RLS de characters et échouait. On passe par public.owns_character (security definer),
-- déjà utilisée pour le partage. Le 2e dossier n'est converti en uuid que s'il en a la forme.

drop policy if exists "Character photos: upload for own character" on storage.objects;
create policy "Character photos: upload for own character" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'character-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
    and case
      when (storage.foldername(name))[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then public.owns_character(((storage.foldername(name))[2])::uuid)
      else false
    end
  );

-- L'album n'accepte plus que des images (les PDF déjà envoyés restent lisibles).
update storage.buckets
  set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  where id = 'character-photos';
