/**
 * Hub-and-spoke interlinking for /calories/ pages, copied from the pages that win on Bing (seo/BING-STRUCTURE.md):
 *   - the pillar (category hub or restaurant hub) is linked in the first 200 words, anchored on its keyword
 *   - 6+ sibling pages are linked inside body sentences, anchored "calories in {food}"
 *   - "Everything Else About {cluster}" lists up to 20 more pages of the same cluster
 *   - "Related Guides" links every nutrient ranking the food really appears on
 *
 * Siblings are the pages closest in calories (per serving for restaurant items, per 100 g for foods): same chain,
 * then same category, then any everyday food. A small cluster is topped up from the rest, and the template
 * labels those as similar foods from other groups, never as part of the cluster. The top-up is ranked by topic
 * (USDA similar records, shared name words, macro profile), not by calories alone.
 */
import {
  type NFood, NFOODS, chainOf, HUB_CHAINS, chainItems, ncat, hasCatPage, nurl, lcName, kcalIn, commonServing, rankingsOf, macroSplit,
} from "./nutrition";

export type Pillar = { href: string; anchor: string; name: string; count: number };

/** The hub this page belongs to: its restaurant (if it has a hub) or its food category. */
export function pillarOf(f: NFood): Pillar | null {
  const ch = chainOf(f);
  const hub = ch ? HUB_CHAINS.find((c) => c.slug === ch.slug) : null;
  if (hub) return { href: nurl.chain(hub), anchor: `${hub.name} calories`, name: hub.name, count: chainItems(hub).length };
  const c = ncat(f.cat);
  if (hasCatPage(c.slug)) return { href: nurl.cat(c.slug), anchor: `calories in ${c.name.toLowerCase()}`, name: c.name, count: c.count };
  return null;
}

/** Keyword anchor for a food page: "calories in cooked rice". */
export const foodAnchor = (x: NFood) => `calories in ${lcName(x)}`;

export type Sibling = { food: NFood; inCluster: boolean };

/** Pages closest in calories, cluster first. Never the page itself or another page built on the same USDA record. */
export function siblingsOf(f: NFood, n: number, exclude: NFood[] = []): Sibling[] {
  const ch = chainOf(f);
  const kOf = (x: NFood) => (ch ? kcalIn(x, commonServing(x).grams) : x.v.kcal);
  const mine = kOf(f);
  const skip = new Set([f.slug, ...exclude.map((x) => x.slug)]);
  const ids = new Set([f.id, ...exclude.map((x) => x.id)]);
  const near = (xs: NFood[]) => [...xs].sort((a, b) => Math.abs(kOf(a) - mine) - Math.abs(kOf(b) - mine) || a.name.localeCompare(b.name));
  // Outside the cluster, calories alone pair oatmeal with salami. Rank by topic instead: USDA's own similar
  // records, then shared name words, then macro profile (share of calories from carbs/fat/protein) and calories.
  const words = (x: NFood) => new Set(x.name.toLowerCase().match(/[a-z]{4,}/g) ?? []);
  const myWords = words(f), mySplit = macroSplit(f), simSet = new Set(f.sim);
  const dist = (x: NFood) => {
    const m = macroSplit(x);
    const shared = [...words(x)].filter((w) => myWords.has(w)).length;
    return (simSet.has(x.slug) ? -1000 : 0) - shared * 100 + Math.abs(m.carbs - mySplit.carbs) + Math.abs(m.fat - mySplit.fat) + Math.abs(m.protein - mySplit.protein) + Math.abs(kOf(x) - mine) / 10;
  };
  const topical = (xs: NFood[]) => [...xs].sort((a, b) => dist(a) - dist(b) || a.name.localeCompare(b.name));
  const cluster = ch ? NFOODS.filter((x) => chainOf(x)?.slug === ch.slug) : NFOODS.filter((x) => x.cat === f.cat);
  const fill = ch ? NFOODS.filter((x) => x.cat === f.cat && chainOf(x)) : NFOODS.filter((x) => x.cat !== f.cat && !chainOf(x) && x.src !== "B");
  const out: Sibling[] = [];
  for (const [xs, inCluster] of [[near(cluster), true], [topical(fill), false]] as const) {
    for (const x of xs) {
      if (out.length >= n) break;
      if (skip.has(x.slug) || ids.has(x.id)) continue;
      skip.add(x.slug); ids.add(x.id);
      out.push({ food: x, inCluster });
    }
  }
  return out;
}

/** Nutrient rankings ("Foods High in Protein") the food is on, best position first. */
export const rankingLinks = (f: NFood) => rankingsOf(f).map(({ r, pos }) => ({ href: nurl.rank(r), anchor: r.h1.charAt(0).toLowerCase() + r.h1.slice(1), title: r.title, pos }));
