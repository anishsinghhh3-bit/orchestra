-- ORCHESTRA Platform Database Schema (Supabase PostgreSQL)
-- Separate from customer-generated application databases.
-- Enforces Row Level Security (RLS) on every exposed public table.

create extension if not exists pgcrypto;

-- 1. User Profiles & Subscription Usage
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  plan text not null default 'free' check (plan in ('free', 'solo', 'studio')),
  credits_used integer not null default 0 check (credits_used >= 0),
  credits_limit integer not null default 50000 check (credits_limit > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 2. Studio Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  prompt text not null,
  current_stage text not null default 'research'
    check (current_stage in ('research', 'planning', 'design', 'engineering', 'qa', 'delivery')),
  status text not null default 'active'
    check (status in ('active', 'running', 'awaiting_approval', 'completed', 'error')),
  customer_supabase_url text,
  tokens_used integer not null default 0,
  cost_cents numeric(10, 4) not null default 0,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_user_id on public.projects(user_id);
create index if not exists idx_projects_updated_at on public.projects(updated_at desc);

alter table public.projects enable row level security;

create policy "projects_select_own" on public.projects
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "projects_insert_own" on public.projects
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "projects_update_own" on public.projects
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "projects_delete_own" on public.projects
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Stage 1: Structured Research Documents
create table if not exists public.research_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  summary text not null,
  target_users jsonb not null default '[]'::jsonb,
  pain_points jsonb not null default '[]'::jsonb,
  competitors jsonb not null default '[]'::jsonb,
  necessary_features jsonb not null default '[]'::jsonb,
  user_expectations jsonb not null default '[]'::jsonb,
  opportunities jsonb not null default '[]'::jsonb,
  verified_facts jsonb not null default '[]'::jsonb,
  assumptions jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  model_used text not null,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_research_project on public.research_documents(project_id);
alter table public.research_documents enable row level security;

create policy "research_select_own" on public.research_documents
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "research_insert_own" on public.research_documents
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "research_update_own" on public.research_documents
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 4. Stage 2: Product Specifications
create table if not exists public.product_specifications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  core_features jsonb not null default '[]'::jsonb,
  secondary_features jsonb not null default '[]'::jsonb,
  user_journeys jsonb not null default '[]'::jsonb,
  page_structure jsonb not null default '[]'::jsonb,
  architecture jsonb not null default '{}'::jsonb,
  database_requirements jsonb not null default '[]'::jsonb,
  roles_permissions jsonb not null default '[]'::jsonb,
  edge_cases jsonb not null default '[]'::jsonb,
  approved boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists idx_specs_project on public.product_specifications(project_id);
alter table public.product_specifications enable row level security;

create policy "specs_select_own" on public.product_specifications
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "specs_insert_own" on public.product_specifications
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "specs_update_own" on public.product_specifications
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 5. Stage 3: Design Intelligence & Design Constitution
create table if not exists public.design_constitutions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  selected_direction_id text,
  directions jsonb not null default '[]'::jsonb,
  constitution jsonb not null default '{}'::jsonb,
  independent_reviews jsonb not null default '[]'::jsonb,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_design_project on public.design_constitutions(project_id);
alter table public.design_constitutions enable row level security;

create policy "design_select_own" on public.design_constitutions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "design_insert_own" on public.design_constitutions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "design_update_own" on public.design_constitutions
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 6. Stage 4: Engineering Task Graph
create table if not exists public.engineering_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  task_key text not null,
  department text not null,
  title text not null,
  description text not null,
  dependencies jsonb not null default '[]'::jsonb,
  model_provider text not null,
  model_name text not null,
  status text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed')),
  tokens_used integer not null default 0,
  cost_cents numeric(10, 4) not null default 0,
  output_summary text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_tasks_project on public.engineering_tasks(project_id);
alter table public.engineering_tasks enable row level security;

create policy "tasks_select_own" on public.engineering_tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "tasks_insert_own" on public.engineering_tasks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "tasks_update_own" on public.engineering_tasks
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 7. Generated Project Files
create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  path text not null,
  language text not null,
  department text not null,
  content text not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  unique(project_id, path)
);

create index if not exists idx_files_project on public.project_files(project_id);
alter table public.project_files enable row level security;

create policy "files_select_own" on public.project_files
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "files_insert_own" on public.project_files
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "files_update_own" on public.project_files
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 8. Stage 5: Quality Assurance Reports & Bounded Corrections
create table if not exists public.qa_reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  cycle_number integer not null default 1,
  overall_status text not null check (overall_status in ('passed', 'corrected', 'needs_attention')),
  functional_checks jsonb not null default '[]'::jsonb,
  visual_checks jsonb not null default '[]'::jsonb,
  responsive_checks jsonb not null default '[]'::jsonb,
  engineering_security_checks jsonb not null default '[]'::jsonb,
  design_violations jsonb not null default '[]'::jsonb,
  correction_tasks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_qa_project on public.qa_reports(project_id);
alter table public.qa_reports enable row level security;

create policy "qa_select_own" on public.qa_reports
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "qa_insert_own" on public.qa_reports
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- 9. Stage 6: Delivery Version History & Realtime Agent Events
create table if not exists public.project_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  version_number integer not null,
  summary text not null,
  snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_versions_project on public.project_versions(project_id);
alter table public.project_versions enable row level security;

create policy "versions_select_own" on public.project_versions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "versions_insert_own" on public.project_versions
  for insert to authenticated with check ((select auth.uid()) = user_id);

create table if not exists public.agent_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  department text not null,
  stage text not null,
  event_type text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_events_project on public.agent_events(project_id, created_at desc);
alter table public.agent_events enable row level security;

create policy "events_select_own" on public.agent_events
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "events_insert_own" on public.agent_events
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- Storage bucket for project screenshots and exported artifacts
insert into storage.buckets (id, name, public)
values ('orchestra-artifacts', 'orchestra-artifacts', false)
on conflict (id) do nothing;

create policy "artifacts_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'orchestra-artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "artifacts_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'orchestra-artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "artifacts_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'orchestra-artifacts' and (storage.foldername(name))[1] = (select auth.uid())::text);
