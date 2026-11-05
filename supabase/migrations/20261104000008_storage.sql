-- =============================================================================
-- Storage buckets & policies
--
-- Uploads go through server actions that check size and magic bytes before
-- writing with the service role. Bucket limits and the policies below are a
-- second layer for any direct client access.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('artworks', 'artworks', true, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('cms', 'cms', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('reviews', 'reviews', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('advisory', 'advisory', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Staff manage every bucket
create policy "storage: staff manage all" on storage.objects
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- Public buckets are readable by anyone
create policy "storage: public buckets readable" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('artworks', 'cms', 'reviews', 'avatars'));

-- Users write under their own user id folder
create policy "storage: users manage own files" on storage.objects
  for all to authenticated
  using (
    bucket_id in ('reviews', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('reviews', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Advisors can view advisory reference images
create policy "storage: advisors read advisory files" on storage.objects
  for select to authenticated
  using (bucket_id = 'advisory' and public.has_role('advisor'));
