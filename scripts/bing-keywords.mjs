#!/usr/bin/env node
/**
 * Bing keyword research for the calorie pages (Bing Webmaster API: GetRelatedKeywords).
 *
 *   node scripts/bing-keywords.mjs [N=150]
 *
 * Seeds "{food} nutrition" for the N most-searched foods that have a page (data/demand.json), pulls Bing's related
 * queries with their impressions (last 8 weeks, US, en-US), keeps the nutrition ones (calories, protein, carbs…;
 * related keywords are mostly recipes otherwise) and writes seo/bing-keywords.md:
 *   1. query patterns: every query with the food replaced by {food}, summed over all foods ("how many calories in {food}")
 *   2. per food: the top related queries (wording for titles, H2s and FAQ questions)
 *   3. demand with no page: related queries about foods the site has no page for
 * Raw responses go to research/bing/ (git-ignored). The key comes from the `apikey` env var and is never printed.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";

const KEY = (process.env.apikey || process.env.BING_WEBMASTER_API_KEY || "").trim();
if (!KEY) { console.log("[bing-keywords] no key: set apikey"); process.exit(2); }
const N = +(process.argv[2] ?? 150);
const STATIC = ".vercel/output/static/calories";
if (!existsSync(STATIC)) { console.log("[bing-keywords] run npm run build first"); process.exit(2); }
const built = new Set(readdirSync(STATIC));
const demand = JSON.parse(readFileSync("data/demand.json", "utf8")).foods;
const seeds = Object.entries(demand).filter(([s, d]) => built.has(s) && d.phrase).sort((a, b) => b[1].v - a[1].v).slice(0, N);

const end = new Date(); const start = new Date(end - 56 * 864e5);
const iso = (d) => d.toISOString().slice(0, 10) + "T00:00:00";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync("research/bing", { recursive: true });

async function related(q) {
  const url = `https://ssl.bing.com/webmaster/api.svc/json/GetRelatedKeywords?q=${encodeURIComponent(q)}&country=us&language=en-US&startDate=${iso(start)}&endDate=${iso(end)}&apikey=${encodeURIComponent(KEY)}`;
  for (let t = 0; t < 3; t++) {
    try { const r = await fetch(url); if (r.ok) return (JSON.parse(await r.text()).d ?? []).map((x) => ({ q: x.Query.toLowerCase(), imp: x.Impressions || 0 })); } catch {}
    await sleep(1500 * (t + 1));
  }
  return null;
}

const NUTRI = /calor|kcal|nutrition|nutrient|protein|carb|sugar|\bfat\b|fiber|fibre|keto|sodium|macro|vitamin|healthy|serving|per 100|grams? of/;
const rows = []; // { slug, phrase, q, imp }
let failed = 0;
for (const [slug, d] of seeds) {
  const res = await related(`${d.phrase} nutrition`);
  if (!res) { failed++; continue; }
  writeFileSync(`research/bing/${slug}.json`, JSON.stringify(res));
  // "calories in a banana" comes back for every seed: keep only queries that name this food.
  const head = d.phrase.toLowerCase().split(" ").filter((w) => w.length > 2 && !/^(mcdonalds?|wendys?|piece|medium|large|small|costco)$/.test(w)).at(-1)?.replace(/(e?s)$/, "") ?? "";
  for (const x of res) if (NUTRI.test(x.q) && head && x.q.includes(head)) rows.push({ slug, phrase: d.phrase, q: x.q, imp: x.imp });
  process.stdout.write(".");
  await sleep(250);
}
console.log(`\n[bing-keywords] ${seeds.length - failed}/${seeds.length} seeds, ${rows.length} related queries`);

/* 1. patterns: replace the food phrase (and its plural / singular) with {food}; numbers with {n} */
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const pat = new Map();
const seen = new Set();
for (const r of rows) {
  if (seen.has(r.q)) continue; // the same query can come back for two seeds
  const p = r.phrase.toLowerCase().replace(/s$/, "");
  const re = new RegExp(`\\b(an? )?${esc(p)}(e?s)?\\b`);
  if (!re.test(r.q)) continue;
  seen.add(r.q);
  const t = r.q.replace(re, "{food}").replace(/\b\d+(\.\d+)?\b/g, "{n}").replace(/\s+/g, " ").trim();
  const e = pat.get(t) ?? { imp: 0, foods: 0, ex: r.q };
  e.imp += r.imp; e.foods++; pat.set(t, e);
}
const patterns = [...pat].filter(([, e]) => e.foods >= 3).sort((a, b) => b[1].imp - a[1].imp).slice(0, 60);

/* 2. per food */
const by = new Map();
for (const r of rows) (by.get(r.slug) ?? by.set(r.slug, []).get(r.slug)).push(r);

/* 3. related queries that name no food we have a page for */
const phrases = new Set(Object.entries(demand).filter(([s]) => built.has(s)).map(([, d]) => (d.phrase ?? "").toLowerCase()).filter(Boolean));
const orphan = new Map();
for (const r of rows) {
  if ([...phrases].some((p) => p.length > 2 && r.q.includes(p.replace(/s$/, "")))) continue;
  if (!NUTRI.test(r.q)) continue;
  orphan.set(r.q, Math.max(orphan.get(r.q) ?? 0, r.imp));
}
const gaps = [...orphan].sort((a, b) => b[1] - a[1]).slice(0, 80);

const md = [
  `# Bing keyword research: calorie pages`,
  ``,
  `Generated ${new Date().toISOString().slice(0, 10)} by \`scripts/bing-keywords.mjs\` (Bing Webmaster API, GetRelatedKeywords, US, ${iso(start).slice(0, 10)} → ${iso(end).slice(0, 10)}).`,
  `Seeds: "{food} nutrition" for the ${seeds.length} most-searched foods with a page. Impressions are Bing's over those 8 weeks.`,
  ``,
  `## 1. Query patterns (summed over all foods, seen for 3+ foods)`,
  ``,
  `| Pattern | Bing impressions | Foods | Example |`,
  `|---|---:|---:|---|`,
  ...patterns.map(([t, e]) => `| ${t} | ${e.imp.toLocaleString("en-US")} | ${e.foods} | ${e.ex} |`),
  ``,
  `## 2. Top related queries per food`,
  ``,
  ...seeds.filter(([s]) => by.has(s)).map(([s, d]) => `- **/calories/${s}/** (${d.phrase}): ${by.get(s).sort((a, b) => b.imp - a.imp).slice(0, 8).map((r) => `${r.q} (${r.imp})`).join(" · ")}`),
  ``,
  `## 3. Related queries about foods with no page`,
  ``,
  `| Query | Bing impressions |`,
  `|---|---:|`,
  ...gaps.map(([q, i]) => `| ${q} | ${i.toLocaleString("en-US")} |`),
  ``,
].join("\n");
writeFileSync("seo/bing-keywords.md", md);
console.log("[bing-keywords] wrote seo/bing-keywords.md");
