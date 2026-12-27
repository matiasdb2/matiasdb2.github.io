/**
 * Spanish for the text that is written in English in the code: the site pages, the Studio, the catalogue,
 * the scenarios, the rules and the exports. Story Mode levels carry both languages themselves, and its
 * interface uses the keys of en.ts and es.ts.
 *
 * The English text is the key. `tr('Close')` returns it as written, or its Spanish once `loadSiteText('es')`
 * has run. main.tsx loads the dictionary before any other module of the app, and a change of language
 * reloads the page, so text may also be translated in module constants.
 */
import type { Locale } from '../types/story';

let locale: Locale = 'en';
let dictionary: Record<string, string> = {};

/** The language the site text is shown in. Fixed until the page is loaded again. */
export const siteLocale = (): Locale => locale;
/** For `Intl` formats of numbers and dates. */
export const siteNumberLocale = () => (locale === 'es' ? 'es-AR' : 'en-US');

/** Loads the text of a language. English needs nothing: it is what the code says. */
export async function loadSiteText(next: Locale) {
  dictionary = next === 'es' ? (await import('./site-es')).SITE_ES : {};
  locale = next;
}

/**
 * The text in the site language. Spaces around it are kept, and unknown text comes back as it is.
 * `context` tells apart words that Spanish says in two ways: tr('Medium', 'difficulty') looks up 'Medium|difficulty'.
 */
export function tr(text: string, context?: string): string {
  if (locale === 'en') return text;
  const key = text.trim();
  const found = dictionary[context ? `${key}|${context}` : key];
  return found === undefined ? text : text.replace(key, () => found);
}

/** `tr` for a template: tx`Saved ${time}` looks up 'Saved {0}'. A translation may move or leave out a value. */
export function tx(parts: TemplateStringsArray, ...values: unknown[]): string {
  const key = parts.reduce((out, part, i) => `${out}{${i - 1}}${part}`);
  return tr(key).replace(/\{(\d+)\}/g, (m, i: string) => (Number(i) < values.length ? String(values[Number(i)]) : m));
}

/** Fields of the data tables that are shown to people. Product names stay in English. */
const TEXT_FIELDS = new Set([
  'tagline', 'description', 'label', 'hint', 'help', 'costCharacteristics', 'useCases', 'limitations',
  'bestPractices', 'what', 'why', 'whenToUse', 'whenNotToUse', 'note', 'tradeoffs', 'securityImpact',
  'integrations', 'costImpact', 'reason', 'unit', 'emitLabel', 'title', 'industry', 'summary', 'context',
  'existingInfrastructure', 'objectives', 'functionalRequirements', 'nonFunctionalRequirements', 'constraints',
  'workloads', 'securityGovernance', 'successCriteria', 'guidance', 'data', 'rule', 'problem', 'outcome',
  'objective', 'action', 'done', 'todo', 'stores', 'moves', 'processes', 'serves', 'nextQuestion',
]);

/** A copy of a data table with its text fields, and any `extra` ones, in the site language. In English, the table itself. */
export function localize<T>(data: T, extra: string[] = []): T {
  return locale === 'en' ? data : (mapTexts(data, false, extra, tr) as T);
}

/** Every text that `localize` would translate in a data table. */
export function textsOf(data: unknown, extra: string[] = []): string[] {
  const out: string[] = [];
  mapTexts(data, false, extra, (text) => { out.push(text); return text; });
  return out;
}

function mapTexts(value: unknown, isText: boolean, extra: string[], change: (text: string) => string): unknown {
  if (typeof value === 'string') return isText ? change(value) : value;
  if (Array.isArray(value)) return value.map((v) => mapTexts(v, isText, extra, change));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [
      k,
      // The alternatives of a component are named in words; everywhere else a name is a product.
      k === 'alternatives' ? mapTexts(v, false, [...extra, 'name'], change) : mapTexts(v, TEXT_FIELDS.has(k) || extra.includes(k), extra, change),
    ]));
  }
  return value;
}

/** "1 warning", "3 warnings". `word` is English, in the singular. */
export function plural(n: number, word: string): string {
  const w = tr(word);
  if (n === 1) return `${n} ${w}`;
  if (locale === 'en') return `${n} ${w}s`;
  // Spanish adds the plural to the noun, the first word: conexión → conexiones, error → errores, control de costos → controles de costos.
  return `${n} ${w.replace(/^\S+/, (noun) => (noun.endsWith('ión') ? `${noun.slice(0, -3)}iones` : /[aeiouáéó]$/.test(noun) ? `${noun}s` : `${noun}es`))}`;
}

/** US dollars without cents: $3,000 in English, US$3.000 in Spanish. */
export function formatUSD(n: number): string {
  if (locale === 'es') return `${n < 0 ? '-' : ''}US$${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(Math.abs(n))}`;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}
