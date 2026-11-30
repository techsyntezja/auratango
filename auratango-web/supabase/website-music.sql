-- Existing site-media bucket remains public-read / administrator-upload only.
-- Reuse its 10 MB limit; immutable UUID names avoid overwriting published tracks.
update storage.buckets
set allowed_mime_types=array['image/jpeg','image/png','image/webp','image/gif','audio/mpeg']
where id='site-media';
