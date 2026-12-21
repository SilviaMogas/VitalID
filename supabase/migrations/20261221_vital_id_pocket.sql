-- Pocket personal accounts: all credentials and approved memory notes are
-- encrypted by the application. One private connection per authenticated member.
create table if not exists public.vital_id_pocket_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  connection_id uuid not null unique,
  revision uuid not null,
  owner_fingerprint text not null unique,
  encrypted_state text not null
);
alter table public.vital_id_pocket_connections enable row level security;
revoke all privileges on table public.vital_id_pocket_connections from public, anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.vital_id_pocket_connections to service_role;
