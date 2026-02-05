# Supabase Manual Setup Guide

## 1. Deploy the Edge Function (`generate-plan`)

You have two options to deploy the function:

### Option A: Using Supabase CLI (Recommended)
Run these commands in your terminal:
```bash
# Login to Supabase CLI (if not already logged in)
npx supabase login

# Deploy the function to your project
npx supabase functions deploy generate-plan --project-ref lporcxhgthocxxfveris
```

### Option B: Using Dashboard (Copy-Paste)
1.  Go to your [Supabase Dashboard](https://supabase.com/dashboard/project/lporcxhgthocxxfveris/functions).
2.  Click **"Create a new Function"**.
3.  Name it: `generate-plan`.
4.  Copy the code from: [supabase/functions/generate-plan/index.ts](file:///home/f66b/smart-agenda/supabase/functions/generate-plan/index.ts).
5.  Paste it into the editor and Save/Deploy.

## 2. Set the DeepSeek Secret

This is **Crucial** for the AI to work.

### Option A: Using Supabase CLI
```bash
# Validate your DeepSeek Key first!
npx supabase secrets set --project-ref lporcxhgthocxxfveris DEEPSEK_API_KEY=sk-e59611b9daa64a579a577e521e22a62b
```

### Option B: Using Dashboard
1.  Go to **Edge Functions** in your Dashboard.
2.  Click on your new function `generate-plan`.
3.  Click **"Manage Secrets"** (or "Secrets" tab).
4.  Add a new secret:
    *   **Name**: `DEEPSEK_API_KEY`
    *   **Value**: `sk-e59611b9daa64a579a577e521e22a62b`
5.  Save.

## 3. Retrieve Critical Keys & IDs

**A. Supabase Service Role Key** (Required for Admin tasks/Verification)
1. Go to your [Supabase Dashboard](https://supabase.com/dashboard).
2. Select your project `lporcxhgthocxxfveris`.
3. Go to **Project Settings** (Cog icon) > **API**.
4. Look for the `Project API keys` section.
5. Copy the `service_role` key (It starts with `sb...` and is hidden by default).
   > ⚠️ **WARNING**: Never expose this in your frontend Expo app!

**B. RevenueCat Secret Key** (Required for Server-Side Verification)
1. Go to [RevenueCat Dashboard](https://app.revenuecat.com/).
2. Select your project.
3. Go to **API Keys** on the left sidebar.
4. Click **(+ New API Key)**.
5. **Name**: "Supabase Backend".
6. **Permissions**:
   *   **Customer information permissions**: Select **Read** (Required to verify subscriptions).
   *   **Charts metrics permissions**: **None** (Not needed).
   *   **Project configuration permissions**: **None** (Not needed).
7. Click **Create API Key**.
8. Copy the key starting with `sk_...`.

**C. Bundle Identifier / Package Name**
1. Open your project file `app.json`.
2. Look for `ios.bundleIdentifier` (e.g., `com.yourname.smartagenda`).
3. Look for `android.package`.
4. These are your Bundle IDs.

## Verification
Once deployed and secrets are set:
1.  Restart your Expo app: `npx expo start -c`
2.  Go to **Chat**, type a goal, and send.
3.  Check the "Edge Function Logs" in Supabase Dashboard if it fails.
