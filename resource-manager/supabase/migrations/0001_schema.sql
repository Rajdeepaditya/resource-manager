-- Resource Manager: schema, triggers, indexes, RLS
create extension if not exists pgcrypto;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create or replace function public.set_completed_at() returns trigger language plpgsql as $$
begin
  if new.status = 'Completed' then
    new.completed_at := coalesce(case when tg_op = 'UPDATE' then old.completed_at end, now());
  else new.completed_at := null; end if;
  return new;
end $$;

-- 1. profiles (one row per auth user; sign-ups are disabled, so this is the manager)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, email text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', 'Manager'))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- 2. projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text,
  project_type text not null default 'Client Project' check (project_type in ('Client Project','Internal Project')),
  client_name text,
  start_date date,
  expected_delivery_date date,
  priority text not null default 'Medium' check (priority in ('Critical','High','Medium','Low')),
  status text not null default 'Planning' check (status in ('Planning','Active','On Hold','Completed','Archived')),
  notes text,
  links jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (start_date is null or expected_delivery_date is null or expected_delivery_date >= start_date)
);

-- 3. developers (deactivate, never delete: history stays intact)
create table public.developers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) > 0),
  designation text,
  skills text[] not null default '{}',
  email text, phone text, joining_date date, notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- 4. project_developers
create table public.project_developers (
  project_id uuid not null references public.projects(id) on delete cascade,
  developer_id uuid not null references public.developers(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (project_id, developer_id)
);

-- 5. tasks (every task: one project + one primary developer)
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  description text,
  project_id uuid not null references public.projects(id) on delete cascade,
  primary_developer_id uuid not null references public.developers(id) on delete restrict,
  priority text not null default 'Medium' check (priority in ('Critical','High','Medium','Low')),
  status text not null default 'Not Started' check (status in ('Not Started','In Progress','Blocked','Completed')),
  start_date date, due_date date,
  next_action text, notes text,
  completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (start_date is null or due_date is null or due_date >= start_date)
);

