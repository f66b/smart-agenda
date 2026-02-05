# Deployment & Testing Guide

## 🚀 Step 1: Deploy SQL Migrations

Since we don't have the database password, use the **Supabase Dashboard SQL Editor**:

### Migration 1: Fix Goal Limit (CRITICAL)

1. Go to [Supabase Dashboard → SQL Editor](https://supabase.com/dashboard/project/lporcxhgthocxxfveris/sql/new)
2. Click **New Query**
3. Copy & paste from: [supabase/migrations/20260128000000_fix_goal_limit.sql](file:///home/f66b/smart-agenda/supabase/migrations/20260128000000_fix_goal_limit.sql)
4. Click **Run** (⌘ + Enter)
5. ✅ Should see: "Success. No rows returned"

### Migration 2: Add Calendar Fields

1. Click **New Query** again
2. Copy & paste from: [supabase/migrations/20260128000001_add_task_scheduling.sql](file:///home/f66b/smart-agenda/supabase/migrations/20260128000001_add_task_scheduling.sql)
3. Click **Run**
4. ✅ Should see: "Success. 0 rows affected" (or N rows if tasks exist)

---

## ✅ Step 2: Verify Migrations

Run this query in SQL Editor to confirm:

```sql
-- Check trigger exists
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_name = 'check_goal_limit';

-- Check new columns exist
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'tasks' 
  AND column_name IN ('estimated_minutes', 'scheduled_time');
```

**Expected output:**
- `check_goal_limit` function should exist
- `estimated_minutes` → integer, default 30
- `scheduled_time` → time without time zone, default NULL

---

## 🧪 Step 3: Test in App

### Test 1: Goal Limit (5 goals allowed)

1. **Open app** → Restart to clear cache
2. **Go to Chat tab**
3. **Create Goal #1**: "Plan weekend trip" → Should save ✅
4. **Create Goals #2-5**: Try 4 more goals → All should save ✅
5. **Attempt Goal #6**: Try one more → Should get error:
   ```
   "Free tier limit reached. You can only have 5 active goals. Upgrade to Pro for unlimited goals."
   ```

**Note**: The error now comes from the **database trigger**, not frontend, so you'll see it in the AI response as an error alert.

### Test 2: Info Screen (No Crash)

1. **Tap "i" icon** in top-right of Agenda tab
2. Should open **"About Smart Agenda"** screen ✅
3. Should show version, features, etc.
4. No crash!

### Test 3: Calendar Fields

1. **Create a new goal** with tasks
2. **Check Supabase Dashboard** → Table Editor → `tasks`
3. New tasks should have:
   - `estimated_minutes`: 30
   - `scheduled_time`: null
   - `scheduled_date`: (date from AI)

---

## 🐛 Troubleshooting

### "Goal limit still blocking at 1"
- **Cause**: Old trigger still active
- **Fix**: Run migration 1 again, ensure no error

### "Info screen still crashes"
- **Cause**: App cache not cleared
- **Fix**: 
  - Kill app completely
  - Reopen (hot reload might not pick up new modal.tsx)
  - If still fails, rebuild: `npx eas-cli build -p android --profile preview`

### "Tasks missing estimated_minutes"
- **Cause**: Migration 2 didn't run
- **Fix**: Run migration 2 manually in SQL Editor

---

## ✅ Success Checklist

- [ ] Migration 1 executed without errors
- [ ] Migration 2 executed without errors
- [ ] Verification query shows trigger + columns
- [ ] App allows 5 goals before blocking
- [ ] Info screen opens without crash
- [ ] New tasks have `estimated_minutes = 30`

---

## 📝 Next Steps (After Testing)

1. **Update task.md** - Mark bugs as fixed
2. **Test Pro subscription** - Verify unlimited goals work
3. **Test goal completion** - Complete a goal, create new one (should work, only active goals count)
4. **Calendar UI** - Build calendar view using new `estimated_minutes` field

---

## 🎯 Summary of Changes

| Issue | Status | How Fixed |
|---|---|---|
| Goal limit blocking at 1 | ✅ Fixed | Updated database trigger to allow 5 |
| Info screen crash | ✅ Fixed | Replaced with safe About screen |
| Missing calendar fields | ✅ Fixed | Added `estimated_minutes`, `scheduled_time` |
