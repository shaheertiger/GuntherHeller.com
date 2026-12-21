/**
 * Revived shelf-life pages (Dec 2026): the old food-storage URLs Bing still ranks, listed in data/revived.json
 * (scripts/build-revived.mjs). Same URLs, same questions and the same FoodKeeper numbers as the old site, in the
 * current design. English copy comes from src/lib/content.ts; other languages from data/i18n/{lang}.json and
 * data/i18n/foods.{lang}.json, with the localisation rules of the old site (git 46bca45, src/lib/i18n.ts).
 */
import raw from "../../data/foods.json";
import REV from "../../data/revived.json";
import { type Food, type State, type Dur, isNum, days, fmt, freezerFacts, lc, does, titleCase, cap1, itThey, isAre, cellsFor, CATEGORIES } from "./data";
import {
  groupOf, leftOutFor, freezeVerdict, freezeStepsFor, datesFor, storeTipsFor, signsFor, headline, thawVariantFor, methodsFor,
  moldRuleFor, badScenariosFor, variantFaq, variantTitle, variantDescription, foodTitle, foodDescription, quoteFor, faqFor, modifierQA,
} from "./content";
import { pageForStorage, nurl } from "./nutrition";
import { SITE } from "./site";

export type Lang = "en" | "de" | "es" | "fr" | "pt-br";
export type Variant = "food" | "bad" | "freeze" | "leftOut";
export type Keyword = { q: string; imp: number; clicks: number; pos: number };
export type RevivedPage = { path: string; lang: Lang; food: string; variant: Variant; keywords: Keyword[] };

export const REVIVED = (REV as { updated: string; pages: RevivedPage[] }).pages;
export const REVIVED_UPDATED = (REV as { updated: string }).updated;
export const HUB = "/food-storage/";
const ALL = new Map((raw.foods as unknown as Food[]).map((f) => [f.slug, f]));
export const foodOf = (p: RevivedPage) => ALL.get(p.food)!;
const byPath = new Map(REVIVED.map((p) => [p.path, p]));
export const revivedAt = (path: string) => byPath.get(path);
const pagesOf = (lang: Lang, food: string) => REVIVED.filter((p) => p.lang === lang && p.food === food);

/** The calorie page for this storage food, when one is built. */
export const nutritionHref = (f: Food) => { const n = pageForStorage(f.slug); return n ? nurl.food(n) : null; };

/* ---------------------------------------------------------------- languages */
type Strings = any; // shape of data/i18n/de.json
type FoodT = { n: string; q: string; o: string; p: boolean; s: string };
const files = import.meta.glob<Strings>("../../data/i18n/*.json", { eager: true, import: "default" });
const file = (n: string) => files[`../../data/i18n/${n}.json`];
export type Locale = { code: Exclude<Lang, "en">; s: Strings; foods: Record<string, FoodT> };
export const LOCALES = Object.fromEntries((["de", "es", "fr", "pt-br"] as const).map((code) => [code, { code, s: file(code), foods: file(`foods.${code}`) }])) as Record<Exclude<Lang, "en">, Locale>;

