import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatUSD, loadSiteText, plural, tr, tx } from './site';
import { SITE_ES } from './site-es';
import { siteKeys } from './site-keys';
import { COMPONENTS } from '../data/components';
import { LEVELS } from '../data/story';
import { LABELS_ES, labelEs, relabel } from '../data/story/labels';

afterEach(() => loadSiteText('en'));
const placeholders = (text: string) => new Set(text.match(/\{\d+\}/g) ?? []);

describe('the Spanish dictionary', () => {
  const keys = siteKeys();

  it('has every text the site can show, and nothing else', () => {
    expect([...keys].filter(([k]) => !(k in SITE_ES)).map(([k, where]) => `${where}: ${k}`)).toEqual([]);
    expect(Object.keys(SITE_ES).filter((k) => !keys.has(k))).toEqual([]);
  });

  it('uses only values that the English text has', () => {
    const wrong = Object.entries(SITE_ES).filter(([en, es]) => [...placeholders(es)].some((p) => !placeholders(en).has(p)));
    expect(wrong).toEqual([]);
  });

  it('keeps technical terms in English', () => {
    const terms = ['pipeline', 'lakehouse', 'warehouse', 'Unity Catalog', 'Delta Lake', 'Key Vault', 'streaming'];
    const wrong = Object.entries(SITE_ES).flatMap(([en, es]) => terms
      .filter((t) => new RegExp(`\\b${t}\\b`).test(en) && /tubería|canalización|casa del lago|almacén de datos|catálogo de unity|transmisión/i.test(es) && !es.toLowerCase().includes(t.toLowerCase()))
      .map((t) => `${t}: ${es}`));
    expect(wrong).toEqual([]);
  });
});

describe('site text', () => {
  it('is the English of the code by default', () => {
    expect(tr('Close')).toBe('Close');
    expect(tr('Medium', 'difficulty')).toBe('Medium');
    expect(tx`Saved ${'10:30'}`).toBe('Saved 10:30');
    expect(plural(2, 'warning')).toBe('2 warnings');
    expect(formatUSD(3000)).toBe('$3,000');
  });

  it('is Spanish once it is loaded, with the spaces around it kept', async () => {
    await loadSiteText('es');
    expect(tr(' met')).toBe(` ${SITE_ES.met}`);
    expect(tr('Medium', 'difficulty')).toBe('Intermedio');
    expect(tr('Medium', 'criticality')).toBe('Media');
    expect(tx`Saved ${'10:30'}`).toContain('10:30');
    expect(tr('A name the player wrote')).toBe('A name the player wrote');
    expect(plural(3, 'environment')).toBe('3 entornos');
    expect(plural(1, 'environment')).toBe('1 entorno');
    expect(plural(2, 'decision')).toBe('2 decisiones');
    expect(plural(2, 'error')).toBe('2 errores');
    expect(formatUSD(3000)).toBe('US$3.000');
    expect(formatUSD(-1200)).toBe('-US$1.200');
  });
});

describe('the engine in both languages', () => {
  /** Evaluates every reference design with the modules loaded in one language. */
  async function results(locale: 'en' | 'es') {
    vi.resetModules();
    await (await import('./site')).loadSiteText(locale);
    const { evaluateArchitecture } = await import('../engine/evaluate');
    const { referenceLakehouse } = await import('../data/samples/reference-lakehouse');
    const { LEVELS } = await import('../data/story');
    const { toMermaid } = await import('../utils/exporters');
    const designs = [referenceLakehouse(), ...LEVELS.map((l) => l.reference)];
    const evaluated = designs.map((d) => {
      const e = evaluateArchitecture(d);
      return {
        findings: e.validation.findings.map((f) => `${f.id}=${f.severity}`), requirements: e.validation.requirements.map((r) => r.met),
        score: e.score.overall, grade: e.score.grade, cost: e.cost.total,
      };
    });
    const mermaid = toMermaid(designs[0], evaluateArchitecture(designs[0]));
    const texts = evaluateArchitecture(designs[0]).validation.findings.map((f) => f.title);
    return { evaluated, mermaid, texts };
  }

  it('gives the same findings, score and cost', async () => {
    const en = await results('en');
    const es = await results('es');
    expect(es.evaluated).toEqual(en.evaluated);
    expect(es.texts).not.toEqual(en.texts);
    expect(es.mermaid).toMatch(/^flowchart LR\n {2}subgraph/);
  });
});

describe('Story Mode in Spanish', () => {
  /** The Spanish of every text of the levels. */
  const spanish = (value: unknown): string[] => {
    if (!value || typeof value !== 'object') return [];
    const o = value as Record<string, unknown>;
    if (typeof o.en === 'string' && typeof o.es === 'string') return [o.es];
    return Object.entries(o).filter(([k]) => k !== 'start' && k !== 'reference').flatMap(([, v]) => spanish(v));
  };

  it('names the settings, their options and the boxes as the screen shows them', () => {
    const names = new Set(Object.keys(LABELS_ES).filter((l) => l !== LABELS_ES[l]));
    for (const c of COMPONENTS) for (const p of c.properties) {
      for (const label of [p.label, ...(p.type === 'select' ? p.options.map((o) => o.label) : [])]) {
        if (label.length > 4 && label !== 'Storage' && SITE_ES[label] !== label) names.add(label);
      }
    }
    const inText = [...names].map((n) => [n, new RegExp(`(?<![\\wáéíóúñ])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\wáéíóúñ])`)] as const);
    const wrong = LEVELS.flatMap((l) => spanish(l).flatMap((text) => inText.filter(([, re]) => re.test(text)).map(([n]) => `${l.id}: "${n}" in ${text}`)));
    expect(wrong).toEqual([]);
  });

  it('has a Spanish name for every box of a level, and changes back', () => {
    const labels = new Set(LEVELS.flatMap((l) => [...(l.start?.nodes ?? []), ...l.reference.nodes].map((n) => n.label ?? '')).filter(Boolean));
    const products = new Set(['Cluster (2)', ...COMPONENTS.flatMap((c) => [c.name, c.shortName])]);
    expect([...labels].filter((l) => labelEs(l) === l && !products.has(l))).toEqual([]);
    for (const l of LEVELS) expect(relabel(relabel(l.reference, 'es'), 'en')).toEqual(l.reference);
  });
});
