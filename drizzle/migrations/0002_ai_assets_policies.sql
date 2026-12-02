create policy "Owners read own AI assets" on storage.objects for select to authenticated
  using (bucket_id = 'ai-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);