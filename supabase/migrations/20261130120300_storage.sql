-- Storage buckets for product and offer images.
-- Public-read (images are served by public URL); write only for admins.
-- Images are compressed client-side to WebP < 200 KB; the 1 MB limit is a
-- safety net.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('products', 'products', true, 1048576, array['image/webp', 'image/jpeg', 'image/png']),
  ('offers', 'offers', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "catalog images: admin insert"
  on storage.objects for insert to authenticated
  with check (bucket_id in ('products', 'offers') and (select private.is_admin()));

create policy "catalog images: admin update"
  on storage.objects for update to authenticated
  using (bucket_id in ('products', 'offers') and (select private.is_admin()))
  with check (bucket_id in ('products', 'offers') and (select private.is_admin()));

create policy "catalog images: admin delete"
  on storage.objects for delete to authenticated
  using (bucket_id in ('products', 'offers') and (select private.is_admin()));

-- Admins can list files (e.g. to clean up orphans). Public access to the
-- files themselves goes through the public URL and needs no policy.
create policy "catalog images: admin select"
  on storage.objects for select to authenticated
  using (bucket_id in ('products', 'offers') and (select private.is_admin()));
