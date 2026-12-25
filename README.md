# JayWebDev Portfolio

Static portfolio hosted on Netlify.

## Netlify AI assistant configuration

The homepage chatbot sends visitor messages to the Netlify Function at
`/.netlify/functions/ask-ai`. The function directory is configured explicitly
in `netlify.toml` as `Netlify/functions` (capital N), matching the existing
repository path.

Before deploying, add an environment variable in the Netlify site settings:

- `OPENAI_API_KEY`: a server-side OpenAI API key. Never add this key to HTML,
  JavaScript shipped to browsers, or Git.

After adding or rotating the variable, trigger a new deploy so the function
runtime receives it. The function returns a clear configuration error when
the variable is missing; it does not silently pretend canned replies are AI.

The function applies input validation, a short in-memory per-IP burst limit,
a request timeout, and a fixed assistant instruction. The in-memory limit is
best-effort only; configure provider/account usage limits and monitoring for
stronger spend protection.

## Browser QA

Install dependencies and Chromium, then run:

```sh
npm install
npx playwright install chromium
npm run test:e2e
```

The browser suite checks 320px–1440px layouts, the chat window on short mobile
screens, mobile navigation, and the chatbot's request/response handling. The
chatbot tests mock the Netlify Function; they validate frontend wiring, not
live OpenAI credentials or production API availability.
