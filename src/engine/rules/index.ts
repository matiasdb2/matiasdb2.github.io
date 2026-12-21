import { foundationRules } from './foundation';
import { sourcesRule } from './sources';
import { securityRules } from './security';
import { operationsRules } from './operations';
import { costRules } from './cost-efficiency';
import { residencyRule } from './residency';
import { resilienceRule } from './resilience';
import type { ValidationRule } from './types';
import { aiPlatformRule } from './ai-platform';

/**
 * The rule registry. Add a rule by implementing ValidationRule in one of these
 * modules (or a new one) and listing it here.
 */
export const RULES: ValidationRule[] = [sourcesRule, ...foundationRules, ...securityRules, residencyRule, ...operationsRules, resilienceRule, aiPlatformRule, ...costRules];

export type { ValidationRule, RuleContext } from './types';
