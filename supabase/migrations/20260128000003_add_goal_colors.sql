-- Add color field to goals for UI badging
-- Migration: 20260128000003_add_goal_colors.sql

-- Add color column
alter table goals 
  add column if not exists color text default '#8B5CF6';

-- Assign varied colors to existing goals for visual distinction
update goals 
set color = case 
  when (random() * 5)::int = 0 then '#8B5CF6'  -- Purple
  when (random() * 5)::int = 1 then '#EC4899'  -- Pink
  when (random() * 5)::int = 2 then '#F59E0B'  -- Amber
  when (random() * 5)::int = 3 then '#10B981'  -- Green
  else '#6366F1'  -- Indigo
end 
where color is null or color = '#8B5CF6';  -- Update defaults too

comment on column goals.color is 'Hex color code for UI badging and calendar display';
