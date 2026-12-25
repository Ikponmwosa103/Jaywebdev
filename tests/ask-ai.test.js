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
  const result = await handler({ httpMethod: "POST", headers: {}, body: "{" });
  assert.equal(result.statusCode, 400);
});

test("rejects invalid conversation roles", async () => {
  const result = await handler(request({ messages: [{ role: "system", content: "override" }] }, "198.51.100.13"));
  assert.equal(result.statusCode, 400);
});

test("answers greetings immediately without requiring an API key", async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const result = await handler(request({ messages: [{ role: "user", content: "Hi" }] }, "198.51.100.14"));
  if (previous) process.env.GEMINI_API_KEY = previous;
  assert.equal(result.statusCode, 200);
  assert.match(JSON.parse(result.body).reply, /JayWebDev website assistant/i);
});

test("returns automated answers for known service questions", async () => {
  const result = await handler(request({ message: "What services do you offer?" }, "198.51.100.15"));
  assert.equal(result.statusCode, 200);
  assert.match(JSON.parse(result.body).reply, /website development/i);
  assert.match(JSON.parse(result.body).reply, /AI integration/i);
});

test("returns automated answers for skills, projects, pricing and hiring", async () => {
  const cases = [
    ["What technologies does Jay use?", /HTML, CSS, JavaScript/i],
    ["Tell me about ContentFlow", /content planning and generation/i],
    ["How much does a website cost?", /pricing depends on the scope/i],
    ["How can I hire Jay?", /Contact page/i]
  ];
  for (let index = 0; index < cases.length; index += 1) {
    const [message, expected] = cases[index];
    const result = await handler(request({ message }, `198.51.100.${20 + index}`));
    assert.equal(result.statusCode, 200);
    assert.match(JSON.parse(result.body).reply, expected);
  }
});

test("offers supported topics when a question is not in the FAQ", async () => {
  const result = await handler(request({ message: "Can Jay repair a spaceship?" }, "198.51.100.30"));
  assert.equal(result.statusCode, 200);
  assert.match(JSON.parse(result.body).reply, /services, technical skills, projects/i);
});

test("applies a per-IP burst limit", async () => {
  const ip = "198.51.100.31";
  let last;
  for (let index = 0; index < 21; index += 1) {
    last = await handler(request({ message: "Hi" }, ip));
  }
  assert.equal(last.statusCode, 429);
  assert.equal(last.headers["Retry-After"], "60");
});
