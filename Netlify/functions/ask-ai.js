const requestBuckets = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 4_000;
const MAX_TOTAL_LENGTH = 8_000;

const FAQ = [
  {
    patterns: [/\\b(hi|hello|hey|good morning|good afternoon|good evening)\\b/i],
    reply: "Hi! I'm the JayWebDev website assistant. I can answer questions about Jay's services, skills, projects, and how to get in touch."
  },
  {
    patterns: [/\\b(what services|services|what do you offer|what can jay do|offerings)\\b/i],
    reply: "JayWebDev offers website development, responsive web design, full-stack web applications, custom software development, AI integration, UI/UX design, and automation."
  },
  {
    patterns: [/\\b(skills|technologies|tech stack|programming languages|what can jay code)\\b/i],
    reply: "Jay works with HTML, CSS, JavaScript, React, Next.js, PHP, Python, and MySQL, alongside modern tools for web and software development."
  },
  {
    patterns: [/\\b(projects|portfolio|previous work|work examples|what has jay built)\\b/i],
    reply: "You can explore Jay's work in the Projects section of this portfolio. Featured work includes ContentFlow AI, a content workflow platform, and other web development projects. Visit the portfolio to see the available project details."
  },
  {
    patterns: [/\\b(contentflow|content flow)\\b/i],
    reply: "ContentFlow AI is a content planning and generation platform. It helps users organise content workflows and uses Google Gemini for AI-assisted content generation."
  },
  {
    patterns: [/\\b(experience|years of experience|background|about jay)\\b/i],
    reply: "Jay is a full-stack developer and AI engineer with experience building web applications across frontend and backend technologies. Visit the About page for more information."
  },
  {
    patterns: [/\\b(price|pricing|cost|how much|quote|budget)\\b/i],
    reply: "Project pricing depends on the scope and requirements. Use the Contact page to describe what you need and request a quote."
  },
  {
    patterns: [/\\b(hire|work with jay|book|booking|start a project|contact|reach jay)\\b/i],
    reply: "You can contact Jay through the Contact page on this website or use the Book a Call option to discuss your project."
  },
  {
    patterns: [/\\b(location|where is jay|based)\\b/i],
    reply: "Jay is based in Nigeria and can be contacted through the Contact page on this website."
  },
  {
    patterns: [/\\b(availability|available|when can jay start)\\b/i],
    reply: "For current availability, please contact Jay directly through the Contact page."
  },
  {
    patterns: [/\\b(thank you|thanks)\\b/i],
    reply: "You're welcome! If you have another question about JayWebDev, feel free to ask."
  }
];

function json(statusCode, payload, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    },
    body: JSON.stringify(payload)
  };
}

function isRateLimited(ip) {
  const now = Date.now();
  const current = requestBuckets.get(ip);
  if (!current || now - current.startedAt >= WINDOW_MS) {
    requestBuckets.set(ip, { startedAt: now, count: 1 });
    if (requestBuckets.size > 2_000) {
      for (const [key, bucket] of requestBuckets) {
        if (now - bucket.startedAt >= WINDOW_MS) requestBuckets.delete(key);
      }
    }
    return false;
  }
  current.count += 1;
  return current.count > MAX_REQUESTS_PER_WINDOW;
}

function getAutomatedReply(message) {
  const normalized = message.toLowerCase().replace(/[^a-z0-9\\s]/g, " ").replace(/\\s+/g, " ").trim();
  for (const item of FAQ) {
    if (item.patterns.some((pattern) => pattern.test(normalized))) return item.reply;
  }
  return "I can help with questions about Jay's services, technical skills, projects, experience, pricing, and how to get in touch. Please try asking about one of these topics or visit the Contact page for a specific enquiry.";
}

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed." }, { Allow: "POST" });
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "Request body must be valid JSON." });
  }

  const rawMessages = Array.isArray(body.messages)
    ? body.messages
    : (typeof body.message === "string" ? [{ role: "user", content: body.message }] : null);

  if (!rawMessages || rawMessages.length === 0 || rawMessages.length > MAX_MESSAGES) {
    return json(400, { error: "Send between 1 and 12 conversation messages." });
  }

  let totalLength = 0;
  const messages = [];
  for (const item of rawMessages) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
      return json(400, { error: "Conversation contains an invalid message." });
    }
    const content = item.content.trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH) {
      return json(400, { error: "Each message must contain 1 to 4,000 characters." });
    }
    totalLength += content.length;
    messages.push({ role: item.role, content });
  }

  if (messages[messages.length - 1].role !== "user" || totalLength > MAX_TOTAL_LENGTH) {
    return json(400, { error: "The latest message must be from the visitor and the conversation must be shorter." });
  }

  const ip = event.headers?.["x-nf-client-connection-ip"]
    || event.headers?.["x-forwarded-for"]?.split(",")[0]?.trim()
    || "unknown";
  if (isRateLimited(ip)) {
    return json(429, { error: "You're sending messages too quickly. Please wait a minute and try again." }, { "Retry-After": "60" });
  }

  const latestQuestion = messages[messages.length - 1].content;
  return json(200, { reply: getAutomatedReply(latestQuestion) });
}
