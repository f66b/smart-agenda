function extractJson(text: string): any {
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

  // 3) Extract first JSON object substring
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    const candidate = unfenced.slice(start, end + 1);
    return JSON.parse(candidate);
  }

  throw new Error("Could not extract valid JSON from model output.");
}

export async function callDeepSeek(prompt: string, retries = 2): Promise<any> {
  const apiKey = Deno.env.get("DEEPSEEK_API_KEY");
  if (!apiKey) throw new Error("Missing DEEPSEEK_API_KEY");

  const systemPrompt = `
You are the "Smart Agenda Coach," an expert productivity strategist.
YOUR MISSION:
1) Break down the user's goal into small tasks (15-60 mins each).
2) Schedule tasks onto dates based strictly on availability.
3) Respect max_minutes_per_day.
4) Include daily motivational messages.

OUTPUT RULES:
- Output MUST be a single JSON object.
- Do NOT wrap in markdown fences.
- Do NOT include any text before/after the JSON.

Schema:
{
  "feasible": boolean,
  "summary_message": string,
  "tasks": [{ "title": string, "category": string, "estimated_minutes": number, "suggested_date_offset": number }],
  "daily_motivation": { "YYYY-MM-DD": string }
}
`;

  for (let i = 0; i <= retries; i++) {
    try {
      const response = await fetch("https://api.deepseek.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
          temperature: 0.2, // lower = more structured output
          // Remove response_format unless you confirmed DeepSeek supports it reliably
        }),
      });

      const bodyText = await response.text();

      if (!response.ok) {
        console.error(`DeepSeek API Error (Attempt ${i})`, response.status, bodyText);
        throw new Error(`DeepSeek API Error: ${response.status}`);
      }

      const data = JSON.parse(bodyText);

      const content = data?.choices?.[0]?.message?.content;
      if (!content) {
        console.error("DeepSeek returned no content:", data);
        throw new Error("DeepSeek returned no content.");
      }

      return extractJson(content);
    } catch (e) {
      console.error(`Attempt ${i} failed:`, e);
      if (i === retries) throw e;
    }
  }
}
