# Bing article structure and interlinking (1 Dec 2026)

Copied from the pages that earn thehonestreviewers.com's Bing clicks (32,485 clicks; full study in that repo's
`docs/BING-PLAYBOOK.md`). About 97% of that site's search traffic comes from Bing's index: Bing, DuckDuckGo, Yahoo
and Ecosia. Only the rules that fit a nutrition-data site are applied here. The honesty rules stay the same: every
number is computed from USDA or chain data, and no testing claims are made.

| Rule (winning pages) | Here | Where |
|---|---|---|
| **T. Keyword first, then the answer** ("Generac Generator Cost in 2026: $6,500–$13,000") | `Apple Calories and Nutrition Facts: 95 per Medium Apple`; shorter forms for long names (`… (563 Calories)`, `{Name} Calories: {N}`). The H1 stays the question "How Many Calories Are in an Apple?". At most 65 characters. Wording chosen from Bing keyword data, below. | `answerTitle()` in `src/lib/nutrition.ts` |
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

## What Bing lifts into its answers (owner's SERP screenshots, 1 Dec 2026)

Queries checked: calories in chicken nuggets, banana, Big Mac, egg, avocado, apple, kiwi, pear, peach, potato, Egg McMuffin,
egg salad sandwich, fried egg, egg fried rice, egg roll, egg without the yolk. The same shape every time:

1. **Answer box = one sentence: size + grams + calories.** "A medium apple (about 182 g) contains roughly 95 calories."
   It quotes the **medium** size, a **single piece** ("1 large fried egg: 90", "1 nugget"), or "1 cup or 200 g".
2. **Then a "Calorie Breakdown by Size" list**: `Small (149 g): 77 calories`, `Large (223 g): 116 calories`, then
   `Per 100 g: 52 calories`. Sometimes also by part or method (egg white / yolk, boiled / fried / scrambled).
