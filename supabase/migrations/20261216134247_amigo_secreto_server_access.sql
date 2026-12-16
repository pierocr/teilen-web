-- PostgREST uses the public API key plus a 256-bit, server-only capability.
-- Only the SHA-256 fingerprint is public. No service-role key in the web app.
-- A missing, empty or wrong header matches no rows.
create policy amigo_secreto_read on public.amigo_secreto
  for select to anon
  using (
    (select encode(sha256(convert_to(
      nullif(current_setting('request.headers', true), '')::json ->> 'x-amigo-secreto',
      'UTF8'
    )), 'hex')) = '98e5c011046310a6ba4a2745638d57b67980e3b44a9beb98845ea52482cf6f60'
  );

-- UPDATE also requires visibility through the SELECT policy.
create policy amigo_secreto_write on public.amigo_secreto
  for update to anon
  using (
    (select encode(sha256(convert_to(
      nullif(current_setting('request.headers', true), '')::json ->> 'x-amigo-secreto',
      'UTF8'
    )), 'hex')) = '98e5c011046310a6ba4a2745638d57b67980e3b44a9beb98845ea52482cf6f60'
  )
  with check (id is true);

grant select, update (revision, ciphertext) on public.amigo_secreto to anon;

-- An empty event lets the server distinguish a missing permission from first use.
insert into public.amigo_secreto (id, revision, ciphertext)
  values (true, gen_random_uuid(), '')
  on conflict (id) do nothing;
