# Website music

Backstage → Website music lets administrators upload an MP3 (maximum 10 MB), edit its title, preview it, adjust volume, enable or disable music, and choose autoplay. Apply music to draft, then Save draft or Publish changes. Restore La Cumparsita returns the supplied recording in the draft.

Music settings live in the existing site content draft/published JSON. Uploads use immutable UUID filenames in the existing site-media bucket, with its administrator-only INSERT policy and public playback. website-music.sql adds audio/mpeg to that bucket without changing access policies or the 10 MB limit. Applied to the hosted project.

Playback follows published settings, respects browser autoplay restrictions, pauses for videos and background tabs, and exposes Sound on/off on the welcome splash and public site. Muting stays in effect while navigating the site.

Checks: node scripts/music-settings-test.mjs; node scripts/crm-api-test.mjs; node scripts/check.mjs. Local browser verification covered the editor, publish disabled, public playback remaining paused, and restore default.
