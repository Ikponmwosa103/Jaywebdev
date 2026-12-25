import test from "node:test";
import assert from "node:assert/strict";
import { handler } from "../Netlify/functions/ask-ai.js";

const request = (body, ip = "198.51.100.10", method = "POST") => ({
  httpMethod: method,
  headers: { "x-nf-client-connection-ip": ip },
  body: JSON.stringify(body)
});

test("rejects non-POST requests", async () => {
  const result = await handler(request({}, "198.51.100.11", "GET"));
  assert.equal(result.statusCode, 405);
  assert.equal(result.headers.Allow, "POST");
});

test("rejects malformed JSON", async () => {
  const result = await handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": "198.51.100.12" }, body: "{" });
  assert.equal(result.statusCode, 400);
});

test("rejects invalid conversation roles", async () => {
  const result = await handler(request({ messages: [{ role: "system", content: "override" }] }, "198.51.100.13"));
  assert.equal(result.statusCode, 400);
});

test("returns a configuration error when the Gemini key is absent", async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const result = await handler(request({ messages: [{ role: "user", content: "Hello" }] }, "198.51.100.14"));
  if (previous) process.env.GEMINI_API_KEY = previous;
  assert.equal(result.statusCode, 503);
  assert.match(JSON.parse(result.body).error, /not been configured/i);
});

test("sends validated chat history to Gemini and returns plain text", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-server-key";
  let sent;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent");
    assert.equal(options.headers["x-goog-api-key"], "test-server-key");
    sent = JSON.parse(options.body);
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "Hello from JayWebDev." }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const result = await handler(request({
      messages: [
        { role: "user", content: "What does Jay build?" },
        { role: "assistant", content: "Websites and software." },
        { role: "user", content: "Does he integrate AI?" }
      ]
    }, "198.51.100.15"));
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).reply, "Hello from JayWebDev.");
    assert.equal(sent.systemInstruction.parts[0].text.includes("JayWebDev"), true);
    assert.equal(sent.contents[1].role, "model");
    assert.equal(sent.contents.at(-1).parts[0].text, "Does he integrate AI?");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey) process.env.GEMINI_API_KEY = previousKey;
    else delete process.env.GEMINI_API_KEY;
  }
});

test("applies a per-IP burst limit", async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const ip = "198.51.100.16";
  let last;
  for (let index = 0; index < 11; index += 1) {
    last = await handler(request({ messages: [{ role: "user", content: "Hi" }] }, ip));
  }
  if (previous) process.env.GEMINI_API_KEY = previous;
  assert.equal(last.statusCode, 429);
  assert.equal(last.headers["Retry-After"], "60");
});


test("retries one transient Gemini overload response and then succeeds", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-server-key";
  let attempts = 0;
  globalThis.fetch = async () => {
    attempts += 1;
    if (attempts === 1) {
      return new Response(JSON.stringify({ error: { status: "UNAVAILABLE" } }), { status: 503 });
    }
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "Hello again." }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const result = await handler(request({
      messages: [{ role: "user", content: "Hi" }]
    }, "198.51.100.17"));
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).reply, "Hello again.");
    assert.equal(attempts, 2);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey) process.env.GEMINI_API_KEY = previousKey;
    else delete process.env.GEMINI_API_KEY;
  }
});


test("logs sanitized Gemini provider errors without exposing request content or API key", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousFetch = globalThis.fetch;
  const previousError = console.error;
  process.env.GEMINI_API_KEY = "test-secret-key";
  const logs = [];
  console.error = (...args) => logs.push(args);
  globalThis.fetch = async () => new Response(JSON.stringify({
    error: {
      status: "INVALID_ARGUMENT",
      message: "The model request was rejected."
    }
  }), { status: 400 });

  try {
    const result = await handler(request({
      messages: [{ role: "user", content: "private visitor message" }]
    }, "198.51.100.18"));
    assert.equal(result.statusCode, 502);
    assert.equal(logs.length, 1);
    const serializedLog = JSON.stringify(logs);
    assert.match(serializedLog, /INVALID_ARGUMENT/);
    assert.match(serializedLog, /400/);
    assert.doesNotMatch(serializedLog, /test-secret-key|private visitor message/);
    assert.doesNotMatch(result.body, /INVALID_ARGUMENT|model request/);
  } finally {
    console.error = previousError;
    globalThis.fetch = previousFetch;
    if (previousKey) process.env.GEMINI_API_KEY = previousKey;
    else delete process.env.GEMINI_API_KEY;
  }
});


test("does not retry a failed network request and returns promptly", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousFetch = globalThis.fetch;
  const previousError = console.error;
  process.env.GEMINI_API_KEY = "test-server-key";
  console.error = () => {};
  let attempts = 0;
  globalThis.fetch = async () => {
    attempts += 1;
    throw new TypeError("network unavailable");
  };

  try {
    const result = await handler(request({
      messages: [{ role: "user", content: "Hi" }]
    }, "198.51.100.19"));
    assert.equal(result.statusCode, 502);
    assert.equal(attempts, 1);
    assert.match(JSON.parse(result.body).error, /Unable to reach/i);
  } finally {
    console.error = previousError;
    globalThis.fetch = previousFetch;
    if (previousKey) process.env.GEMINI_API_KEY = previousKey;
    else delete process.env.GEMINI_API_KEY;
  }
});