-- 6. task_developers (additional developers)
create table public.task_developers (
  task_id uuid not null references public.tasks(id) on delete cascade,
  developer_id uuid not null references public.developers(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (task_id, developer_id)
);

-- 7. discussions
create table public.discussions (
  id uuid primary key default gen_random_uuid(),
  discussion_date date not null default current_date,
  title text not null check (length(trim(title)) > 0),
  project_id uuid references public.projects(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  summary text, points_discussed text, decisions_made text,
  manager_commitments text, developer_commitments text, next_actions text,
  follow_up_date date, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- 8. discussion_participants
create table public.discussion_participants (
  discussion_id uuid not null references public.discussions(id) on delete cascade,
  developer_id uuid not null references public.developers(id) on delete restrict,
  primary key (discussion_id, developer_id)
);

-- 9. decisions
create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  description text,
  project_id uuid references public.projects(id) on delete cascade,
  discussion_id uuid references public.discussions(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  decision_date date not null default current_date,
  approved_by text, rationale text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- 10. follow_ups
create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  description text,
  project_id uuid references public.projects(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  responsible_person text,
  due_date date not null,
  priority text not null default 'Medium' check (priority in ('Critical','High','Medium','Low')),
  status text not null default 'Pending' check (status in ('Pending','Completed','Cancelled')),
  notes text,
  completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- 11. milestones
create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  due_date date,
  is_completed boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- 12. activity_logs (no FKs on purpose: history survives deletions)
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_id uuid not null,
  project_id uuid,
  action text not null,
  description text not null,
  created_at timestamptz not null default now()
);

-- Indexes
create index idx_tasks_project on public.tasks(project_id);
create index idx_tasks_primary_dev on public.tasks(primary_developer_id);
create index idx_tasks_status on public.tasks(status);
create index idx_tasks_due on public.tasks(due_date);
create index idx_task_dev_dev on public.task_developers(developer_id);
create index idx_proj_dev_dev on public.project_developers(developer_id);
create index idx_projects_status on public.projects(status);
create index idx_discussions_project on public.discussions(project_id);
create index idx_discussions_date on public.discussions(discussion_date desc);
create index idx_disc_part_dev on public.discussion_participants(developer_id);
create index idx_decisions_project on public.decisions(project_id);
create index idx_followups_project on public.follow_ups(project_id);
create index idx_followups_due on public.follow_ups(due_date) where status = 'Pending';
create index idx_milestones_project on public.milestones(project_id);
create index idx_activity_project on public.activity_logs(project_id, created_at desc);
create index idx_activity_entity on public.activity_logs(entity_type, entity_id, created_at desc);

-- updated_at + completed_at triggers
do $$ declare t text; begin
  foreach t in array array['profiles','projects','developers','tasks','discussions','decisions','follow_ups','milestones'] loop
    execute format('create trigger trg_%1$s_updated before update on public.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
create trigger trg_tasks_completed before insert or update on public.tasks for each row execute function public.set_completed_at();
create trigger trg_followups_completed before insert or update on public.follow_ups for each row execute function public.set_completed_at();

-- Activity log trigger (create / delete / status / priority / deadline / other edits)
create or replace function public.log_activity() returns trigger language plpgsql security definer set search_path = public as $$
declare etype text := tg_argv[0]; r jsonb; o jsonb; ttl text; act text; descr text; pid uuid; eid uuid;
begin
  if tg_op = 'DELETE' then r := to_jsonb(old); else r := to_jsonb(new); end if;
  if tg_op = 'UPDATE' then
    o := to_jsonb(old);
    if (r - 'updated_at') = (o - 'updated_at') then return null; end if;
  end if;
  ttl := coalesce(r->>'title', r->>'name', r->>'full_name');
  eid := (r->>'id')::uuid;
  pid := case when etype = 'project' then eid else nullif(r->>'project_id','')::uuid end;
  if tg_op = 'INSERT' then act := 'created'; descr := initcap(replace(etype,'_','-')) || ' created: ' || ttl;
  elsif tg_op = 'DELETE' then act := 'deleted'; descr := initcap(replace(etype,'_','-')) || ' deleted: ' || ttl;
  elsif r->>'status' is distinct from o->>'status' then
    act := 'status_changed'; descr := '"' || ttl || '" status: ' || coalesce(o->>'status','none') || ' → ' || coalesce(r->>'status','none');
  elsif r->>'priority' is distinct from o->>'priority' then
    act := 'priority_changed'; descr := '"' || ttl || '" priority: ' || coalesce(o->>'priority','none') || ' → ' || coalesce(r->>'priority','none');
  elsif r->>'due_date' is distinct from o->>'due_date' then
    act := 'deadline_changed'; descr := '"' || ttl || '" due date: ' || coalesce(o->>'due_date','none') || ' → ' || coalesce(r->>'due_date','none');
  elsif r->>'is_active' is distinct from o->>'is_active' then
    act := 'status_changed'; descr := '"' || ttl || '" marked ' || case when (r->>'is_active')::boolean then 'active' else 'inactive' end;
  else act := 'updated'; descr := initcap(replace(etype,'_','-')) || ' updated: ' || ttl; end if;
  insert into public.activity_logs (entity_type, entity_id, project_id, action, description) values (etype, eid, pid, act, descr);
  return null;
end $$;

create trigger trg_projects_log after insert or update or delete on public.projects for each row execute function public.log_activity('project');
create trigger trg_tasks_log after insert or update or delete on public.tasks for each row execute function public.log_activity('task');
create trigger trg_developers_log after insert or update or delete on public.developers for each row execute function public.log_activity('developer');
create trigger trg_discussions_log after insert or update or delete on public.discussions for each row execute function public.log_activity('discussion');
create trigger trg_decisions_log after insert or update or delete on public.decisions for each row execute function public.log_activity('decision');
create trigger trg_followups_log after insert or update or delete on public.follow_ups for each row execute function public.log_activity('follow_up');

-- Row Level Security: only authenticated users (the manager) get access. Anonymous gets nothing.
do $$ declare t text; begin
  foreach t in array array['profiles','projects','developers','project_developers','tasks','task_developers','discussions','discussion_participants','decisions','follow_ups','milestones','activity_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "authenticated full access" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;