/** Labels the old string files did not have (links into the English site). */
export const EXTRA: Record<Lang, { hub: string; nutrition: string; crumb: string; updated: string; source: string; also: string }> = {
  en: { hub: "All food storage guides", nutrition: "{n} calories and nutrition facts", crumb: "Food storage", updated: "Updated {date}", source: "Storage times: USDA FoodKeeper (FSIS), checked {date}.", also: "More about {n}" },
  de: { hub: "Alle Haltbarkeits-Ratgeber", nutrition: "Kalorien und Nährwerte: {n} (Englisch)", crumb: "Haltbarkeit", updated: "Aktualisiert im {date}", source: "Haltbarkeit laut USDA FoodKeeper (FSIS), geprüft im {date}.", also: "Mehr über {n}" },
  es: { hub: "Todas las guías de conservación", nutrition: "Calorías y nutrientes: {n} (en inglés)", crumb: "Conservación", updated: "Actualizado en {date}", source: "Tiempos de conservación: USDA FoodKeeper (FSIS), revisados en {date}.", also: "Más sobre {n}" },
  fr: { hub: "Tous les guides de conservation", nutrition: "Calories et valeurs nutritionnelles : {n} (en anglais)", crumb: "Conservation", updated: "Mis à jour en {date}", source: "Durées de conservation : USDA FoodKeeper (FSIS), vérifiées en {date}.", also: "En savoir plus : {n}" },
  "pt-br": { hub: "Todos os guias de conservação", nutrition: "Calorias e nutrientes: {n} (em inglês)", crumb: "Conservação", updated: "Atualizado em {date}", source: "Tempos de conservação: USDA FoodKeeper (FSIS), verificados em {date}.", also: "Mais sobre {n}" },
};
export const LANG_NAME: Record<Lang, string> = { en: "English", de: "Deutsch", es: "Español", fr: "Français", "pt-br": "Português (Brasil)" };
export const HTML_LANG: Record<Lang, string> = { en: "en", de: "de", es: "es", fr: "fr", "pt-br": "pt-BR" };
export const OG_LOCALE: Record<Lang, string> = { en: "en_US", de: "de_DE", es: "es_ES", fr: "fr_FR", "pt-br": "pt_BR" };
const INTL: Record<Lang, string> = { en: "en-US", de: "de-DE", es: "es-ES", fr: "fr-FR", "pt-br": "pt-BR" };
export const monthYear = (lang: Lang, iso: string) => new Intl.DateTimeFormat(INTL[lang], { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z"));

/** hreflang cluster: the food's revived page in each language (English: the "how long does … last" page). */
export function alternatesOf(p: RevivedPage): { lang: string; href: string }[] {
  const out = (["en", "de", "es", "fr", "pt-br"] as Lang[]).map((l) => {
    const q = pagesOf(l, p.food).find((x) => x.variant === "food");
    return q ? { lang: HTML_LANG[l], href: q.path } : null;
  }).filter((x): x is { lang: string; href: string } => !!x);
  return out.length > 1 && out.some((a) => a.href === p.path) ? out : [];
}

/* ---------------------------------------------------------------- localised copy (old src/lib/i18n.ts) */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pick = (v: string | string[], plural: boolean) => (Array.isArray(v) ? v[plural ? 1 : 0] : v);
export function fill(tpl: string, vars: Record<string, string>, ft?: FoodT): string {
  let out = tpl;
  if (ft) out = out.replace(/(^|[.!?]\s+)([¿¡]?)\{Q\}/g, (_m, a, b) => `${a}${b}${b ? ft.q : cap(ft.q)}`).replace(/\{Q\}/g, ft.q).replace(/\{q\}/g, ft.q).replace(/\{o\}/g, ft.o).replace(/\{n\}/g, ft.n);
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v);
  return cap(out);
}
export const sub = (tpl: string, vars: Record<string, string>) => Object.entries(vars).reduce((o, [k, v]) => o.split(`{${k}}`).join(v), tpl);
export const ft = (L: Locale, f: Food): FoodT => L.foods[f.slug];
const joinList = (L: Locale, parts: string[]) => (parts.length < 2 ? parts[0] ?? "" : `${parts.slice(0, -1).join(", ")} ${L.s.and} ${parts.at(-1)}`);

export function fmtL(L: Locale, d: Dur | null | undefined): string | null {
  if (!d) return null;
  if (!isNum(d)) return L.s.vals[d.text] ?? d.text;
  const u = L.s.units[d.unit.replace(/s$/, "")] as [string, string];
  const n = d.min === d.max ? `${d.min}` : `${d.min}–${d.max}`;
  return `${n} ${d.max === 1 ? u[0] : u[1]}`;
}
const STATE_LABEL: Record<string, string> = { Opened: "opened", Unopened: "unopened", Cooked: "cooked", "Dry / uncooked": "dry", Dry: "dryShort", Uncooked: "uncooked", "Freshly expressed": "fresh", Thawed: "thawed" };
export const stateLabel = (L: Locale, s: State) => (s.label ? L.s.ui[STATE_LABEL[s.label] ?? "opened"] : null);

type CellL = { value: string; note: string };
export function cellsL(L: Locale, f: Food, s: State, i: number): Record<"pantry" | "fridge" | "freezer", CellL> {
  const V = L.s.vals, N = L.s.notes;
  const perishableState = f.perishable && i === 0;
  let pantry: CellL;
  if (s.pantry) pantry = { value: fmtL(L, s.pantry)!, note: !isNum(s.pantry) && s.pantry.text === "Until ripe" ? N.ripe : N.cool };
  else if (perishableState || (f.perishable && s.key !== "unopened")) pantry = { value: V["2 hours"], note: N.hot };
  else if (s.key === "opened") pantry = { value: V.Refrigerate, note: N.onceOpened };
  else pantry = { value: V["Not recommended"], note: N.keepCold };
  let fridge: CellL;
  if (s.fridge) fridge = { value: fmtL(L, s.fridge)!, note: !isNum(s.fridge) && s.fridge.text === "Use-by date" ? N.useBy : N.fridgeTemp };
  else if (s.pantry) fridge = { value: V["Not needed"], note: N.shelfStable };
  else fridge = { value: V["Not listed"], note: N.noFigure };
  let freezer: CellL;
  if (s.freezer) freezer = isNum(s.freezer) ? { value: fmtL(L, s.freezer)!, note: N.freezerQuality } : { value: fmtL(L, s.freezer)!, note: s.freezer.text === "Not recommended" ? N.notRec : "" };
  else if (s.pantry && !s.fridge) freezer = { value: V["Not needed"], note: N.noFreeze };
  else freezer = { value: V["Not listed"], note: N.noFigure };
  return { pantry, fridge, freezer };
}

function headlineL(L: Locale, f: Food): { d: string; where: string } {
  const s = f.states[0], F = L.s.food;
  if (s.pantry && isNum(s.pantry) && (days(s.pantry) ?? 0) >= 30) return { d: fmtL(L, s.pantry)!, where: F.inPantry };
  if (s.fridge && isNum(s.fridge)) return { d: fmtL(L, s.fridge)!, where: F.inFridge };
  if (s.pantry && isNum(s.pantry)) return { d: fmtL(L, s.pantry)!, where: F.inPantry };
  const alt = f.states.find((x) => x.fridge && isNum(x.fridge));
  if (alt) return { d: fmtL(L, alt.fridge)!, where: F.inFridge };
  const p = f.states.find((x) => x.pantry && isNum(x.pantry));
  if (p) return { d: fmtL(L, p.pantry)!, where: F.inPantry };
  return { d: F.phUseBy, where: "" };
}
const clip = (s: string, n = 155) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "").replace(/[,;:.]$/, "") + "…");

