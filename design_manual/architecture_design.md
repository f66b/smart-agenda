# Smart Agenda - Production Architecture Design

## 1. System Overview & Diagram

**Stack Choices:**
-   **Frontend**: Expo React Native (iOS/Android)
-   **Backend/DB**: Supabase (PostgreSQL + Auth + Edge Functions)
-   **AI**: DeepSeek (via Supabase Edge Functions)
-   **Monetization**: RevenueCat

### High-Level Data Flow
```mermaid
graph TD
    User[📱 Mobile App] -->|HTTPS / REST| Edge[⚡ Supabase Edge Functions]
    User -->|Postgres Clients| DB[(🗄️ Supabase DB)]
    User -->|Purchase SDK| RC[💰 RevenueCat]
    
    Edge -->|Secure API Call| DeepSeek[🧠 DeepSeek API]
    RC -->|Webhooks| Edge
    
    subgraph Supabase
        DB
        Edge
    end
```

### Critical Security Rule
> [!IMPORTANT]
> **NEVER** store the DeepSeek API Key in the Expo App. It must **ONLY** exist in Supabase Edge Function Secrets.

## 2. Data Model (Supabase PostgreSQL)

### Tables

#### `profiles` (Users)
| Column | Type | Notes |
| :--- | :--- | :--- |
| [id](file:///home/f66b/smart-agenda/context/TaskContext.tsx#24-74) | `uuid` | PK, References `auth.users.id` |
| `email` | [text](file:///home/f66b/smart-agenda/context/UserContext.tsx#6-14) | |
| `language` | [text](file:///home/f66b/smart-agenda/context/UserContext.tsx#6-14) | 'en' or 'fr' (Default 'en') |
| `is_pro` | `boolean` | Cached status from RevenueCat Webhook (Optional, trusted source is RC SDK) |
| `created_at` | `timestamptz` | |

#### `goals`
| Column | Type | Notes |
| :--- | :--- | :--- |
| [id](file:///home/f66b/smart-agenda/context/TaskContext.tsx#24-74) | `uuid` | PK |
| `user_id` | `uuid` | FK -> `profiles.id` |
| [title](file:///home/f66b/smart-agenda/context/UserContext.tsx#54-61) | [text](file:///home/f66b/smart-agenda/context/UserContext.tsx#6-14) | The user's goal statement |
| `deadline` | `date` | |
| `status` | [text](file:///home/f66b/smart-agenda/context/UserContext.tsx#6-14) | 'active', 'completed', 'archived' |

#### `plans` (AI Generated Context)
| Column | Type | Notes |
| :--- | :--- | :--- |
| [id](file:///home/f66b/smart-agenda/context/TaskContext.tsx#24-74) | `uuid` | PK |
| `goal_id` | `uuid` | FK -> `goals.id` |
| `raw_schedule` | `jsonb` | The JSON response from DeepSeek |
| `created_at` | `timestamptz` | |

#### `tasks` (Action Items)
| Column | Type | Notes |
| :--- | :--- | :--- |
| [id](file:///home/f66b/smart-agenda/context/TaskContext.tsx#24-74) | `uuid` | PK |
| `goal_id` | `uuid` | FK -> `goals.id` |
| `user_id` | `uuid` | FK -> `profiles.id` (For fast agenda queries) |
| [title](file:///home/f66b/smart-agenda/context/UserContext.tsx#54-61) | [text](file:///home/f66b/smart-agenda/context/UserContext.tsx#6-14) | |
| `scheduled_date` | `date` | |
| `is_completed` | `boolean` | |
| `category` | [text](file:///home/f66b/smart-agenda/context/UserContext.tsx#6-14) | 'Research', 'Errand', 'Call' etc. |

## 3. API Endpoints (Supabase Edge Functions)

### 1. `POST /functions/v1/generate-plan`
**Purpose**: Securely calls DeepSeek to break down a goal.
**Auth**: Bearer Token (Supabase Auth).

**Request (JSON):**
```json
{
  "goal_title": "Plan a bridal shower",
  "deadline": "2024-06-15",
  "available_days": ["Mon", "Wed", "Sat"],
  "language": "fr" // or "en"
}
```

**DeepSeek System Prompt (Hidden on Server):**
*"You are an expert productivity coach. Output valid JSON only. User language is {language}. Break goal down into 5-10 steps..."*

**Response (JSON):**
```json
{
  "tasks": [
    { "title": "Réserver le lieu", "category": "Call", "suggested_date_offset": 0 },
    { "title": "Envoyer les invitations", "category": "Email", "suggested_date_offset": 2 }
  ]
}
```

### 2. `PUT /functions/v1/update-preferences`
**Purpose**: Update user settings.
**Request**:
```json
{ "language": "fr", "timezone": "Europe/Paris" }
```

### 3. `GET /rest/v1/tasks?scheduled_date=eq.{date}`
**Purpose**: Fetch Agenda.
**Note**: This uses standard PostgREST (Supabase Client) directly, no Edge Function needed for reading data = **Faster**.

## 4. Monetization & Enforcement Strategy

**Philosophy**: "Trust but Verify".
1.  **Client-Side (UX)**: `react-native-purchases` is the source of truth for UI. If `entitlements.active['pro']` is missing, show Paywall.
2.  **Server-Side (Hard Limit)**: Supabase RLS (Row Level Security) or Database Triggers to prevent Free users from exceeding limits.

**Enforcement Logic (Database Trigger):**
```sql
-- Pseudocode for Postgres Trigger
CREATE FUNCTION check_goal_limit() RETURNS trigger AS $$
BEGIN
  IF (SELECT count(*) FROM goals WHERE user_id = NEW.user_id AND status = 'active') >= 1 
     AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = NEW.user_id AND is_pro = true) THEN
    RAISE EXCEPTION 'Free tier limit reached. Upgrade to Pro.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

**Preventing "Fake Pro":**
-   The `is_pro` column in `profiles` is **Read Only** for the user via RLS.
-   It can **ONLY** be updated by the `on_revenuecat_webhook` Edge Function which verifies the webhook signature from RevenueCat.

## 5. Failure Modes & Solutions

| Failure Scenario | Solution |
| :--- | :--- |
| **DeepSeek returns invalid JSON** | Use a "Refusal/Retry" loop in the Edge Function. If it fails twice, return a standard "I'm busy, try these generic steps" fallback plan so the user isn't blocked. |
| **Impossible Schedule** (Deadline tomorrow, 20 tasks) | AI Prompt instruction: "If realistic, schedule. If not, prioritize top 3 critical tasks and warn user." |
| **Offline Mode** | Expo apps work offline with `AsynStorage` (TanStack Query typically). User can view Agenda. Creating new AI goals requires Network (show "You are offline" banner). |

## Credentials Setup (For You)
1.  **Supabase**: Create project. Go to Project Settings -> API.
2.  **DeepSeek**: Get API Key.
3.  **Store Key**: Go to Supabase Dashboard -> Edge Functions -> Secrets. Add `DEEPSEK_API_KEY`.

