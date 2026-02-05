-- Add chat message persistence
-- Migration: 20260128000002_add_chat_messages.sql

create table if not exists chat_messages (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  goal_id uuid references goals(id) on delete cascade,  -- null = general coach chat
  role text not null check (role in ('user', 'coach')),
  content text not null,
  created_at timestamptz default now()
);

-- Indexes for efficient querying
create index if not exists idx_chat_messages_user 
  on chat_messages(user_id, created_at desc);

create index if not exists idx_chat_messages_goal 
  on chat_messages(goal_id, created_at desc);

-- RLS Policies
alter table chat_messages enable row level security;

create policy "Users can view own messages" 
  on chat_messages for select 
  using (auth.uid() = user_id);

create policy "Users can insert own messages" 
  on chat_messages for insert 
  with check (auth.uid() = user_id);

create policy "Users can delete own messages" 
  on chat_messages for delete 
  using (auth.uid() = user_id);

comment on table chat_messages is 'Stores chat conversation history between user and AI coach';
comment on column chat_messages.goal_id is 'Links message to specific goal, null for general conversation';
comment on column chat_messages.role is 'Message sender: user or coach (AI)';
