#!/usr/bin/env node
/**
 * Revive the old shelf-life URLs that Bing still ranks (Dec 2026).
 *
 *   node scripts/build-revived.mjs <Bing Webmaster "Keyword report" CSV> [more CSVs…]
 *
 * Bing kept showing the old food-storage pages after the Nov 2026 rebuild (positions 1–10 for "wie lange hält
 * mürbeteig im kühlschrank", "combien de temps se conserve un chapon", "does pozole go bad"…), but those URLs 301 to
 * calorie pages. This script reads Bing's keyword export (it has no page column), works out which food and language
 * each query is about, and writes data/revived.json: every old URL of that food in that language (English: each
 * question page the old site had for it). Those URLs are built again by src/pages/[slug].astro and
 * src/pages/[lang]/[slug].astro and no longer redirect (scripts/build-redirects.mjs skips them).
 *
 * Matching: food names in the query's language (data/i18n/foods.{lang}.json) and English names and keywords
 * (data/foods.json), with typo tolerance. seo/revived-overrides.json fixes the cases matching gets wrong
 * (query → "lang:food", or null for queries that are not about shelf life: calories, junk). Previously revived
 * pages are kept: a new report only adds pages.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
const files = process.argv.slice(2);
if (!files.length) { console.log("usage: node scripts/build-revived.mjs <keyword-report.csv>…"); process.exit(2); }

const LANGS = ["de", "es", "fr", "pt-br"];
const FOODS = json("data/foods.json").foods;
const I18N = Object.fromEntries(LANGS.map((l) => [l, json(`data/i18n/foods.${l}.json`)]));
const OVERRIDES = json("seo/revived-overrides.json");
const OLD = json("seo/old-urls.json");
const LEFTOUT = new Set(json("seo/leftout-pages.json"));
const prev = existsSync(new URL("data/revived.json", ROOT)) ? json("data/revived.json") : { pages: [] };

/* ---------------------------------------------------------------- read the reports */
const rows = new Map();
for (const file of files) {
  for (const line of readFileSync(file, "utf8").trim().split("\n").slice(1)) {
    const m = line.match(/^"((?:[^"]|"")*)","(\d+)","(\d+)","[^"]*","([\d.]+)"/);
    if (!m) continue;
    const q = m[1].replace(/""/g, '"');
    const r = rows.get(q) ?? { q, imp: 0, clicks: 0, pos: +m[4] };
    r.imp += +m[2]; r.clicks += +m[3]; r.pos = Math.min(r.pos, +m[4]);
    rows.set(q, r);
  }
}

/* ---------------------------------------------------------------- match a query to a food */
const norm = (s) => s.toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").trim();
const STOP = new Set(("how long does do does is are can i you the a an of in to for after before last keep good bad go goes gone off it be safe fridge refrigerator freezer frozen freeze out overnight left sit set store stay days day weeks week months month years expire expiration date best by still eat fresh unopened opened open when tell if will much many what at on with my that thats ago been since 2 3 10 1 6 ever "
  + "wie lange halt halten haltbar haltbarkeit im kuhlschrank ist sind sich kann man nach dem der die das von bei mit in den noch tage zwei aufbewahren lagern lassen offnen geoffnet frisch frische frischen eine ein ich fur zeit "
  + "cuanto cuantos cuanta tiempo dura duran durar se puede pueden guardar la el los las en de del refrigerador nevera heladera congelador frigorifico refri sin y o un una dias que va caduca despues conservan mantienen "
  + "combien temps conserver conservation se conserve conservent duree au frigo congelateur de des le la les un une peut on garder apres ouverture refrigerateur jours avant consommation "
  + "quanto quantos tempo dura duram na geladeira de do da o a e um uma dias pode congelado congelados fica freezer").split(/\s+/));
