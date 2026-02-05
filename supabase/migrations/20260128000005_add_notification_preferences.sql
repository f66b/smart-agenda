-- Add notification preferences to user profiles
-- Migration: 20260128000005_add_notification_preferences.sql

-- First, ensure the preferences column exists (in case initial migration wasn't run)
alter table profiles 
  add column if not exists preferences jsonb default '{}'::jsonb;

-- Update profiles preferences JSONB to include notification settings
-- Default structure:
-- {
--   "notifications": {
--     "enabled": true,
--     "remind_minutes_before": 0,
--     "default_time": "09:00"
--   },
--   "availability": { ... existing ... }
-- }

-- Add comment for documentation
comment on column profiles.preferences is 'User preferences including availability, notifications (enabled, remind_minutes_before, default_time), and other settings (JSONB format)';

-- Helper function to get notification enabled status (default true)
create or replace function get_notifications_enabled(user_id uuid)
returns boolean as $$
begin
  return coalesce(
    (select (preferences->'notifications'->>'enabled')::boolean 
     from profiles 
     where id = user_id),
    true -- default to enabled
  );
end;
$$ language plpgsql security definer;

-- Helper function to get default notification time
create or replace function get_default_notification_time(user_id uuid)
returns time as $$
begin
  return coalesce(
    (select (preferences->'notifications'->>'default_time')::time 
     from profiles 
     where id = user_id),
    '09:00:00'::time -- default to 9 AM
  );
end;
$$ language plpgsql security definer;
