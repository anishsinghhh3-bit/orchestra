begin;
create function public.orchestra_workspace_owner() returns text language sql stable security invoker set search_path = '' as $$
 select case when token ~ '^[a-f0-9]{64}$' then encode(sha256(convert_to(token, 'UTF8')), 'hex') end
 from (select current_setting('request.headers', true)::json ->> 'x-orchestra-workspace' as token) as workspace;
$$;
create table public.orchestra_workspace_projects (
 id uuid primary key, owner_id text not null default public.orchestra_workspace_owner(), record jsonb not null,
 check (record ?& array['id','user_id'] and record->>'id' = id::text and record->>'user_id' = owner_id)
);
create index orchestra_workspace_projects_owner_idx on public.orchestra_workspace_projects(owner_id);
alter table public.orchestra_workspace_projects enable row level security;
revoke all on public.orchestra_workspace_projects from public, anon, authenticated;
grant select,insert,update,delete on public.orchestra_workspace_projects to anon;
create policy private_workspace on public.orchestra_workspace_projects for all to anon
 using (owner_id = (select public.orchestra_workspace_owner()))
 with check (owner_id = (select public.orchestra_workspace_owner()));
commit;