const LANGHINT = {
  de: /\b(wie|lange|haltbar|kuhlschrank|halt|haltbarkeit)\b/,
  es: /\b(cuanto|cuantos|cuantas|nevera|heladera|refrigerador|frigorifico|congelador|se pueden|duran?)\b/,
  fr: /\b(combien|conserv\w*|frigo|duree|congelateur|perime)\b/,
  "pt-br": /\b(quanto|quantos|geladeira|duram?|validade)\b/,
};
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const same = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)) && Math.abs(a.length - b.length) <= 3) || (Math.min(a.length, b.length) >= 5 && lev(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1));
const NAMES = [];
for (const f of FOODS) {
  for (const n of new Set([f.name, ...(f.keywords ?? []), ...(f.aliases ?? [])])) NAMES.push(["en", f.slug, n]);
  for (const l of LANGS) { const t = I18N[l][f.slug]; if (t) for (const n of new Set([t.n, t.q, t.o])) NAMES.push([l, f.slug, n]); }
}
const NAME_TOKENS = NAMES.map(([l, s, n]) => { const w = norm(n).split(" ").filter(Boolean); return [l, s, w.length === 1 ? w : w.filter((x) => !STOP.has(x))]; });
function match(q) {
  const k = norm(q), toks = k.split(" ").filter((w) => w && !STOP.has(w));
  const lang = Object.entries(LANGHINT).find(([, re]) => re.test(k))?.[0] ?? "en";
  let best = null;
  for (const [l, s, ft] of NAME_TOKENS) {
    if (!ft.length) continue;
    const hit = ft.filter((w) => toks.some((t) => same(t, w))).length;
    if (!hit) continue;
    const score = hit / ft.length + hit * 0.15 + (l === lang ? 0.3 : 0) - (toks.length - hit) * 0.02 + (hit === ft.length ? 0.4 : 0);
    if (!best || score > best.score) best = { score, key: `${lang}:${s}` };
  }
  return best && best.score >= 1.2 ? best.key : null;
}

/* ---------------------------------------------------------------- old URLs per food and language */
// English: the question pages the old site actually served (FoodPage, does-…-go-bad, can-you-freeze-… when FoodKeeper
// has a freezer time, …-left-out-overnight for the curated list). Other languages: one page per food.
const bySlug = new Map(FOODS.map((f) => [f.slug, f]));
const VARIANT = [[/^\/how-long-does-.+-last\/$/, "food"], [/^\/does-.+-go-bad\/$/, "bad"], [/^\/can-you-freeze-.+\/$/, "freeze"], [/^\/.+-left-out-overnight\/$/, "leftOut"]];
const urlsOf = new Map();
for (const [path, [type, food]] of Object.entries(OLD)) {
  if (type !== "food" || !bySlug.has(food)) continue;
  const lang = path.match(/^\/(es|de|fr|pt-br)\//)?.[1] ?? "en";
  const variant = lang === "en" ? VARIANT.find(([re]) => re.test(path))?.[1] : "food";
  if (!variant) continue;
  const f = bySlug.get(food);
  if (variant === "freeze" && !f.states.some((s) => s.freezer)) continue;
  if (variant === "leftOut" && !(f.perishable && LEFTOUT.has(food))) continue;
  if (lang !== "en" && !I18N[lang][food]) continue;
  const k = `${lang}:${food}`;
  urlsOf.set(k, [...(urlsOf.get(k) ?? []), { path, variant }]);
}

/* ---------------------------------------------------------------- resolve */
const pages = new Map(prev.pages.map((p) => [p.path, { ...p, keywords: [...p.keywords] }]));
const skipped = [], unmatched = [];
for (const r of rows.values()) {
  const key = r.q in OVERRIDES ? OVERRIDES[r.q] : match(r.q);
  if (key === null && r.q in OVERRIDES) { skipped.push(r.q); continue; }
  const urls = key && urlsOf.get(key);
  if (!urls) { unmatched.push(`${r.q}${key ? ` (${key}: no old page)` : ""}`); continue; }
  const [lang, food] = key.split(":");
  for (const { path, variant } of urls) {
    const p = pages.get(path) ?? { path, lang, food, variant, keywords: [] };
    const i = p.keywords.findIndex((x) => x.q === r.q);
    const kw = { q: r.q, imp: r.imp, clicks: r.clicks, pos: r.pos };
    if (i >= 0) p.keywords[i] = kw; else p.keywords.push(kw);
    pages.set(path, p);
  }
}
const order = { en: 0, de: 1, es: 2, fr: 3, "pt-br": 4 };
const list = [...pages.values()].sort((a, b) => order[a.lang] - order[b.lang] || a.path.localeCompare(b.path));
for (const p of list) p.keywords.sort((a, b) => b.imp - a.imp || a.q.localeCompare(b.q));
writeFileSync(new URL("data/revived.json", ROOT), JSON.stringify({ updated: new Date().toISOString().slice(0, 10), pages: list }, null, 1) + "\n");

const byLang = list.reduce((a, p) => ((a[p.lang] = (a[p.lang] ?? 0) + 1), a), {});
console.log(`data/revived.json: ${list.length} pages (${JSON.stringify(byLang)}), ${new Set(list.map((p) => p.lang + p.food)).size} foods; ${rows.size} queries, ${skipped.length} not about storage`);
if (unmatched.length) console.log(`no food found (add to seo/revived-overrides.json):\n  ${unmatched.join("\n  ")}`);
