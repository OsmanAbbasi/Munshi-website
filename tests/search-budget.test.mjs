// The admin home shows the picture search budget (Serper credits left, SerpApi this month, AI pictures
// today, the other services) with a warning at 80% of each limit; the mock preview exists only in development.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (file) => readFile(new URL(file, import.meta.url), "utf8");

test("admin home: the budget card and its 80% warnings come from the overview", async () => {
  const home = await read("../app/admin/page.tsx");
  assert.match(home, /search_budget\?: SearchBudget \| null/);
  assert.match(home, /<SearchBudgetWarnings budget=\{data\.search_budget\} \/>/);
  assert.match(home, /<SearchBudgetCard budget=\{data\.search_budget\} \/>/);
  const card = await read("../app/components/admin/SearchBudgetCard.tsx");
  for (const text of ["Serper credits left", "SerpApi this month", "AI pictures today", "Saved results used", "Days reset at midnight Pakistan time"]) assert.ok(card.includes(text), text);
  for (const key of ["serper:", "serpapi:", "cloudflare:"]) assert.ok(card.slice(card.indexOf("SEARCH_WARNINGS")).includes(key), key);
  assert.match(card, /Not available yet/);
  assert.doesNotMatch(card, /api_key|API_KEY|token/i, "no keys on the website");
});