export function foodCopyL(L: Locale, f: Food) {
  const T = ft(L, f), F = L.s.food, p = T.p;
  const h1 = fill(pick(F.h1, p), {}, T);
  const hd = headlineL(L, f);
  const fz = freezerFacts(f);
  const base = fill(F.title, { h1, d: hd.d, where: hd.where }, T).replace(/\s+/g, " ").trim().replace(/([?¿]\s+)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
  const fzPart = fz && isNum(fz) ? sub(F.titleFreezer, { d: fmtL(L, fz)! }) : "";
  const title = (base + fzPart).length <= 75 ? base + fzPart : base;
  let desc = fill(pick(F.desc, p), { d: hd.d, where: hd.where }, T).replace(/\s+\./, ".");
  if (fz && isNum(fz)) desc += sub(F.descFreezer, { d: fmtL(L, fz)! });
  if (f.perishable) desc += F.descPerishable;
  desc += F.descTail;
  const s = f.states[0];
  const parts: string[] = [];
  if (s.pantry && isNum(s.pantry)) parts.push(sub(F.phPantry, { d: fmtL(L, s.pantry)! }));
  else if (s.pantry && !isNum(s.pantry) && s.pantry.text === "Until ripe") parts.push(F.phRipe);
  if (s.fridge) parts.push(isNum(s.fridge) ? sub(F.phFridge, { d: fmtL(L, s.fridge)! }) : F.phUseBy);
  if (s.freezer && isNum(s.freezer)) parts.push(sub(F.phFreezer, { d: fmtL(L, s.freezer)! }));
  if (f.perishable && !(s.pantry && isNum(s.pantry))) parts.push(F.ph2h);
  let quote = parts.length ? fill(pick(F.quote, p), { list: joinList(L, parts) }, T) : "";
  if (f.states.length > 1) {
    const b = f.states[1];
    const bp = [b.pantry && isNum(b.pantry) ? sub(F.phPantry, { d: fmtL(L, b.pantry)! }) : null, b.fridge && isNum(b.fridge) ? sub(F.phFridge, { d: fmtL(L, b.fridge)! }) : null].filter(Boolean) as string[];
    if (bp.length) quote += " " + fill(F.quote2, { label: stateLabel(L, b)!, list: joinList(L, bp) });
  }
  return { T, h1, title: clip(title, 120), description: clip(desc), quote };
}

export function methodsL(L: Locale, f: Food) {
  const F = L.s.food;
  const rows: { method: string; duration: string; temp: string; note: string }[] = [];
  f.states.forEach((s, i) => {
    const c = cellsL(L, f, s, i);
    const tag = s.label && f.states.length > 1 ? ` (${stateLabel(L, s)!.toLowerCase()})` : "";
    if (s.pantry || (i === 0 && f.perishable)) rows.push({ method: F.mPantry + tag, duration: c.pantry.value, temp: F.tRoom, note: c.pantry.note });
    if (s.fridge) rows.push({ method: F.mFridge + tag, duration: c.fridge.value, temp: F.tFridge, note: c.fridge.note });
    if (s.freezer && (i === 0 || !f.states[0].freezer)) rows.push({ method: F.mFreezer, duration: c.freezer.value, temp: F.tFreezer, note: c.freezer.note });
  });
  if (f.thawedFridge) rows.push({ method: F.mThawed, duration: fmtL(L, f.thawedFridge)!, temp: F.tFridge, note: F.noteThawed });
  const safe = f.cooking.find((c) => c.safeTempF);
  if (safe) rows.push({ method: F.mCook, duration: "—", temp: fill(F.tCook, { c: String(Math.round(((safe.safeTempF! - 32) * 5) / 9)), f: String(safe.safeTempF) }), note: F.noteCook });
  return rows;
}

const CAUTION_KINDS = new Set(["milk", "soft-cheese", "soft-dairy", "dip", "hard-cheese"]);
export function freezeL(L: Locale, f: Food) {
  const Z = L.s.freeze, d = freezerFacts(f), g = groupOf(f);
  if (!d) return { tone: "caution", label: Z.noFigure, detail: Z.dNoFigure, steps: [] as string[] };
  if (!isNum(d)) return d.text === "Not recommended" ? { tone: "no", label: Z.no, detail: Z.dNo, steps: [] as string[] } : { tone: "caution", label: fmtL(L, d)!, detail: fmtL(L, d)!, steps: [] as string[] };
  const dd = fmtL(L, d)!;
  const steps = L.s.freezeSteps[g] as string[];
  if (CAUTION_KINDS.has(f.kind)) return { tone: "caution", label: fill(Z.yesCooking, { d: dd }), detail: fill(Z.dCooking, { d: dd }), steps };
  return { tone: "yes", label: (days(d) ?? 0) >= 60 ? Z.yesWell : Z.yesShort, detail: fill(Z.dYes, { d: dd }), steps };
}

export function leftOutL(L: Locale, f: Food) {
  const O = L.s.leftOut, tone = leftOutFor(f).tone, S = f.states[0];
  const text = f.perishable ? O.tDiscard : S.pantry && isNum(S.pantry) ? O.tKeep : S.pantry ? O.tRipe : f.states.some((s) => s.key === "opened") ? O.tOpened : O.tCaution;
  return { tone, label: tone === "discard" ? O.discard : tone === "keep" ? O.keep : O.check, text };
}

export function faqL(L: Locale, f: Food): [string, string][] {
  const Q = L.s.faq, T = ft(L, f), s = f.states[0], c = cellsL(L, f, s, 0);
  const out: [string, string][] = [];
  if (s.fridge) out.push([fill(pick(Q.qFridge, T.p), {}, T), fill(Q.aFridge, { d: c.fridge.value })]);
  const z = freezeL(L, f);
  out.push([fill(Q.qFreeze, {}, T), `${z.label}. ${z.detail}`]);
  if (f.perishable) out.push([fill(pick(Q.qSitOut, T.p), {}, T), Q.aSitOut]);
  else if (s.pantry && isNum(s.pantry)) out.push([fill(pick(Q.qPantry, T.p), {}, T), fill(Q.aPantry, { d: fmtL(L, s.pantry)! })]);
  const signs = (L.s.signs[groupOf(f)] as [string, string][]).slice(0, 3);
  out.push([fill(pick(Q.qSigns, T.p), {}, T), signs.map(([a, b]) => `${a}: ${b.replace(/\.$/, "")}`).join("; ") + "."]);
  out.push([Q.qSource, Q.aSource]);
  return out;
}

/* ---------------------------------------------------------------- English question pages (old VariantPage/FoodPage) */
export function enCopy(f: Food, variant: Variant) {
  const name = lc(f), Name = titleCase(f.name);
  const c0 = cellsFor(f, f.states[0], 0);
  const fz = freezerFacts(f), fv = freezeVerdict(f), lo = leftOutFor(f), hd = headline(f);
  const them = itThey(f) === "they" ? "them" : "it";
  const primaryFridge = fmt(f.states[0].fridge) ?? fmt(f.states[0].pantry) ?? "—";
  if (variant === "food") return { h1: `How Long ${does(f)} ${Name} Last?`, title: foodTitle(f), description: foodDescription(f), quote: quoteFor(f), faq: faqFor(f) };
  let h1 = "", title = "", description = "", quote = "", faq: [string, string][] = [];
  if (variant === "freeze") {
    const thaw = thawVariantFor(f);
    h1 = `Can You Freeze ${Name}?`;
    const ans = fv.tone === "no" ? "No" : "Yes";
    title = fz && isNum(fz) ? `Can You Freeze ${Name}? ${ans}, ${titleCase(fmt(fz)!)} [How to Freeze & Thaw]` : `Can You Freeze ${Name}? ${fv.tone === "no" ? "Not Recommended — Here's Why" : titleCase(fv.label)}`;
    description = fz && isNum(fz)
      ? `${ans}: ${name} ${f.plural ? "keep their" : "keeps its"} quality for ${fmt(fz)} in the freezer at 0°F. How to freeze ${them}, how to thaw ${them}, and how long ${itThey(f)} last${f.plural ? "" : "s"} after thawing.`
      : `${fv.detail} What to do instead, and how long ${name} ${f.plural ? "last" : "lasts"} in the fridge (${primaryFridge}).`;
    quote = fz && isNum(fz)
      ? `${fv.tone === "caution" ? "Yes, with a texture trade-off" : "Yes"}: ${name} ${f.plural ? "keep" : "keeps"} ${fmt(fz)} in the freezer at 0°F (-18°C), compared with ${c0.fridge.value.toLowerCase()} in the fridge.`
      : `${fv.detail} Store ${them} in the fridge instead: ${c0.fridge.value.toLowerCase()}.`;
    faq = [
      [`How long can you freeze ${name}?`, fz && isNum(fz) ? `About ${fmt(fz)} for best quality at 0°F (-18°C). Kept frozen, it stays safe longer, but texture and flavour fade.` : fv.detail],
      [`How do you thaw frozen ${name}?`, `${thaw[0][1]}`],
      [`Can you refreeze ${name}?`, `Only if ${itThey(f)} ${f.plural ? "were" : "was"} thawed in the fridge and ${f.plural ? "have" : "has"} not been left out. Quality drops each time.`],
      [`Does freezing kill bacteria in ${name}?`, "No. Freezing pauses bacteria; they become active again as the food thaws. Cook or reheat to a safe temperature."],
    ];
  } else if (variant === "bad") {
    h1 = `${does(f)} ${Name} Go Bad?`;
    title = `${does(f)} ${Name} Go Bad? How to Tell + Shelf Life (${titleCase(hd.value)} ${hd.where.replace(/^in the /, "")})`;
    description = `Yes, ${name} ${f.plural ? "go" : "goes"} bad.`;
    quote = `Yes. ${f.name} ${f.plural ? "last" : "lasts"} ${hd.value} ${hd.where.toLowerCase()}${fz && isNum(fz) ? ` and ${fmt(fz)} in the freezer` : ""}. After that, or sooner if stored badly, ${itThey(f)} ${f.plural ? "spoil" : "spoils"}: watch for the signs below.`;
    const d = datesFor(f);
    faq = [
      [`How long does it take for ${name} to go bad?`, `${hd.value} ${hd.where.toLowerCase()}, per USDA FoodKeeper.${f.perishable ? " At room temperature, 2 hours." : ""}`],
      [`Can ${name} expire?`, d.unopened.text],
      [`What happens if you eat bad ${name}?`, f.perishable ? "Spoiled perishable food can cause food poisoning: nausea, vomiting, cramps or diarrhoea. See a doctor if symptoms are severe or last more than a few days." : "Usually an unpleasant taste rather than illness, but discard anything mouldy, rancid or smelling off."],
      [`How do you keep ${name} from going bad?`, storeTipsFor(f)[0]],
    ];
  } else {
    h1 = `${Name} Left Out Overnight: Is It Safe?`;
    title = `${Name} Left Out Overnight? ${lo.tone === "discard" ? "Discard After 2 Hours" : "What to Do"} [USDA Rule]`;
    description = `${lo.tone === "discard" ? `No. ${f.name} left out more than 2 hours (1 hour above 90°F) should be thrown away.` : lo.text}`.slice(0, 150) + (lo.tone === "discard" ? " Why reheating won't save it." : "");
    quote = lo.text;
    faq = [
      [`How long can ${name} sit out?`, `No more than 2 hours at room temperature, or 1 hour above 90°F (32°C).`],
      [`Is ${name} left out overnight safe if I reheat ${them}?`, "No. Some bacteria make heat-stable toxins that reheating does not destroy. If in doubt, throw it out."],
      [`What if ${name} ${f.plural ? "were" : "was"} left out for 3 hours?`, "Past the 2-hour mark, discard it, even if it looks and smells fine."],
      [`How long ${does(f).toLowerCase()} ${name} last in the fridge?`, `${c0.fridge.value} at 40°F (4°C) or below, if refrigerated promptly.`],
    ];
  }
  const seen = new Set<string>();
  faq = [...faq, ...variantFaq(f, variant)].filter(([q]) => !seen.has(q.toLowerCase()) && !!seen.add(q.toLowerCase()));
  title = variantTitle(f, variant, title);
  description = variantDescription(f, variant, description);
  if (description.length > 160) description = description.slice(0, 159).replace(/\s+\S*$/, "") + "…";
  return { h1, title, description, quote, faq };
}

export const enQuestion = (f: Food, v: Variant) => {
  const name = lc(f);
  return v === "food" ? `How long ${does(f).toLowerCase()} ${name} last?` : v === "freeze" ? `Can you freeze ${name}?` : v === "bad" ? `${does(f)} ${name} go bad?` : `${cap1(name)} left out overnight`;
};

/* ---------------------------------------------------------------- links between revived pages */
/** The food's other question pages (English only). */
export const siblingsOf = (p: RevivedPage) => (p.lang === "en" ? pagesOf("en", p.food).filter((x) => x.path !== p.path) : []);

/** Revived pages about other foods in the same language: same category first, then by Bing impressions. */
export function relatedOf(p: RevivedPage, n = 8) {
  const f = foodOf(p);
  const imp = (x: RevivedPage) => x.keywords.reduce((a, k) => a + k.imp, 0);
  const pool = REVIVED.filter((x) => x.lang === p.lang && x.food !== p.food && x.variant === (p.lang === "en" ? (p.variant === "leftOut" && REVIVED.some((y) => y.variant === "leftOut" && y.food !== p.food) ? "leftOut" : p.variant) : "food"));
  const pool2 = pool.length >= 4 ? pool : REVIVED.filter((x) => x.lang === p.lang && x.food !== p.food && x.variant === "food");
  return [...pool2].sort((a, b) => Number(foodOf(b).category === f.category) - Number(foodOf(a).category === f.category) || imp(b) - imp(a) || a.path.localeCompare(b.path)).slice(0, n);
}

/** Link label for a revived page in its own language. */
export function labelOf(p: RevivedPage) {
  const f = foodOf(p);
  if (p.lang === "en") return cap1(enQuestion(f, p.variant));
  const L = LOCALES[p.lang];
  return fill(pick(L.s.food.h1, ft(L, f).p), {}, ft(L, f));
}

export const categoryName = (lang: Lang, cat: string) => (lang === "en" ? CATEGORIES.find((c) => c.slug === cat)?.name ?? cat : LOCALES[lang].s.categories[cat] ?? cat);
export { groupOf, freezeVerdict, freezeStepsFor, leftOutFor, datesFor, storeTipsFor, signsFor, thawVariantFor, methodsFor, moldRuleFor, badScenariosFor, modifierQA, cellsFor, isAre, SITE };
