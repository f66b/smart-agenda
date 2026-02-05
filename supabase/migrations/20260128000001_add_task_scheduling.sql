-- Add calendar-ready fields to tasks table
-- Migration: 20260128000001_add_task_scheduling.sql

-- Add duration and time fields for calendar display
alter table tasks 
  add column if not exists estimated_minutes integer default 30,
  add column if not exists scheduled_time time;

comment on column tasks.estimated_minutes is 'Task duration in minutes for calendar time blocking (default 30 mins)';
comment on column tasks.scheduled_time is 'Specific time of day (HH:MM format), null means flexible/all-day task';

-- Update existing tasks to have default duration
update tasks 
set estimated_minutes = 30 
where estimated_minutes is null;
