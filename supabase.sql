create table if not exists records(
  id text primary key, c text not null, d jsonb not null default '{}', u bigint not null default 0);
alter table records enable row level security;
create policy "acesso_app" on records for all using (true) with check (true);
