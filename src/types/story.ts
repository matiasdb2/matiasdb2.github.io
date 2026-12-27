/**
 * Story Mode types. Levels, characters and their text are data (src/data/story); the story engine
 * (src/engine/story) reads them and never needs to change when a level is added. Player-facing
 * text is always given in English and Rioplatense Spanish.
 */
import type { Architecture, Capability, PropertyCondition } from './architecture';
import type { LessonCheck } from './lesson';
import type { RequirementCheck } from './scenario';

export type Locale = 'en' | 'es';

/** One piece of player-facing text in both languages. */
export type Text = { en: string; es: string };

/** One line of dialogue. Spoken by the level's NPC unless `speaker` names another character. */
export type Line = Text & { speaker?: string };

/** Severities a `no-finding` check can look for, lowest first. */
export type FindingLevel = 'recommendation' | 'warning' | 'error';

/** A component of one of these types, optionally with a setting. */
export interface NodeMatch {
  types: string[];
  where?: PropertyCondition;
  /** Some arrow, as drawn, comes from a node like this one (a job that starts it, for example). */
  linkedFrom?: NodeMatch;
  /** No arrow, as drawn, comes from a node like this one. */
  notLinkedFrom?: NodeMatch;
}

/** What a goal checks. Reuses the Free Mode check formats, plus a few story-only kinds. */
export type StoryCheck =
  /** A scenario-style check on capabilities and settings. `budget` compares with the level's `budgetUSD`. */
  | { kind: 'requirement'; check: RequirementCheck }
  /** A lesson-style check on component types and connections as drawn. */
  | { kind: 'lesson'; check: LessonCheck }
  /**
   * Every node of these types has a data path (following data flow) to a provider of `to`. When `to` describes a
   * component, they all reach the same one.
   */
  | { kind: 'each-reaches'; from: string[]; to: Capability | NodeMatch }
  /** How many nodes of these types are on the canvas. */
  | { kind: 'count'; types: string[]; min?: number; max?: number }
  /** A setting on a component type: on some node of these types, or on every one (`every`). Fails when none exist. */
  | { kind: 'setting'; types: string[]; condition: PropertyCondition; every?: boolean }
  /**
   * Data flows through these steps in this order, each one connected directly to the next, or with other
   * components in between (`loose`; `through` limits which ones). A step given as a list accepts any of them.
   */
  | { kind: 'flow'; steps: (NodeMatch | NodeMatch[])[]; loose?: boolean; through?: NodeMatch[] }
  /** No data path leads from `from` to `to` without going through `except`. Passes when there is no path at all. */
  | { kind: 'no-path'; from: NodeMatch; to: NodeMatch; except: NodeMatch }
  /** Every node of these types (that meets `where`) has a connection, as drawn, from one of `from` or to one of `to`. Fails when none exist. */
  | { kind: 'each-linked'; types: string[]; where?: PropertyCondition; from?: string[]; to?: string[] }
  /**
   * Every compute step, serverless or classic, that writes a Delta table can run twice: it overwrites or merges, or
   * it appends only what Auto Loader hands over (each file once) or, in a stream, what Event Hubs or a Bronze table does. Pipelines keep track by themselves.
   */
  | { kind: 'idempotent' }
  /** Passes when a Free Mode rule raises no finding at `atLeast` severity or worse (optionally only findings whose id, after `ruleId:`, starts with `idPrefix`). */
  | { kind: 'no-finding'; ruleId: string; idPrefix?: string; atLeast: FindingLevel }
  /** None of these component types is on the canvas (anti-patterns). */
  | { kind: 'absent'; types: string[] }
  | { kind: 'not'; check: StoryCheck }
  | { kind: 'all'; checks: StoryCheck[] }
  | { kind: 'any'; checks: StoryCheck[] };

export type GoalCategory = 'flow' | 'practice' | 'cost';

export interface Goal {
  id: string;
  /** Checklist line. */
  label: Text;
  category: GoalCategory;
  /** Share of its category's points, relative to the other goals in the category. */
  weight: number;
  /** An unmet mandatory goal fails the level, whatever the points. */
  mandatory: boolean;
  check: StoryCheck;
  /** Shown while the goal is unmet: what is wrong and why, in the character's business terms. */
  feedback: Text;
  /** 1: where to look. 2: what kind of component or setting. 3: the exact action. */
  hints: [Text, Text, Text];
}

export interface BonusObjective {
  id: string;
  label: Text;
  check: StoryCheck;
}

export interface Level {
  /** 'L01' … 'L35'. Stored in saves: never rename. */
  id: string;
  chapter: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** The last level of a chapter, combining its concepts. */
  boss: boolean;
  /** Character id (src/data/story). */
  npc: string;
  title: Text;
  /** The one new idea the level introduces. */
  concept: Text;
  dialogue: { intro: Line[]; success: Line[]; failure: Line[] };
  /** Component types newly available at this level; the palette is the union of this and every earlier level. */
  unlocked: string[];
  /** Story-only settings (property keys) the Inspector shows from this level on. */
  shownSettings?: string[];
  /** The diagram the level opens with (nodes, edges, environments). */
  start?: Architecture;
  /** The goals panel lets the player choose the environments of the design. */
  choosesEnvironments?: boolean;
  /** Used by `requirement` checks of type `budget`. */
  budgetUSD?: number;
  goals: Goal[];
  /** Component types that may appear without a simplicity penalty, besides those in the reference design. */
  simplicity: { accepted: string[]; penaltyPerExtra: number };
  bonus: BonusObjective[];
  /** A design that must score S. */
  reference: Architecture;
  /** A design that must be FAILED, because of this mandatory goal and no other. */
  failedFixture: { design: Architecture; failsGoal: string };
}

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';

export interface GoalResult {
  id: string;
  category: GoalCategory;
  mandatory: boolean;
  met: boolean;
}

export interface CategoryResult {
  points: number;
  max: number;
}

export interface LevelResult {
  levelId: string;
  /** `failed` when any mandatory goal is unmet. */
  status: 'passed' | 'failed';
  /** 0–100, shown even when failed so the player sees the breakdown. */
  score: number;
  /** Null when failed. */
  grade: Grade | null;
  categories: Record<GoalCategory, CategoryResult>;
  goals: GoalResult[];
  /** Ids of unmet mandatory goals. */
  failedGoals: string[];
  /** Components the level does not need, and the points they cost. */
  extras: { nodeIds: string[]; penalty: number };
  bonus: { id: string; met: boolean }[];
}
