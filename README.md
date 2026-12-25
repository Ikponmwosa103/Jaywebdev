# JayWebDev Portfolio

Static portfolio website hosted on Netlify.

## Site structure

- `index.html` — homepage and portfolio introduction.
- `About.html` — background, skills and profile.
- `services.html` — development services and selected projects.
- `opportunities.html` — availability for suitable fully remote developer internships and junior opportunities.
- `contact.html` — project and professional enquiries.
- `Netlify/functions/ask-ai.js` — deterministic FAQ assistant endpoint used by the homepage chatbot.

## Netlify configuration

The site publishes the repository root and configures Netlify Functions from
`Netlify/functions` (capital N), matching the existing repository path.

The portfolio chatbot currently uses predefined FAQ and keyword matching. It
does not require a Gemini API key. Keep this documentation aligned with the
implementation if the chatbot provider changes in a future update.

## Local checks

Install dependencies and run the repository tests:

```sh
npm install
npm test
```

For browser checks, install Chromium and run:

```sh
npx playwright install chromium
npm run test:e2e
```

The browser tests are useful for responsive layouts, navigation and chatbot
interaction. A passing local test suite does not by itself confirm that the
Netlify production deployment is healthy or that search engines have indexed
the site.

## SEO maintenance

- Keep each indexable page's title, description and canonical URL unique.
- Add new public pages to `sitemap.xml` and link to them from relevant pages.
- Use accurate, useful page content; do not add employer-style `JobPosting`
  structured data to pages describing a job seeker's availability.
- Verify the live sitemap, robots file, mobile experience and structured data
  after deployment. Use Google Search Console to request indexing and review
  coverage; indexing and ranking are not guaranteed.


## Search and content pages

The portfolio includes focused pages for web development, software development and AI integration, plus case studies for ContentFlow AI and DE EXCLUSIVE. Keep page titles, descriptions, canonical URLs, internal links and the XML sitemap aligned when adding or renaming public pages. The opportunities page describes a candidate's availability; it is not a job vacancy and must not use JobPosting structured data.

Before publishing, validate structured data, crawl all internal links, check mobile layouts and run a performance audit. Submit the sitemap in Google Search Console after the production deployment is confirmed. Search visibility and indexing are not guaranteed by metadata alone.
