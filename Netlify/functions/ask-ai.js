export async function handler(event) {
  const json = (statusCode, payload) => ({
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    },
    body: JSON.stringify(payload)
  });

  if (event.httpMethod !== "POST") {
    return {
      ...json(405, { error: "Method not allowed." }),
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Allow": "POST"
      }
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "Request body must be valid JSON." });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return json(400, { error: "Please enter a message." });
  if (message.length > 4000) {
    return json(413, { error: "Message is too long. Keep it under 4,000 characters." });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return json(503, { error: "AI service is not configured." });

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: message }],
        max_tokens: 700
      })
    });

    if (!response.ok) {
      return json(502, { error: "The AI service is temporarily unavailable. Please try again later." });
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      return json(502, { error: "The AI service returned an invalid response." });
    }

    return json(200, { reply: reply.trim() });
  } catch {
    return json(502, { error: "Unable to reach the AI service. Please try again later." });
  }
}
