-- Add notification tracking to tasks
-- Migration: 20260128000004_add_notification_id.sql

-- Add notification_id column to track scheduled notifications
alter table tasks 
  add column if not exists notification_id text;

comment on column tasks.notification_id is 'Expo notification identifier for canceling/rescheduling task reminders';

-- Index for faster notification lookups
create index if not exists idx_tasks_notification_id on tasks(notification_id) where notification_id is not null;
