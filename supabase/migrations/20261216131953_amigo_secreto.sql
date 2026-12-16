-- One encrypted event per deployment. The web server performs all authorization.
create table public.amigo_secreto (
  id boolean primary key default true check (id),
  revision uuid not null,
  ciphertext text not null
);

alter table public.amigo_secreto enable row level security;
revoke all on public.amigo_secreto from public, anon, authenticated, service_role;
grant select, insert, update on public.amigo_secreto to service_role;
