// supabase/functions/generate-plan/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// ============================================================================
// HELPERS
// ============================================================================

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function extractJson(text: string) {
  // 1) Try direct parse
  try {
    return JSON.parse(text);
  } catch (_) {}

  // 2) Remove markdown fences like ```json ... ```
  const unfenced = text
    .replace(/```json\s*/gi, "```")
    .replace(/```/g, "")
    .trim();

  try {
    return JSON.parse(unfenced);
  } catch (_) {}

  // 3) Extract first {...} substring
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    const candidate = unfenced.slice(start, end + 1);
    try {
      return JSON.parse(candidate);
    } catch (_) {}
  }

  throw new Error("Could not extract valid JSON from model output.");
}

// ============================================================================
// LLM CALL
// ============================================================================

async function callDeepSeek(prompt: string) {
  const apiKey = Deno.env.get("DEEPSEEK_API_KEY");
  if (!apiKey) {
    throw new Error("Missing DEEPSEEK_API_KEY in secrets");
  }

  const systemPrompt = `You are the "Smart Agenda Coach," an expert productivity strategist.

YOUR MISSION:
1. Break down the user's goal into small, actionable tasks (15-60 mins each).
2. Assign each task a suggested_date_offset (day offset from today, e.g., 0 = today, 1 = tomorrow).
3. Assign a category for each task (e.g., "Planning", "Research", "Execution").
4. Include a summary message and optional daily motivations.

OUTPUT RULES:
- Output MUST be a single JSON object.
- Do NOT wrap in markdown fences (no \`\`\`json).
- Do NOT include any text before or after the JSON.

Required JSON Schema:
{
  "feasible": boolean,
  "summary_message": string,
  "tasks": [
    {
      "title": string,
      "category": string,
      "estimated_minutes": number,
      "suggested_date_offset": number
    }
  ],
  "daily_motivation": { "YYYY-MM-DD": string }
}

Return ONLY the JSON object.`;

  const resp = await fetch("https://api.deepseek.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      temperature: 0.2,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: prompt },
      ],
    }),
  });

  const bodyText = await resp.text();

  if (!resp.ok) {
    console.error("❌ DeepSeek API Error:", resp.status, bodyText.substring(0, 500));
    throw new Error(`DeepSeek API returned ${resp.status}`);
  }

  let data;
  try {
    data = JSON.parse(bodyText);
  } catch (e) {
    console.error("❌ Failed to parse DeepSeek response as JSON:", bodyText.substring(0, 500));
    throw new Error("Invalid JSON response from DeepSeek");
  }

  const content = data?.choices?.[0]?.message?.content;

  if (!content) {
    console.error("❌ DeepSeek returned no content. Full response:", JSON.stringify(data));
    throw new Error("DeepSeek returned empty content");
  }

  console.log("✅ DeepSeek raw content (first 200 chars):", content.substring(0, 200));

  return extractJson(content);
}

// ============================================================================
// MAIN HANDLER
// ============================================================================

Deno.serve(async (req) => {
  const VERSION = "2026-01-28-DEPLOY-FINAL";
  console.log("🚀 GEN_PLAN_VERSION:", VERSION);
  
  try {
    // CORS preflight
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*" } });
    }

    if (req.method !== "POST") {
      return json({ error: "Method not allowed. Use POST." }, 405);
    }

    let body;
    try {
      body = await req.json();
    } catch (e) {
      return json({ error: "Invalid JSON in request body" }, 400);
    }

    const { goal_title, deadline, available_days, language, preferences } = body;

    // Validate required field
    if (!goal_title || typeof goal_title !== "string" || goal_title.trim() === "") {
      return json({ error: "Missing or invalid 'goal_title'" }, 400);
    }

    console.log("📝 Goal:", goal_title);
    console.log("📅 Deadline:", deadline);
    console.log("🗓️ Available days:", available_days);

    // Build prompt
    const prompt = `
User Goal: ${goal_title}

Deadline: ${deadline || "Not specified (assume 1 week from now)"}
Available Days: ${available_days && available_days.length > 0 ? available_days.join(", ") : "All days"}
Language: ${language || "English"}
Preferences: ${preferences ? JSON.stringify(preferences) : "Standard intensity"}

Please create a detailed step-by-step plan for achieving this goal. Break it down into tasks that can be completed in 15-60 minutes each.
`;

    // Call DeepSeek
    const aiResult = await callDeepSeek(prompt);

    // Validate response has tasks
    if (!aiResult || !Array.isArray(aiResult.tasks)) {
      console.error("❌ AI result missing tasks array:", JSON.stringify(aiResult));
      return json(
        { error: "AI response was invalid (missing tasks array)" },
        502
      );
    }

    if (aiResult.tasks.length === 0) {
      console.warn("⚠️ AI returned zero tasks");
      return json(
        { error: "AI could not generate a plan for this goal" },
        502
      );
    }

    console.log(`✅ Generated ${aiResult.tasks.length} tasks`);

    // Return in the format the frontend expects:
    // Frontend checks: if (planData?.tasks) return { goalId, plan: planData.tasks }
    return json({
      tasks: aiResult.tasks,
      summary_message: aiResult.summary_message || "Plan generated successfully",
      feasible: aiResult.feasible !== false,
      daily_motivation: aiResult.daily_motivation || {},
    }, 200);

  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error("❌ generate-plan FAILED:", errorMessage);
    
    // Return structured error
    return json(
      { error: errorMessage },
      500
    );
  }
});
