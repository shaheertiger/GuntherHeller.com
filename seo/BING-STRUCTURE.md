# Bing article structure and interlinking (1 Dec 2026)

Copied from the pages that earn thehonestreviewers.com's Bing clicks (32,485 clicks; full study in that repo's
`docs/BING-PLAYBOOK.md`). About 97% of that site's search traffic comes from Bing's index: Bing, DuckDuckGo, Yahoo
and Ecosia. Only the rules that fit a nutrition-data site are applied here. The honesty rules stay the same: every
number is computed from USDA or chain data, and no testing claims are made.

| Rule (winning pages) | Here | Where |
|---|---|---|
| **T. The answer goes in the title** ("Generac Generator Cost in 2026: $6,500–$13,000") | `How Many Calories Are in an Egg? 72 Calories per 1 Large Egg`; if that is too long, `… ? (563 Calories)`, then `{Name} Calories: {N}`. The H1 stays the bare question. At most 65 characters. | `answerTitle()` in `src/lib/nutrition.ts` |
| Intro answers right away with numbers | Unchanged: the lead sentence gives the serving, calories and macros | both templates |
| **Pillar linked in the first 200 words**, anchored on its keyword | "… one of the 42 foods in our guide to [calories in dairy & eggs]" (restaurant items link `[McDonald's calories]`) | `pillarOf()` in `src/lib/cluster.ts` |
| **6–12 contextual body links**, anchor = the target's keyword | "Closest in calories per 100 g: [calories in X] (134), …", plus links in Related Guides and The Bottom Line | `siblingsOf()`, `foodAnchor()` |
| **Numbered H2s** (`1. 2. 3.`), "In This Guide" table of contents | Content H2s are numbered, and so is the TOC. The closing blocks are not numbered. | `NutritionPage.astro`, `DeepPage.astro` |
| FAQ with 6–12 questions + `FAQPage` | Up to 8 questions, each answered from the food's own numbers (adds per 100 g, sugar, sodium, "more calories than X?") | `NutritionPage.astro` |
| **"Everything Else About {topic}"** block | Up to 20 sibling pages of the same category or chain, closest in calories. A small cluster is topped up under "Similar Foods from Other Groups", ranked by topic (USDA similar records, shared name words, macro profile). | `siblingsOf()` |
| **Related Guides** | Every nutrient ranking the food is really on, with its position ("foods high in vitamin D (#11 of 100)") | `rankingLinks()` |
| **The Bottom Line** | Calories, macro split and 3 close swaps from the same cluster, plus the pillar | both templates |
| **30–60 internal links** per page | Calorie pages: minimum 33, median 36 unique internal links inside the article (was 8) | `scripts/check-build.mjs` |
| Hubs list every page of the cluster + `ItemList` | Already true: `/food/{category}/`, `/food/high-*-foods/`, `/restaurants/{chain}/` | `HubList.astro` |

## Build gate

`npm run build` now fails if a `/calories/` page has fewer than 25 unique internal links in the article, fewer than 6
internal links inside sentences, no hub link in its first 200 words, or un-numbered H2s. It also prints the
titles that are too long to carry the answer. 80 restaurant items have names that are already too long, some
of them with allergen text such as "U Egg Milk Soy Wheat"; fix those names in `data/` and they get the answer too.

## Not applied, and why

- **The year in the title**: USDA values do not change by year, so "in 2026" would be a false freshness signal.
- **"Common mistakes" sections**: the same paragraph on 1,075 pages would be boilerplate, the kind of scaled
  content suspected in the November drop (`seo/recovery-2026-11.md`).
- **IndexNow ping after deploy**: the recovery plan still says not to mass-submit. The sitemap `lastmod` tells
  Bing what changed.
