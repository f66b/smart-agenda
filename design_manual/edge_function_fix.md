# Edge Function Fix - Complete Guide

## 🔍 Root Cause Analysis

**Problem:** "Planning Error — Edge Function returned a non-2xx status code"

**Root Causes Identified:**
1. **Typo in Environment Variable** (Fixed): `DEEPSEK_API_KEY` → `DEEPSEEK_API_KEY`
2. **Response Format Mismatch** (CRITICAL):
   - Frontend expected: `{ tasks: Task[] }`
   - Edge Function returned: `{ ok: true, plan: fullAIObject }`
   - Frontend checked `if (planData?.tasks)` but received `planData.plan.tasks`
3. **Poor Error Logging**: Generic errors didn't show the real issue
4. **Markdown Fence Handling**: DeepSeek sometimes wraps JSON in \`\`\`json...\`\`\`

---

## ✅ What Was Fixed

### 1. **Correct Response Format**
```typescript
// ❌ OLD (Wrong)
return json({ ok: true, plan: aiResult });

// ✅ NEW (Correct - matches frontend)
return json({
  tasks: aiResult.tasks,
  summary_message: aiResult.summary_message,
  feasible: aiResult.feasible,
  daily_motivation: aiResult.daily_motivation,
});
```

### 2. **Version Logging**
```typescript
console.log("🚀 GEN_PLAN_VERSION:", "2026-01-28-DEPLOY-FINAL");
```
Check Supabase logs to verify this version is running.

### 3. **Robust JSON Extraction**
- Handles raw JSON
- Handles markdown fences (\`\`\`json...\`\`\`)
- Extracts first `{...}` as fallback

### 4. **Better Error Handling**
- Validates all DeepSeek responses
- Returns structured errors with proper status codes:
  - `400` - Bad request (missing goal)
  - `502` - Bad gateway (AI returned invalid data)
  - `500` - Internal server error

### 5. **Comprehensive Logging**
- Logs version on every request
- Logs DeepSeek status + raw body on error
- Logs task count on success
- Uses emoji prefixes (🚀 ✅ ❌ ⚠️) for easy log scanning

---

## 📋 Deployment Steps (Already Completed)

```bash
# 1. Deploy the function
npx supabase functions deploy generate-plan --project-ref lporcxhgthocxxfveris

# 2. Verify secrets are set
npx supabase secrets list --project-ref lporcxhgthocxxfveris
# Should show: DEEPSEEK_API_KEY
```

**Status:** ✅ Deployed successfully

---

## 🧪 Verification Steps

### 1. **Check Logs in Dashboard**
1. Go to: [Supabase Dashboard → Functions → generate-plan → Logs](https://supabase.com/dashboard/project/lporcxhgthocxxfveris/functions/generate-plan/logs)
2. Look for: `🚀 GEN_PLAN_VERSION: 2026-01-28-DEPLOY-FINAL`
3. This confirms the new version is deployed

### 2. **Test from Mobile App**
1. Open the app
2. Go to Chat tab
3. Type a goal: "Plan a bridal shower"
4. **Expected behavior:**
   - "Love it. I'm creating a plan..." message
   - Loading spinner
   - "Done! Here's your plan preview ✨" message
   - Plan preview modal opens with tasks
   - Save button works

### 3. **Manual API Test (Optional)**
```bash
curl -X POST https://lporcxhgthocxxfveris.supabase.co/functions/v1/generate-plan \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -d '{
    "goal_title": "Test goal",
    "deadline": "2026-02-05",
    "available_days": ["Mon", "Wed", "Fri"],
    "language": "en"
  }'
```

**Expected Response:**
```json
{
  "tasks": [
    {
      "title": "Define scope",
      "category": "Planning",
      "estimated_minutes": 30,
      "suggested_date_offset": 0
    }
  ],
  "summary_message": "Plan generated successfully",
  "feasible": true,
  "daily_motivation": {}
}
```

---

## 🐛 Troubleshooting

### If Still Getting Errors:

**1. Check Version in Logs**
- If you DON'T see `2026-01-28-DEPLOY-FINAL`, the old code is still running
- Wait 1-2 minutes for deployment to propagate
- Try again

**2. Check DeepSeek API Quota**
```bash
curl https://api.deepseek.com/v1/models \
  -H "Authorization: Bearer sk-e59611b9daa64a579a577e521e22a62b"
```
- If you get an error, your API key is invalid/depleted
- Get a new key at [platform.deepseek.com](https://platform.deepseek.com)

**3. Check Exact Error Message**
- Go to Supabase Dashboard → Functions → Logs
- Find the failed request
- Look for emoji-prefixed logs:
  - `❌ DeepSeek API Error:` → API issue
  - `❌ AI result missing tasks array:` → AI returned invalid JSON
  - `❌ Failed to parse DeepSeek response:` → Network issue

**4. Check Frontend Logs**
- Open React Native debugger
- Look for `console.error('fetchPlan failed:', err)`
- The error message will tell you exactly what went wrong

---

## 📊 What to Expect in Logs (Success Case)

```
🚀 GEN_PLAN_VERSION: 2026-01-28-DEPLOY-FINAL
📝 Goal: Plan a bridal shower
📅 Deadline: 2026-02-05
🗓️ Available days: Mon,Wed,Fri
✅ DeepSeek raw content (first 200 chars): {"feasible":true,"summary_message":"Here's your plan",...
✅ Generated 8 tasks
```

---

## 🎯 Summary

| Issue | Status | Solution |
|---|---|---|
| Typo in env var | ✅ Fixed | Changed `DEEPSEK` → `DEEPSEEK` |
| Response format mismatch | ✅ Fixed | Return `{ tasks: [] }` directly |
| Poor error messages | ✅ Fixed | Added structured errors + emojis |
| Markdown fence handling | ✅ Fixed | [extractJson()](file:///home/f66b/smart-agenda/supabase/functions/generate-plan/utils/llm.ts#1-27) function |
| Version tracking | ✅ Added | `GEN_PLAN_VERSION` log |

**Next:** Test in the mobile app to confirm it works end-to-end!