3. **The meta description it quotes word for word** (nutriscan, the #1 result for nuggets and fried eggs):
   `Fried Eggs: 90 calories, 0.4 g carbs, 6.3 g protein and 7 g fat per 1 Large Fried Egg (46g).`
   Verywell adds the sizes and macro split: "One small peach (130g) provides 51 calories, 86% from carbs…".
4. **Titles that get cited**: `How Many Calories in a Banana? 105 Calories + Size Chart`, `Calories in Apple: Complete
   Nutrition Facts`, `Chicken Nuggets: Calories, Nutrition and Health Facts`, `Fried Egg Calories: By Size, Oil & Method`.
   Keyword first, a number or a "size chart / by size" hook.
5. **Related searches are all counts, sizes and macros**: "calories in 1 / 4 / 6 chicken nuggets", "1 small pear",
   "half an avocado", "how many carbs / how much protein / sugar in …", "… per 100g". These are our FAQ and H2 wording.
6. **Restaurant items: Bing trusts the chain's own number** (Big Mac 580, Egg McMuffin 310, from mcdonalds.com).
   Our McDonald's pages use USDA's lab analysis (Big Mac 563), so they lose. Follow-up: load chains from their own
   nutrition guides, as Arby's, Dunkin' and Five Guys already are.

Applied:

| Pattern | Here |
|---|---|
| Description in Bing's quoted form | `Apple: 95 calories, 25 g carbs, 0.5 g protein and 0.3 g fat per 1 medium apple (182 g). Small apple (149 g): 77. Per 100 g: 52 calories.` (≤160 characters; small and large first) — `answerDescription()` |
| Lead with the medium size | `commonServing()` prefers "medium" (single portion, ≤400 g) |
| Lead with one piece | "1 nugget", "1 chop", "1 tail" go first when the unit is the food itself and weighs 10–120 g (not a bean, not a whole pie crust); restaurant items keep their guide's order |
| Every USDA size listed | Up to 6 sizes (extra small → jumbo) in the serving table, not 3 |
| Breakdown list under the answer | "Calories by serving size" bullet list: `Small apple (149 g): 77 calories` … `Per 100 g` |

## "Good for you", "Rich in", halves and counts (1 Dec 2026)

Owner's SERP screenshots for "are cashews / bananas / grapes / apples… good for you": every result and AI Overview
citation is a medical brand (Healthline, Cleveland Clinic, WebMD, Mayo, Verywell Health). Their health claims (heart,
blood sugar, inflammation) need studies; we make none. But each AI Overview opens with a numbers-only bullet ("Rich in
nutrients: a medium banana offers 105 calories, 3 g of fiber, 422 mg potassium…"), and that we can supply.

| What | Here |
|---|---|
| FAQ "Are bananas good for you?" (first question; a section on deep pages) | `goodForYou()`: the nutrients the FDA calls high (20%+ DV) or a good source (10–19% DV), sugar, saturated fat and sodium, and the FDA "low" limits met. Judged on a real portion: 1 oz for nuts, a count for piece foods, else 1 cup, else the measure closest to 100 g |
| "Rich in …" in the description | `Avocado: 240 calories… per 1 avocado (150 g). Rich in fiber (36% DV) and copper (32% DV).` (3, 2 or 1 nutrients, whichever fits 160 characters) |
| "half avocado calories" | `½ avocado (75 g): 120 calories`: half of a 100–400 g USDA item (`"½ 1 fruit"` in `data/deep-pages.json`) |
| "10 piece chicken nuggets calories" | 4, 6, 10 and 20 of a 2–40 g piece (`4 nuggets (64 g): 196 calories`) |

check-build accepts a half or a count only when it is exactly that multiple of a USDA measure.

## Bing keyword data (1 Dec 2026)

`node scripts/bing-keywords.mjs 150` (key: the `apikey` env var, Bing Webmaster API) → `seo/bing-keywords.md`. Over Bing's
nutrition searches for our 150 most-searched foods (8 weeks):

| Pattern | Impressions | Foods | Used for |
|---|---:|---:|---|
| {food} nutrition facts | 19,351 | 53 | the title ("… Calories and Nutrition Facts") and the "{Food} Nutrition Facts" H2 |
| {food} calories | 7,962 | 32 | the title starts with "{Food} Calories" |
| calories in {food} | 7,681 | 19 | link text of every sibling link ("calories in cooked rice") |
| how many calories in {food} | 5,552 | 10 | the H1 question |
| do/does {food} have protein, protein in {food} | ~5,000 | 4–9 | FAQ "Does avocado have protein?" |
| do/does {food} have fiber, fiber in {food} | ~2,700 | 3–5 | FAQ "Do sweet potatoes have fiber?" (only with 0.5 g+ per serving) |
| is/are {food} healthy | 3,326 | 15 | not answered: it needs a health judgement, not a number |

The Webmaster key gives keyword volume and related queries, not other sites' rankings (the Bing Web Search API that
returned results was retired in 2025: 401). Top-3 comparisons need a SERP API or screenshots.

## Build gate

`npm run build` now fails if a `/calories/` page has fewer than 25 unique internal links in the article, fewer than 6
internal links inside sentences, no hub link in its first 200 words of body text (the jump list is not counted), or un-numbered H2s. It also prints the
titles that are too long to carry the answer. 80 restaurant items have names that are already too long, some
of them with allergen text such as "U Egg Milk Soy Wheat"; fix those names in `data/` and they get the answer too.

## Not applied, and why

- **The year in the title**: USDA values do not change by year, so "in 2026" would be a false freshness signal.
- **"Common mistakes" sections**: the same paragraph on 1,075 pages would be boilerplate, the kind of scaled
  content suspected in the November drop (`seo/recovery-2026-11.md`).
- **IndexNow ping after deploy**: the recovery plan still says not to mass-submit. The sitemap `lastmod` tells
  Bing what changed.
