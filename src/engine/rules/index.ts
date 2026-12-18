import { foundationRules } from './foundation';
import { sourcesRule } from './sources';
import { securityRules } from './security';
import { operationsRules } from './operations';
import { costRules } from './cost-efficiency';
import type { ValidationRule } from './types';

/**
 * The rule registry. Add a rule by implementing ValidationRule in one of these
 * modules (or a new one) and listing it here.
 */
export const RULES: ValidationRule[] = [sourcesRule, ...foundationRules, ...securityRules, ...operationsRules, ...costRules];

export type { ValidationRule, RuleContext } from './types';
