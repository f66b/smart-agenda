-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- PROFILES (Public)
create table profiles (
  id uuid references auth.users(id) on delete cascade not null primary key,
  email text,
  language text default 'en',
  is_pro boolean default false,
  preferences jsonb default '{}'::jsonb,
  full_name text,
  created_at timestamptz default now()
);

-- RLS: Profiles
alter table profiles enable row level security;
create policy "Users can insert their own profile" on profiles for insert with check (auth.uid() = id);
create policy "Users can view own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);

-- GOALS
create table goals (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  title text not null,
  deadline date,
  status text default 'active' check (status in ('active', 'completed', 'archived')),
  created_at timestamptz default now()
);

-- RLS: Goals
alter table goals enable row level security;
create policy "Users can CRUD own goals" on goals for all using (auth.uid() = user_id);

-- TASKS
create table tasks (
  id uuid default uuid_generate_v4() primary key,
  goal_id uuid references goals(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade not null, -- Denormalized for query speed
  title text not null,
  category text default 'General',
  scheduled_date date,
  is_completed boolean default false,
  created_at timestamptz default now()
);

-- RLS: Tasks
alter table tasks enable row level security;
create policy "Users can CRUD own tasks" on tasks for all using (auth.uid() = user_id);

-- PLANS (AI Logs)
create table plans (
  id uuid default uuid_generate_v4() primary key,
  goal_id uuid references goals(id) on delete cascade not null,
  raw_schedule jsonb,
  created_at timestamptz default now()
);

-- RLS: Plans
alter table plans enable row level security;
create policy "Users can view own plans" on plans for select using (
  exists (select 1 from goals where goals.id = plans.goal_id and goals.user_id = auth.uid())
);

-- TRIGGER: Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- FUNCTION: Check Goal Limit (For Free Users)
create or replace function check_goal_limit() returns trigger as $$
begin
  if (select count(*) from goals where user_id = new.user_id and status = 'active') >= 1 
     and not exists (select 1 from profiles where id = new.user_id and is_pro = true) then
    raise exception 'Free tier limit reached. Upgrade to Pro.';
  end if;
  return new;
end;
$$ language plpgsql;

create trigger enforce_goal_limit
  before insert on goals
  for each row execute procedure check_goal_limit();
