-- Fix goal limit trigger to allow 5 active goals instead of 1
-- Migration: 20260128000000_fix_goal_limit.sql

drop trigger if exists enforce_goal_limit on goals;
drop function if exists check_goal_limit();

create or replace function check_goal_limit() returns trigger as $$
declare
  active_count integer;
  user_is_pro boolean;
  trial_limit constant integer := 5;
begin
  -- Count active goals for this user
  select count(*) into active_count
  from goals
  where user_id = new.user_id and status = 'active';

  -- Check if user is Pro
  select coalesce(is_pro, false) into user_is_pro
  from profiles
  where id = new.user_id;

  -- Block if free user exceeds trial limit
  if not user_is_pro and active_count >= trial_limit then
    raise exception 'Free tier limit reached. You can only have % active goals. Upgrade to Pro for unlimited goals.', trial_limit;
  end if;

  return new;
end;
$$ language plpgsql;

create trigger enforce_goal_limit
  before insert on goals
  for each row execute procedure check_goal_limit();

comment on function check_goal_limit() is 'Enforces trial limit of 5 active goals for free users. Pro users have unlimited goals.';
