/**
 * Every English text the site can show, for the test that checks the Spanish dictionary. Test support
 * only: it reads the source files, so nothing in the app may import it.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseSync } from 'vite';
import { SCENARIOS } from '../data/scenarios';
import { COMPONENTS } from '../data/components';
import { LESSONS } from '../data/lessons';
import { ILLUSTRATIVE_PRICES, PRICE_SOURCES, PRICING_DISCLAIMER } from '../data/pricing/illustrative-prices';
import { textsOf } from './site';

type Node = { type: string; [key: string]: unknown };
const listFiles = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)]));

/** The text of a `tr`, `plural` or `tx` call, and of a comment `// i18n: a | b` for values passed in a variable. */
function keysInFile(file: string): string[] {
  const code = readFileSync(file, 'utf8');
  const keys = [...code.matchAll(/\/\/ i18n: (.+)$/gm)].flatMap((m) => m[1].split(' | '));
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== 'object') return;
    const n = value as Node;
    const callee = n.callee as Node | undefined;
    if (n.type === 'CallExpression' && (callee?.name === 'tr' || callee?.name === 'plural')) {
      const arg = (n.arguments as Node[])[callee.name === 'tr' ? 0 : 1];
      const context = callee.name === 'tr' ? (n.arguments as Node[])[1] : undefined;
      if (arg?.type === 'Literal') keys.push(String(arg.value) + (context?.type === 'Literal' ? `|${String(context.value)}` : ''));
      if (arg?.type === 'TemplateLiteral') keys.push((arg.quasis as { value: { cooked: string } }[])[0].value.cooked);
    }
    if (n.type === 'TaggedTemplateExpression' && (n.tag as Node).name === 'tx') {
      const quasis = (n.quasi as Node).quasis as { value: { cooked: string } }[];
      keys.push(quasis.map((q, i) => (i ? `{${i - 1}}` : '') + q.value.cooked).join(''));
    }
    Object.values(n).forEach(visit);
  };
  visit(parseSync(file, code).program);
  return keys;
}

export function siteKeys(): Map<string, string> {
  const found = new Map<string, string>();
  const add = (where: string, texts: string[]) => {
    for (const text of texts) {
      const key = text.trim();
      if (/[A-Za-z]{2}/.test(key) && !found.has(key)) found.set(key, where);
    }
  };
  for (const file of listFiles('src').filter((f) => /\.tsx?$/.test(f) && !/\.test\.|src[\\/]i18n/.test(f))) add(file, keysInFile(file));
  for (const c of COMPONENTS) add(`component ${c.type}`, textsOf(c));
  for (const s of SCENARIOS) add(`scenario ${s.id}`, textsOf(s, ['value']));
  add('lessons', textsOf(LESSONS));
  for (const p of Object.values(ILLUSTRATIVE_PRICES)) add('prices', [p.label, p.unit, p.group]);
  for (const s of Object.values(PRICE_SOURCES).flat()) add('prices', [s.label]);
  add('prices', [PRICING_DISCLAIMER]);
  return found;
}
