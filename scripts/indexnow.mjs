#!/usr/bin/env node
/**
 * Submits URLs to IndexNow (Bing, Yandex, Naver, Seznam, Yep share submissions).
 *   npm run indexnow              # every URL in the built sitemaps (run after deploy)
 *   npm run indexnow -- /es/ /how-long-does-eggs-last/   # specific paths
 *   npm run indexnow -- --urls-file docs/indexnow-removed-2026-12-03.txt   # the paths/URLs listed in a file
 *   npm run indexnow -- --removed-since <sha>   # URLs removed since <sha> (run after that deploy is live)
 *   add --dry-run to list the URLs without submitting
 * The key file public/3bd059f3c9c14a02d8bc66cb837d6ea2.txt must be live at https://www.guntherheller.com/3bd059f3c9c14a02d8bc66cb837d6ea2.txt first.
 * Google does not use IndexNow: submit https://www.guntherheller.com/sitemap.xml in Search Console.
 *
 * Removed URLs (Dec 3, 2026: Bing Webmaster asked to "Notify IndexNow of dead links"): a removed page now answers
 * 301/410 and is never in the sitemap again, so Bing keeps recrawling it until it is told. --removed-since submits
 * the /calories/ pages of foods dropped from data/proven.json or data/restaurant-foods.json, the old URLs added to
 * data/old-redirects.json, new vercel.json redirect sources and deleted page files, each checked live (301/308/404/410).
 */
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
const HOST = "www.guntherheller.com";
const KEY = "3bd059f3c9c14a02d8bc66cb837d6ea2";
const DIST = new URL("../dist/", import.meta.url);
const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const file = valueOf("--urls-file");
const since = valueOf("--removed-since");
const abs = (p) => (p.startsWith("http") ? p : `https://${HOST}${p}`);
let urls = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--urls-file" && args[i - 1] !== "--removed-since").map(abs);

if (file) {
  for (const l of readFileSync(file, "utf8").split("\n")) if (/^(\/|https:\/\/www\.guntherheller\.com\/)/.test(l.trim())) urls.push(abs(l.trim()));
} else if (since) {
  const git = (c) => execSync(c, { encoding: "utf8", maxBuffer: 256 << 20, stdio: ["ignore", "pipe", "ignore"] });
  const json = (rev, f) => { try { return JSON.parse(git(`git show ${rev}:${f}`)); } catch { return null; } };
  const removed = new Set();
  // Foods that lost their /calories/ page.
  const slugs = (j) => new Set(j ? Object.keys(j.foods ?? j) : []);
  for (const f of ["data/proven.json", "data/restaurant-foods.json"]) {
    const now = slugs(json("HEAD", f));
    for (const s of slugs(json(since, f))) if (!now.has(s) && /^[a-z0-9-]+$/.test(s)) removed.add(`/calories/${s}/`);
  }
  // New old-URL redirects and vercel.json redirect sources.
  const before = json(since, "data/old-redirects.json") ?? {};
  for (const k of Object.keys(json("HEAD", "data/old-redirects.json") ?? {})) if (!(k in before)) removed.add(k);
  const sources = (j) => new Set((j?.redirects ?? []).map((r) => r.source).filter((s) => /^\/[^:*()]*$/.test(s)));
  const oldSources = sources(json(since, "vercel.json"));
  for (const s of sources(json("HEAD", "vercel.json"))) if (!oldSources.has(s)) removed.add(s);
  // Deleted static pages (dynamic [param] routes are covered by the data files above).
  for (const l of git(`git diff --name-status ${since} HEAD -- src/pages`).split("\n")) {
    const m = l.match(/^D\s+src\/pages\/([^\[\]]+?)(?:\/index)?\.(astro|md|mdx)$/);
    if (m) removed.add(`/${m[1]}/`);
  }
  // Only submit what is really dead now (a 200 is a live page, not a removed one).
  const checked = await Promise.all([...removed].map(async (p) => {
    const r = await fetch(abs(p), { method: "HEAD", redirect: "manual" }).catch(() => null);
    return r && [301, 302, 307, 308, 404, 410].includes(r.status) ? abs(p) : null;
  }));
  urls.push(...checked.filter(Boolean));
  console.log(`${removed.size} URL(s) removed since ${since.slice(0, 7)}, ${urls.length} dead on the live site`);
} else if (!urls.length) {
  const idx = readFileSync(new URL("sitemap.xml", DIST), "utf8");
  for (const [, loc] of idx.matchAll(/<loc>https:\/\/www\.guntherheller\.com\/([^<]+)<\/loc>/g)) {
    const xml = readFileSync(new URL(loc, DIST), "utf8");
    for (const [, u] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(u);
  }
}
urls = [...new Set(urls)];
if (dry) {
  urls.forEach((u) => console.log(`  ${u}`));
  console.log(`IndexNow dry run: ${urls.length} URLs`);
  process.exit(0);
}
if (!urls.length) { console.log("IndexNow: no URLs to submit."); process.exit(0); }
for (let i = 0; i < urls.length; i += 10000) {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls.slice(i, i + 10000) }),
  });
  console.log(`IndexNow: ${Math.min(10000, urls.length - i)} URLs → HTTP ${res.status}`);
  if (res.status !== 200 && res.status !== 202) process.exitCode = 1;
}
