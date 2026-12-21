-- Keep private client uploads and public portfolio media aligned with accepted file signatures.
update storage.buckets
set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif','image/avif']
where id = 'client-hair-photos';

update storage.buckets
set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif','image/gif','video/mp4','video/quicktime','video/webm']
where id = 'public-media';
