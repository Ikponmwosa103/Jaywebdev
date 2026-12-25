import { test, expect } from "@playwright/test";

const widths = [320, 360, 375, 390, 414, 768, 1024, 1440];

test("homepage has no horizontal overflow at supported viewport widths", async ({ page }) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth
    }));
    expect(dimensions.document, `document overflow at ${width}px: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(width + 1);
    expect(dimensions.body, `body overflow at ${width}px: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(width + 1);
  }
});

test("chat panel remains inside the viewport on narrow and short screens", async ({ page }) => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 390, height: 700 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.locator("#jay-ai-toggle").click();
    const box = await page.locator("#jay-ai-chat").boundingBox();
    expect(box).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
    await page.locator("#jay-ai-close").click();
  }
});

test("chatbot sends the visitor message to the configured Netlify function", async ({ page }) => {
  let requestPayload;
  await page.route("**/.netlify/functions/ask-ai", async route => {
    requestPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ reply: "Jay builds websites and AI-powered applications." })
    });
  });

  await page.goto("/");
  await page.locator("#jay-ai-toggle").click();
  await page.locator("#jay-ai-input").fill("What services does Jay offer?");
  await page.locator("#jay-ai-send").click();

  await expect(page.locator(".jay-ai-bot").last()).toHaveText("Jay builds websites and AI-powered applications.");
  expect(requestPayload.messages.at(-1)).toEqual({ role: "user", content: "What services does Jay offer?" });
});

test("chatbot displays a useful message when the function is unavailable", async ({ page }) => {
  await page.route("**/.netlify/functions/ask-ai", route => route.fulfill({
    status: 503,
    contentType: "application/json",
    body: JSON.stringify({ error: "The AI assistant has not been configured yet. Please use the Contact page instead." })
  }));

  await page.goto("/");
  await page.locator("#jay-ai-toggle").click();
  await page.locator("#jay-ai-input").fill("Hello");
  await page.locator("#jay-ai-send").click();
  await expect(page.locator(".jay-ai-bot").last()).toContainText("not been configured");
});

test("mobile navigation opens and closes accessibly", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const menu = page.locator(".menu-btn");
  const nav = page.locator("nav");
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(nav).toHaveClass(/active/);
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await menu.click();
  await expect(nav).not.toHaveClass(/active/);
  await expect(menu).toHaveAttribute("aria-expanded", "false");
});
