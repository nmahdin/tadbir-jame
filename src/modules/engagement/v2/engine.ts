/* ==================== TADBIR Comprehensive — Engagement 2.0 Pure Domain Engine ==================== */
/* Deterministic business rules for Forms 2.0, Registrations 2.0, Surveys 2.0, Events 2.0,
   Competitions 2.0, Challenges 2.0, Cross-Module Links & CRM Conversion */

import type {
  ChallengeEvidenceSubmission,
  ChallengeParticipation,
  ChallengeProgressRecord,
  ChallengeRecord,
  CompetitionCategory,
  CompetitionEntry,
  CompetitionRecord,
  EventAttendanceRecord,
  EventRecord,
  EventSession,
  FormDefinition,
  FormField,
  FormSubmission,
  FormVersion,
  JudgeEvaluation,
  Participant,
  RegistrationProgram,
  RegistrationRecord,
  SurveyDefinition,
  SurveyResponseRecord,
  Team,
} from '../types';
import type {
  AdvancedConditionOperator,
  ChallengeAchievementAward,
  ChallengeAchievementDef,
  ChallengeMilestoneExtension,
  ChallengePolicyExtension,
  CompetitionAppeal,
  CompetitionResultSnapshot,
  CompetitionRound,
  ConditionClause,
  ConditionGroup,
  DomainEntityLink,
  EventSessionEnrollment,
  EventSessionExtension,
  ExtendedRegistrationStatus,
  FormCalculationRule,
  FormConditionalRule,
  FormFieldMetadataExtension,
  FormPage,
  FormSection,
  FormTemplate,
  JudgeConflictDeclaration,
  RegistrationConfirmation,
  RegistrationEligibilityRule,
  SurveyInvitation,
} from './types';

export function v2MakeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/* ==================== 1. Forms 2.0 — Conditional Logic, Calculations, Multi-Page, Repeating & Templates ==================== */

export function evaluateAdvancedClause(
  clause: ConditionClause,
  answers: Record<string, unknown>
): boolean {
  const actual = answers[clause.sourceFieldId];
  const expected = clause.value;

  switch (clause.operator) {
    case 'equals':
      return String(actual ?? '') === String(expected ?? '');
    case 'not_equals':
      return String(actual ?? '') !== String(expected ?? '');
    case 'gt':
      return actual !== '' && actual !== undefined && actual !== null && Number(actual) > Number(expected);
    case 'lt':
      return actual !== '' && actual !== undefined && actual !== null && Number(actual) < Number(expected);
    case 'gte':
      return actual !== '' && actual !== undefined && actual !== null && Number(actual) >= Number(expected);
    case 'lte':
      return actual !== '' && actual !== undefined && actual !== null && Number(actual) <= Number(expected);
    case 'contains':
    case 'includes':
      if (Array.isArray(actual)) return actual.map(String).includes(String(expected ?? ''));
      return String(actual ?? '').includes(String(expected ?? ''));
    case 'not_contains':
      if (Array.isArray(actual)) return !actual.map(String).includes(String(expected ?? ''));
      return !String(actual ?? '').includes(String(expected ?? ''));
    case 'is_empty':
      return (
        actual === undefined ||
        actual === null ||
        actual === '' ||
        (Array.isArray(actual) && actual.length === 0)
      );
    case 'is_not_empty':
      return !(
        actual === undefined ||
        actual === null ||
        actual === '' ||
        (Array.isArray(actual) && actual.length === 0)
      );
    case 'is_selected':
      if (Array.isArray(actual)) return actual.map(String).includes(String(expected ?? ''));
      return String(actual ?? '') === String(expected ?? '');
    case 'in_list': {
      const list = Array.isArray(expected)
        ? expected.map(String)
        : String(expected ?? '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
      return list.includes(String(actual ?? ''));
    }
    case 'date_before':
      return Boolean(actual) && Boolean(expected) && String(actual) < String(expected);
    case 'date_after':
      return Boolean(actual) && Boolean(expected) && String(actual) > String(expected);
    case 'is_truthy':
      return Boolean(actual) && actual !== 'false' && actual !== 'no';
    default:
      return false;
  }
}

export function evaluateConditionGroup(
  group: ConditionGroup | undefined,
  answers: Record<string, unknown>
): boolean {
  if (!group || group.clauses.length === 0) return true;
  if (group.logic === 'OR') {
    return group.clauses.some((c) => evaluateAdvancedClause(c, answers));
  }
  return group.clauses.every((c) => evaluateAdvancedClause(c, answers));
}

export const SUPPORTED_ADVANCED_OPERATORS: readonly AdvancedConditionOperator[] = [
  'equals',
  'not_equals',
  'gt',
  'lt',
  'gte',
  'lte',
  'contains',
  'not_contains',
  'is_empty',
  'is_not_empty',
  'is_selected',
  'in_list',
  'date_before',
  'date_after',
  'includes',
  'is_truthy',
] as const;

export function detectFormRuleCycles(params: {
  fields: FormField[];
  conditionalRules: FormConditionalRule[];
  calculationRules: FormCalculationRule[];
}): { circularFieldIds: string[]; errors: string[] } {
  const adj = new Map<string, Set<string>>();
  const ensure = (id: string) => {
    if (!adj.has(id)) adj.set(id, new Set());
    return adj.get(id)!;
  };

  for (const f of params.fields) {
    const deps = ensure(f.id);
    for (const c of f.visibilityConditions ?? []) deps.add(c.sourceFieldId);
    for (const c of f.conditionalRequiredRules ?? []) deps.add(c.sourceFieldId);
  }
  for (const r of params.conditionalRules) {
    if (
      r.actionType === 'show_field' ||
      r.actionType === 'hide_field' ||
      r.actionType === 'require_field' ||
      r.actionType === 'optional_field'
    ) {
      const deps = ensure(r.targetId);
      for (const c of r.conditionGroup.clauses) deps.add(c.sourceFieldId);
    }
  }
  for (const calc of params.calculationRules) {
    const deps = ensure(calc.targetFieldId);
    for (const op of calc.operandFieldIds) deps.add(op);
    for (const c of calc.conditionGroup?.clauses ?? []) deps.add(c.sourceFieldId);
  }

  const visited = new Set<string>();
  const stack = new Set<string>();
  const circular = new Set<string>();

  const dfs = (node: string) => {
    visited.add(node);
    stack.add(node);
    for (const dep of adj.get(node) ?? []) {
      if (!adj.has(dep)) continue;
      if (!visited.has(dep)) {
        dfs(dep);
      } else if (stack.has(dep)) {
        circular.add(node);
        circular.add(dep);
      }
    }
    stack.delete(node);
  };

  for (const id of adj.keys()) {
    if (!visited.has(id)) dfs(id);
  }

  const circularFieldIds = Array.from(circular);
  const errors =
    circularFieldIds.length > 0
      ? [`وابستگی چرخه‌ای در منطق شرطی/محاسباتی فیلدها شناسایی شد: ${circularFieldIds.join('، ')}`]
      : [];

  return { circularFieldIds, errors };
}

/** Deterministic typed calculation engine (no eval, safe divide-by-zero, integer Toman rounding) */
export function evaluateCalculatedFields(params: {
  calculationRules: FormCalculationRule[];
  answers: Record<string, unknown>;
}): Record<string, number> {
  const working: Record<string, unknown> = { ...params.answers };
  const computed: Record<string, number> = {};

  // Multi-pass (max 4 passes) to support chained calculations without infinite loops
  const passes = Math.min(4, Math.max(1, params.calculationRules.length));
  for (let p = 0; p < passes; p++) {
    for (const rule of params.calculationRules) {
      const numericVals = rule.operandFieldIds
        .map((fid) => working[fid])
        .map((v) => (v === '' || v === null || v === undefined ? NaN : Number(v)))
        .filter((n) => Number.isFinite(n));

      let raw = 0;
      switch (rule.operation) {
        case 'sum':
          raw = numericVals.reduce((s, n) => s + n, 0);
          break;
        case 'average':
          raw = numericVals.length > 0 ? numericVals.reduce((s, n) => s + n, 0) / numericVals.length : 0;
          break;
        case 'min':
          raw = numericVals.length > 0 ? Math.min(...numericVals) : 0;
          break;
        case 'max':
          raw = numericVals.length > 0 ? Math.max(...numericVals) : 0;
          break;
        case 'count':
          raw = rule.operandFieldIds.filter((fid) => {
            const v = working[fid];
            if (Array.isArray(v)) return v.length > 0;
            return v !== undefined && v !== null && v !== '';
          }).length;
          break;
        case 'multiply': {
          const factor = rule.constantValue ?? 1;
          raw =
            numericVals.length > 0
              ? numericVals.reduce((acc, n) => acc * n, 1) * factor
              : 0;
          break;
        }
        case 'divide': {
          const a = numericVals[0] ?? 0;
          const b = numericVals.length > 1 ? numericVals[1] : (rule.constantValue ?? 0);
          raw = b === 0 ? 0 : a / b;
          break;
        }
        case 'percentage': {
          const part = numericVals[0] ?? 0;
          const total = numericVals.length > 1 ? numericVals[1] : (rule.constantValue ?? 100);
          raw = total === 0 ? 0 : (part / total) * 100;
          break;
        }
        case 'weighted_sum': {
          const weights = rule.weights ?? [];
          raw = rule.operandFieldIds.reduce((sum, fid, idx) => {
            const val = Number(working[fid] ?? 0);
            const w = weights[idx] ?? 1;
            return sum + (Number.isFinite(val) ? val * w : 0);
          }, 0);
          break;
        }
        case 'date_diff_days': {
          const d1 = String(working[rule.operandFieldIds[0]] ?? '');
          const d2 = String(working[rule.operandFieldIds[1]] ?? '');
          if (d1 && d2) {
            const t1 = Date.parse(d1);
            const t2 = Date.parse(d2);
            raw = Number.isFinite(t1) && Number.isFinite(t2) ? Math.round((t2 - t1) / 86_400_000) : 0;
          } else {
            raw = 0;
          }
          break;
        }
        case 'conditional_value': {
          const ok = evaluateConditionGroup(rule.conditionGroup, working);
          raw = ok ? (rule.trueValue ?? 1) : (rule.falseValue ?? 0);
          break;
        }
      }

      const finalVal = rule.isCurrencyToman
        ? Math.round(raw)
        : Number(raw.toFixed(rule.decimalPlaces ?? 2));
      computed[rule.targetFieldId] = finalVal;
      working[rule.targetFieldId] = finalVal;
    }
  }

  return computed;
}

export function getVisiblePagesForAnswers(params: {
  pages: FormPage[];
  conditionalRules: FormConditionalRule[];
  answers: Record<string, unknown>;
}): FormPage[] {
  const sorted = [...params.pages].sort((a, b) => a.order - b.order);
  return sorted.filter((page) => {
    if (page.visibilityCondition && !evaluateConditionGroup(page.visibilityCondition, params.answers)) {
      return false;
    }
    const skipRule = params.conditionalRules.find(
      (r) =>
        r.actionType === 'skip_page' &&
        r.targetId === page.id &&
        evaluateConditionGroup(r.conditionGroup, params.answers)
    );
    return !skipRule;
  });
}

export function validateAdvancedFormSubmission(params: {
  version: FormVersion;
  pages: FormPage[];
  sections: FormSection[];
  fieldExtensions: FormFieldMetadataExtension[];
  conditionalRules: FormConditionalRule[];
  calculationRules: FormCalculationRule[];
  answers: Record<string, unknown>;
  /** Optional: restrict validation to a single pageId for step-by-step Next navigation */
  onlyPageId?: string;
}): {
  valid: boolean;
  fieldErrors: Record<string, string>;
  crossFieldErrors: string[];
  computedAnswers: Record<string, number>;
} {
  const computedAnswers = evaluateCalculatedFields({
    calculationRules: params.calculationRules,
    answers: params.answers,
  });
  const effectiveAnswers: Record<string, unknown> = {
    ...params.answers,
    ...computedAnswers,
  };

  const visiblePages =
    params.pages.length > 0
      ? getVisiblePagesForAnswers({
          pages: params.pages,
          conditionalRules: params.conditionalRules,
          answers: effectiveAnswers,
        })
      : [];
  const visiblePageIds = new Set(visiblePages.map((p) => p.id));

  const visibleSectionIds = new Set<string>();
  for (const sec of params.sections) {
    if (params.pages.length > 0 && !visiblePageIds.has(sec.pageId)) continue;
    const hideByRule = params.conditionalRules.some(
      (r) =>
        r.actionType === 'hide_section' &&
        r.targetId === sec.id &&
        evaluateConditionGroup(r.conditionGroup, effectiveAnswers)
    );
    if (hideByRule) continue;
    if (sec.visibilityCondition && !evaluateConditionGroup(sec.visibilityCondition, effectiveAnswers)) {
      continue;
    }
    visibleSectionIds.add(sec.id);
  }

  const extMap = new Map(params.fieldExtensions.map((e) => [e.fieldId, e]));
  const fieldErrors: Record<string, string> = {};
  const crossFieldErrors: string[] = [];

  for (const field of params.version.fields) {
    if (field.type === 'section_heading' || field.type === 'info_text' || field.type === 'hidden') {
      continue;
    }
    const ext = extMap.get(field.id);
    if (ext?.extendedType === 'divider' || ext?.extendedType === 'hidden_calculated') continue;

    // Check page scoping
    const fieldPageId = ext?.pageId ?? (params.pages[0]?.id ?? undefined);
    if (params.onlyPageId && fieldPageId && fieldPageId !== params.onlyPageId) continue;
    if (params.pages.length > 0 && fieldPageId && !visiblePageIds.has(fieldPageId)) continue;
    if (ext?.sectionRefId && params.sections.length > 0 && !visibleSectionIds.has(ext.sectionRefId)) {
      continue;
    }

    // Evaluate field visibility (both v1 conditions and v2 conditional rules)
    const v1Visible =
      !field.visibilityConditions ||
      field.visibilityConditions.length === 0 ||
      field.visibilityConditions.every((c) =>
        evaluateAdvancedClause({ sourceFieldId: c.sourceFieldId, operator: c.operator, value: c.value }, effectiveAnswers)
      );
    if (!v1Visible) continue;

    const showRules = params.conditionalRules.filter(
      (r) => r.actionType === 'show_field' && r.targetId === field.id
    );
    if (showRules.length > 0 && !showRules.some((r) => evaluateConditionGroup(r.conditionGroup, effectiveAnswers))) {
      continue;
    }
    const hiddenByRule = params.conditionalRules.some(
      (r) =>
        r.actionType === 'hide_field' &&
        r.targetId === field.id &&
        evaluateConditionGroup(r.conditionGroup, effectiveAnswers)
    );
    if (hiddenByRule) continue;

    // Effective requiredness
    let isRequired = field.required;
    if (
      field.conditionalRequiredRules &&
      field.conditionalRequiredRules.some((c) =>
        evaluateAdvancedClause({ sourceFieldId: c.sourceFieldId, operator: c.operator, value: c.value }, effectiveAnswers)
      )
    ) {
      isRequired = true;
    }
    if (
      params.conditionalRules.some(
        (r) =>
          r.actionType === 'require_field' &&
          r.targetId === field.id &&
          evaluateConditionGroup(r.conditionGroup, effectiveAnswers)
      )
    ) {
      isRequired = true;
    }
    if (
      params.conditionalRules.some(
        (r) =>
          r.actionType === 'optional_field' &&
          r.targetId === field.id &&
          evaluateConditionGroup(r.conditionGroup, effectiveAnswers)
      )
    ) {
      isRequired = false;
    }

    const val = effectiveAnswers[field.id];
    const isEmpty =
      val === undefined ||
      val === null ||
      val === '' ||
      (Array.isArray(val) && val.length === 0) ||
      (field.type === 'consent' && val !== true) ||
      (field.type === 'matrix' &&
        (typeof val !== 'object' || Object.keys(val as Record<string, unknown>).length === 0));

    if (isRequired && isEmpty) {
      fieldErrors[field.id] =
        field.type === 'consent'
          ? `تأیید «${field.label}» الزامی است.`
          : `تکمیل فیلد «${field.label}» الزامی است.`;
      continue;
    }

    if (isEmpty) continue;

    // Pattern regex check
    if (ext?.patternRegex && typeof val === 'string') {
      try {
        const re = new RegExp(ext.patternRegex);
        if (!re.test(val.trim())) {
          fieldErrors[field.id] = ext.patternHintFa || `الگوی واردشده در «${field.label}» معتبر نیست.`;
          continue;
        }
      } catch {
        // Invalid regex pattern ignored safely
      }
    }

    // Matrix completeness check (if required, every row must have a choice)
    if (field.type === 'matrix' && isRequired && field.matrixRows && field.matrixRows.length > 0) {
      const mVal = val as Record<string, string>;
      const missingRow = field.matrixRows.find((row) => !mVal[row]);
      if (missingRow) {
        fieldErrors[field.id] = `پاسخ ردیف «${missingRow}» در ماتریس الزامی است.`;
        continue;
      }
    }

    // Repeating group structured validation (min/max items, required sub-fields, duplicates)
    if (field.type === 'repeating_group' && Array.isArray(val)) {
      const items = val as Array<Record<string, string>>;
      if (typeof ext?.minItems === 'number' && items.length < ext.minItems) {
        fieldErrors[field.id] = `حداقل ${ext.minItems} ردیف برای «${field.label}» الزامی است.`;
        continue;
      }
      if (typeof ext?.maxItems === 'number' && items.length > ext.maxItems) {
        fieldErrors[field.id] = `حداکثر ${ext.maxItems} ردیف برای «${field.label}» مجاز است.`;
        continue;
      }
      const reqSubs = ext?.requiredSubFieldIds ?? (field.repeatingSubFields?.map((s) => s.id) ?? []);
      const incompleteIdx = items.findIndex((item) =>
        reqSubs.some((subId) => !String(item[subId] ?? '').trim())
      );
      if (incompleteIdx !== -1 && isRequired) {
        fieldErrors[field.id] = `اطلاعات ردیف شماره ${incompleteIdx + 1} در «${field.label}» ناقص است.`;
        continue;
      }
      if (ext?.noDuplicateItems) {
        const seen = new Set<string>();
        for (const item of items) {
          const sig = reqSubs.map((s) => String(item[s] ?? '').trim().toLowerCase()).join('|');
          if (sig && seen.has(sig)) {
            fieldErrors[field.id] = `ردیف تکراری در «${field.label}» مجاز نیست.`;
            break;
          }
          seen.add(sig);
        }
      }
    }

    // Standard numeric & text bounds
    if (
      (field.type === 'short_text' || field.type === 'long_text' || field.type === 'address') &&
      typeof val === 'string'
    ) {
      if (typeof field.minLength === 'number' && val.trim().length < field.minLength) {
        fieldErrors[field.id] = `حداقل طول مجاز ${field.minLength} کاراکتر است.`;
      }
      if (typeof field.maxLength === 'number' && val.trim().length > field.maxLength) {
        fieldErrors[field.id] = `حداکثر طول مجاز ${field.maxLength} کاراکتر است.`;
      }
    }
    if (field.type === 'email' && typeof val === 'string' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
      fieldErrors[field.id] = 'قالب ایمیل معتبر نیست.';
    }
    if (field.type === 'url' && typeof val === 'string' && !/^https?:\/\/.+/i.test(val.trim())) {
      fieldErrors[field.id] = 'نشانی وب باید با http:// یا https:// شروع شود.';
    }
    if (
      field.type === 'number' ||
      field.type === 'rating' ||
      field.type === 'scale' ||
      field.type === 'satisfaction' ||
      field.type === 'nps' ||
      field.type === 'opinion_rating' ||
      ext?.extendedType === 'currency_toman' ||
      ext?.extendedType === 'percentage'
    ) {
      const num = Number(val);
      if (Number.isNaN(num)) {
        fieldErrors[field.id] = 'مقدار باید عددی باشد.';
      } else {
        const minLimit = field.type === 'nps' ? 0 : field.min;
        const maxLimit = field.type === 'nps' ? 10 : field.max;
        if (typeof minLimit === 'number' && num < minLimit) {
          fieldErrors[field.id] = `مقدار نمی‌تواند کمتر از ${minLimit} باشد.`;
        }
        if (typeof maxLimit === 'number' && num > maxLimit) {
          fieldErrors[field.id] = `مقدار نمی‌تواند بیشتر از ${maxLimit} باشد.`;
        }
      }
    }
    if (field.type === 'multiple_choice' && Array.isArray(val) && typeof field.maxSelections === 'number') {
      if (val.length > field.maxSelections) {
        fieldErrors[field.id] = `حداکثر ${field.maxSelections} گزینه قابل انتخاب است.`;
      }
    }
  }

  // Only run cross-field and reject_combination rules on full-form validation
  if (!params.onlyPageId) {
    for (const rule of params.version.crossFieldRules ?? []) {
      const a = evaluateAdvancedClause(
        { sourceFieldId: rule.fieldAId, operator: rule.operatorA, value: rule.valueA },
        effectiveAnswers
      );
      const b = evaluateAdvancedClause(
        { sourceFieldId: rule.fieldBId, operator: rule.operatorB, value: rule.valueB },
        effectiveAnswers
      );
      if (a && b) crossFieldErrors.push(rule.errorMessageFa);
    }
    for (const rule of params.conditionalRules.filter((r) => r.actionType === 'reject_combination')) {
      if (evaluateConditionGroup(rule.conditionGroup, effectiveAnswers)) {
        crossFieldErrors.push(rule.errorMessageFa || `ترکیب انتخاب‌شده در قاعده «${rule.name}» مجاز نیست.`);
      }
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0 && crossFieldErrors.length === 0,
    fieldErrors,
    crossFieldErrors,
    computedAnswers,
  };
}

export function validateFormStructureBeforePublish(params: {
  formCode: string;
  existingFormCodesInWorkspace: string[];
  version: FormVersion;
  pages: FormPage[];
  sections: FormSection[];
  conditionalRules: FormConditionalRule[];
  calculationRules: FormCalculationRule[];
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!params.formCode.trim()) {
    errors.push('کد فرم الزامی است.');
  } else if (params.existingFormCodesInWorkspace.includes(params.formCode.trim())) {
    errors.push(`کد فرم «${params.formCode}» در این فضای کاری تکراری است.`);
  }
  if (params.version.fields.length === 0) {
    errors.push('فرم برای انتشار باید حداقل یک فیلد داشته باشد.');
  }
  const cycleRes = detectFormRuleCycles({
    fields: params.version.fields,
    conditionalRules: params.conditionalRules,
    calculationRules: params.calculationRules,
  });
  errors.push(...cycleRes.errors);

  // Validate conditional rule operators & referenced fields
  const fieldIds = new Set(params.version.fields.map((f) => f.id));
  for (const rule of params.conditionalRules) {
    for (const cl of rule.conditionGroup.clauses) {
      if (!SUPPORTED_ADVANCED_OPERATORS.includes(cl.operator)) {
        errors.push(`عملگر نامعتبر «${cl.operator}» در قاعده «${rule.name}» پشتیبانی نمی‌شود.`);
      }
      if (!fieldIds.has(cl.sourceFieldId)) {
        errors.push(`فیلد مرجع «${cl.sourceFieldId}» در قاعده «${rule.name}» یافت نشد.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/** Instantiate a new FormDefinition + Pages + Sections + FieldExtensions + Calculations from a Template with freshly remapped IDs */
export function instantiateFormFromTemplate(params: {
  template: FormTemplate;
  workspaceId: string;
  ownerName: string;
  customTitle?: string;
  customCode?: string;
  nowIso: string;
}): {
  form: FormDefinition;
  pages: FormPage[];
  sections: FormSection[];
  fieldExtensions: FormFieldMetadataExtension[];
  calculationRules: FormCalculationRule[];
  formCode: string;
} {
  const formId = v2MakeId('form');
  const versionId = v2MakeId('fv');
  const formCode =
    params.customCode?.trim() ||
    `FRM-${params.template.code}-${Math.floor(100 + Math.random() * 900)}`;

  const pageIdByKey = new Map<string, string>();
  const pages: FormPage[] = params.template.pages.map((p, idx) => {
    const pid = v2MakeId('fpg');
    pageIdByKey.set(p.key, pid);
    return {
      id: pid,
      formId,
      formVersionId: versionId,
      title: p.title,
      description: p.description,
      order: idx + 1,
      required: p.required,
    };
  });

  const sectionIdByKey = new Map<string, string>();
  const sections: FormSection[] = params.template.sections.map((s, idx) => {
    const sid = v2MakeId('fsec');
    sectionIdByKey.set(s.key, sid);
    return {
      id: sid,
      formId,
      formVersionId: versionId,
      pageId: pageIdByKey.get(s.pageKey) ?? pages[0]?.id ?? '',
      title: s.title,
      description: s.description,
      order: idx + 1,
    };
  });

  const fieldIdByKey = new Map<string, string>();
  const fields: FormField[] = [];
  const fieldExtensions: FormFieldMetadataExtension[] = [];

  params.template.fields.forEach((tf, idx) => {
    const fid = v2MakeId('fld');
    fieldIdByKey.set(tf.key, fid);
    fields.push({
      id: fid,
      label: tf.label,
      description: tf.description,
      type: tf.type,
      required: tf.required,
      options: tf.options ? [...tf.options] : undefined,
      min: tf.min,
      max: tf.max,
      matrixRows: tf.matrixRows ? [...tf.matrixRows] : undefined,
      matrixCols: tf.matrixCols ? [...tf.matrixCols] : undefined,
      repeatingSubFields: tf.repeatingSubFields
        ? tf.repeatingSubFields.map((rs) => ({ ...rs }))
        : undefined,
      placeholder: tf.placeholder,
      order: idx + 1,
      includeInExport: tf.includeInExport,
    });
    fieldExtensions.push({
      fieldId: fid,
      formVersionId: versionId,
      pageId: pageIdByKey.get(tf.pageKey) ?? pages[0]?.id,
      sectionRefId: sectionIdByKey.get(tf.sectionKey),
      extendedType: tf.extendedType,
      minItems: tf.minItems,
      maxItems: tf.maxItems,
      readOnly: tf.extendedType === 'calculated' || tf.extendedType === 'hidden_calculated',
    });
  });

  const calculationRules: FormCalculationRule[] = [];
  for (const tc of params.template.calculations ?? []) {
    const targetFieldId = fieldIdByKey.get(tc.targetFieldKey);
    if (!targetFieldId) continue;
    calculationRules.push({
      id: v2MakeId('fcalc'),
      formId,
      formVersionId: versionId,
      targetFieldId,
      label: tc.label,
      operation: tc.operation,
      operandFieldIds: tc.operandFieldKeys
        .map((k) => fieldIdByKey.get(k))
        .filter((id): id is string => Boolean(id)),
      weights: tc.weights ? [...tc.weights] : undefined,
      constantValue: tc.constantValue,
      isCurrencyToman: tc.isCurrencyToman,
    });
  }

  const form: FormDefinition = {
    id: formId,
    workspaceId: params.workspaceId,
    title: params.customTitle?.trim() || `${params.template.name}`,
    description: params.template.description,
    category: params.template.category,
    ownerName: params.ownerName,
    purpose: params.template.purpose,
    status: 'draft',
    openAt: params.nowIso,
    closeAt: null,
    submissionsEnabled: false,
    preventDuplicateByParticipant: true,
    allowSubmissionEdit: true,
    allowWithdrawal: true,
    currentVersionId: versionId,
    versions: [
      {
        id: versionId,
        formId,
        versionNumber: 1,
        status: 'draft',
        fields,
        crossFieldRules: [],
        publishedAt: null,
        changeNote: `ایجادشده از الگوی «${params.template.name}»`,
      },
    ],
    createdAt: params.nowIso,
    updatedAt: params.nowIso,
  };

  return { form, pages, sections, fieldExtensions, calculationRules, formCode };
}

/** Real question-level & submission analytics for Forms 2.0 (never fabricates views or abandonment) */
export function computeFormAnalytics(params: {
  form: FormDefinition;
  submissions: FormSubmission[];
  versionIdFilter?: string;
}): {
  totalSubmissions: number;
  draftCount: number;
  submittedCount: number;
  withdrawnCount: number;
  approvedCount: number;
  rejectedCount: number;
  pendingReviewCount: number;
  byVersion: Array<{ versionId: string; versionNumber: number; count: number }>;
  questionStats: Array<{
    fieldId: string;
    label: string;
    type: FormField['type'];
    answeredCount: number;
    numericAverage: number | null;
    numericMin: number | null;
    numericMax: number | null;
    optionCounts: Array<{ option: string; count: number; percent: number }>;
  }>;
} {
  const scoped = params.submissions.filter(
    (s) =>
      s.formId === params.form.id &&
      (!params.versionIdFilter || s.formVersionId === params.versionIdFilter)
  );
  const submitted = scoped.filter((s) => s.status === 'submitted');
  const byVersion = params.form.versions.map((v) => ({
    versionId: v.id,
    versionNumber: v.versionNumber,
    count: params.submissions.filter((s) => s.formId === params.form.id && s.formVersionId === v.id)
      .length,
  }));

  const targetVersion =
    (params.versionIdFilter
      ? params.form.versions.find((v) => v.id === params.versionIdFilter)
      : params.form.versions.find((v) => v.id === params.form.currentVersionId)) ??
    params.form.versions[params.form.versions.length - 1];

  const questionStats = (targetVersion?.fields ?? [])
    .filter((f) => f.type !== 'section_heading' && f.type !== 'info_text' && f.type !== 'hidden')
    .map((f) => {
      const vals = submitted
        .map((s) => s.answers[f.id])
        .filter((v) => v !== undefined && v !== null && v !== '');
      const nums = vals.map(Number).filter((n) => Number.isFinite(n));
      const isNumeric =
        f.type === 'number' ||
        f.type === 'rating' ||
        f.type === 'scale' ||
        f.type === 'satisfaction' ||
        f.type === 'nps' ||
        f.type === 'opinion_rating';
      const dist = new Map<string, number>();
      if (
        f.type === 'single_choice' ||
        f.type === 'dropdown' ||
        f.type === 'yes_no' ||
        f.type === 'likert'
      ) {
        vals.forEach((v) => dist.set(String(v), (dist.get(String(v)) ?? 0) + 1));
      } else if (f.type === 'multiple_choice' || f.type === 'ranking') {
        vals.forEach((v) => {
          const arr = Array.isArray(v) ? v.map(String) : [String(v)];
          arr.forEach((item) => dist.set(item, (dist.get(item) ?? 0) + 1));
        });
      }
      const denom = vals.length || 1;
      return {
        fieldId: f.id,
        label: f.label,
        type: f.type,
        answeredCount: vals.length,
        numericAverage:
          isNumeric && nums.length > 0
            ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2))
            : null,
        numericMin: isNumeric && nums.length > 0 ? Math.min(...nums) : null,
        numericMax: isNumeric && nums.length > 0 ? Math.max(...nums) : null,
        optionCounts: Array.from(dist.entries()).map(([option, count]) => ({
          option,
          count,
          percent: Math.round((count / denom) * 100),
        })),
      };
    });

  return {
    totalSubmissions: scoped.length,
    draftCount: scoped.filter((s) => s.status === 'draft').length,
    submittedCount: submitted.length,
    withdrawnCount: scoped.filter((s) => s.status === 'withdrawn').length,
    approvedCount: submitted.filter((s) => s.reviewStatus === 'approved').length,
    rejectedCount: submitted.filter((s) => s.reviewStatus === 'rejected').length,
    pendingReviewCount: submitted.filter((s) => s.reviewStatus === 'pending').length,
    byVersion,
    questionStats,
  };
}

/* ==================== 2. Registrations 2.0 — Eligibility, Idempotent Approval & Confirmation ==================== */

export function evaluateRegistrationEligibility(params: {
  program: RegistrationProgram;
  participant: Participant;
  team?: Team | null;
  existingRegistrations: RegistrationRecord[];
  rules: RegistrationEligibilityRule[];
  submissionAnswers?: Record<string, unknown>;
  nowIsoDate: string;
}): { eligible: boolean; reasons: string[] } {
  const reasons: string[] = [];

  if (!params.program.isOpen) {
    reasons.push('پذیرش ثبت‌نام در این برنامه هم‌اکنون بسته است.');
  }
  if (params.program.openAt && params.nowIsoDate < params.program.openAt) {
    reasons.push(`بازه ثبت‌نام از تاریخ ${params.program.openAt} آغاز می‌شود.`);
  }
  if (params.program.closeAt && params.nowIsoDate > params.program.closeAt) {
    reasons.push(`مهلت ثبت‌نام در تاریخ ${params.program.closeAt} به پایان رسیده است.`);
  }

  // Per-participant active registrations limit
  const activeCount = params.existingRegistrations.filter(
    (r) =>
      r.programId === params.program.id &&
      r.participantId === params.participant.id &&
      r.status !== 'cancelled' &&
      r.status !== 'withdrawn' &&
      r.status !== 'rejected'
  ).length;
  if (activeCount >= params.program.maxRegistrationsPerParticipant) {
    reasons.push('حداکثر تعداد ثبت‌نام مجاز برای این شرکت‌کننده تکمیل شده است.');
  }

  // Team mode & team size check
  if (params.program.participantMode === 'team' && !params.team) {
    reasons.push('این برنامه صرفاً به‌صورت تیمی پذیرش دارد و انتخاب تیم الزامی است.');
  }
  if (params.team) {
    const memberCount = params.team.memberParticipantIds.length;
    if (memberCount < params.program.minTeamSize || memberCount > params.program.maxTeamSize) {
      reasons.push(
        `تعداد اعضای تیم (${memberCount}) باید بین ${params.program.minTeamSize} تا ${params.program.maxTeamSize} نفر باشد.`
      );
    }
  }

  for (const rule of params.rules.filter((r) => r.programId === params.program.id)) {
    if (rule.ruleType === 'participant_type_allowed' && rule.allowedParticipantTypes?.length) {
      if (!rule.allowedParticipantTypes.includes(params.participant.type)) {
        reasons.push(rule.descriptionFa || 'نوع شرکت‌کننده با شرایط برنامه سازگار نیست.');
      }
    }
    if (rule.ruleType === 'required_form_answer' && rule.fieldId && params.submissionAnswers) {
      if (String(params.submissionAnswers[rule.fieldId] ?? '') !== String(rule.expectedValue ?? '')) {
        reasons.push(rule.descriptionFa || 'پاسخ الزامی شرایط احراز در فرم رعایت نشده است.');
      }
    }
    if (rule.ruleType === 'required_consent' && rule.fieldId && params.submissionAnswers) {
      if (params.submissionAnswers[rule.fieldId] !== true) {
        reasons.push(rule.descriptionFa || 'تأیید رضایت‌نامه الزامی برنامه ثبت نشده است.');
      }
    }
  }

  return { eligible: reasons.length === 0, reasons };
}

/** Idempotent approval check: if already approved, returns ok:false with idempotentAlreadyApproved:true so capacity is NEVER double-consumed */
export function evaluateIdempotentRegistrationApproval(params: {
  program: RegistrationProgram;
  registrations: RegistrationRecord[];
  registrationId: string;
}): {
  canApprove: boolean;
  idempotentAlreadyApproved: boolean;
  reason?: string;
} {
  const reg = params.registrations.find(
    (r) => r.id === params.registrationId && r.programId === params.program.id
  );
  if (!reg) return { canApprove: false, idempotentAlreadyApproved: false, reason: 'رکورد ثبت‌نام یافت نشد.' };
  if (reg.status === 'approved') {
    return {
      canApprove: false,
      idempotentAlreadyApproved: true,
      reason: 'این ثبت‌نام قبلاً تأیید شده است (ظرفیت مجدداً مصرف نمی‌شود).',
    };
  }
  const consuming = new Set(params.program.capacityConsumingStatuses);
  const currentlyConsuming = consuming.has(reg.status);
  const consumedCount = params.registrations.filter(
    (r) => r.programId === params.program.id && consuming.has(r.status)
  ).length;

  if (!currentlyConsuming && params.program.capacity > 0 && consumedCount >= params.program.capacity) {
    return {
      canApprove: false,
      idempotentAlreadyApproved: false,
      reason: `ظرفیت برنامه (${params.program.capacity} نفر) تکمیل است. ابتدا ظرفیت آزاد شود یا در صف انتظار قرار دهید.`,
    };
  }
  return { canApprove: true, idempotentAlreadyApproved: false };
}

export function buildRegistrationConfirmation(params: {
  workspaceId: string;
  registration: RegistrationRecord;
  eligibleSessionIds?: string[];
  nowIso: string;
}): RegistrationConfirmation {
  const codeSuffix = params.registration.id.slice(-5).toUpperCase();
  return {
    id: v2MakeId('rconf'),
    workspaceId: params.workspaceId,
    registrationId: params.registration.id,
    programId: params.registration.programId,
    participantId: params.registration.participantId,
    teamId: params.registration.teamId,
    confirmationNumber: `CNF-${params.registration.targetType.slice(0, 3).toUpperCase()}-${codeSuffix}`,
    eligibleTargetType: params.registration.targetType,
    eligibleTargetId: params.registration.targetId,
    eligibleSessionIds: params.eligibleSessionIds ?? [],
    status: 'active',
    checkInEligible: params.registration.status === 'approved',
    issuedAt: params.nowIso,
    cancelledAt: null,
  };
}

export function canTransitionExtendedRegistrationStatus(
  from: ExtendedRegistrationStatus,
  to: ExtendedRegistrationStatus
): boolean {
  const map: Record<ExtendedRegistrationStatus, ExtendedRegistrationStatus[]> = {
    draft: ['submitted', 'cancelled', 'withdrawn', 'expired'],
    submitted: ['pending_review', 'changes_requested', 'approved', 'rejected', 'waitlisted', 'cancelled', 'withdrawn'],
    pending_review: ['changes_requested', 'approved', 'rejected', 'waitlisted', 'cancelled', 'withdrawn'],
    changes_requested: ['submitted', 'pending_review', 'cancelled', 'withdrawn', 'expired'],
    approved: ['cancelled', 'withdrawn'],
    rejected: ['pending_review'],
    waitlisted: ['approved', 'pending_review', 'cancelled', 'withdrawn', 'rejected', 'expired'],
    cancelled: [],
    withdrawn: [],
    expired: [],
  };
  return (map[from] ?? []).includes(to);
}

/* ==================== 3. Surveys 2.0 — Matrix/Ranking Analytics, Suppression & CRM Isolation ==================== */

export interface SurveyAdvancedAnalytics {
  totalResponses: number;
  invitedCount: number;
  respondedInvitationCount: number;
  nonResponseCount: number;
  responseRatePercent: number | null;
  suppressedByPrivacyThreshold: boolean;
  matrixSummaries: Array<{
    fieldId: string;
    label: string;
    rows: Array<{ rowLabel: string; colCounts: Record<string, number>; total: number }>;
  }>;
  rankingSummaries: Array<{
    fieldId: string;
    label: string;
    items: Array<{ option: string; averageRank: number; firstPlaceCount: number }>;
  }>;
}

export function computeSurveyAdvancedAnalytics(params: {
  survey: SurveyDefinition;
  version: FormVersion;
  responses: SurveyResponseRecord[];
  invitations: SurveyInvitation[];
  suppressionThreshold?: number;
}): SurveyAdvancedAnalytics {
  const submitted = params.responses.filter(
    (r) => r.surveyId === params.survey.id && r.status === 'submitted'
  );
  const scopedInvites = params.invitations.filter((i) => i.surveyId === params.survey.id);
  const invitedCount = Math.max(scopedInvites.length, params.survey.invitedParticipantIds.length);
  const respondedInvitationCount = scopedInvites.filter((i) => i.status === 'responded').length;
  const effectiveResponded = Math.max(respondedInvitationCount, submitted.length);
  const nonResponseCount = invitedCount > 0 ? Math.max(0, invitedCount - effectiveResponded) : 0;
  const responseRatePercent =
    invitedCount > 0 ? Math.min(100, Math.round((submitted.length / invitedCount) * 100)) : null;

  const threshold = params.suppressionThreshold ?? 0;
  const suppressedByPrivacyThreshold =
    params.survey.anonymous && threshold > 0 && submitted.length > 0 && submitted.length < threshold;

  const matrixSummaries = params.version.fields
    .filter((f) => f.type === 'matrix')
    .map((f) => {
      const rows = (f.matrixRows ?? []).map((rowLabel) => {
        const colCounts: Record<string, number> = {};
        for (const col of f.matrixCols ?? []) colCounts[col] = 0;
        let total = 0;
        if (!suppressedByPrivacyThreshold) {
          for (const resp of submitted) {
            const m = resp.answers[f.id] as Record<string, string> | undefined;
            const chosen = m?.[rowLabel];
            if (chosen) {
              colCounts[chosen] = (colCounts[chosen] ?? 0) + 1;
              total += 1;
            }
          }
        }
        return { rowLabel, colCounts, total };
      });
      return { fieldId: f.id, label: f.label, rows };
    });

  const rankingSummaries = params.version.fields
    .filter((f) => f.type === 'ranking')
    .map((f) => {
      const rankSums = new Map<string, { sum: number; count: number; first: number }>();
      for (const opt of f.options ?? []) rankSums.set(opt, { sum: 0, count: 0, first: 0 });
      if (!suppressedByPrivacyThreshold) {
        for (const resp of submitted) {
          const val = resp.answers[f.id];
          const arr = Array.isArray(val) ? val.map(String) : [];
          arr.forEach((opt, idx) => {
            const cur = rankSums.get(opt) ?? { sum: 0, count: 0, first: 0 };
            cur.sum += idx + 1;
            cur.count += 1;
            if (idx === 0) cur.first += 1;
            rankSums.set(opt, cur);
          });
        }
      }
      const items = Array.from(rankSums.entries())
        .map(([option, st]) => ({
          option,
          averageRank: st.count > 0 ? Number((st.sum / st.count).toFixed(2)) : 0,
          firstPlaceCount: st.first,
        }))
        .sort((a, b) => (a.averageRank || 999) - (b.averageRank || 999));
      return { fieldId: f.id, label: f.label, items };
    });

  return {
    totalResponses: submitted.length,
    invitedCount,
    respondedInvitationCount,
    nonResponseCount,
    responseRatePercent,
    suppressedByPrivacyThreshold,
    matrixSummaries,
    rankingSummaries,
  };
}

/** Enforces strict anonymity: anonymous survey responses can NEVER be resolved into CRM Contacts/Leads */
export function canLinkSurveyResponseToCrm(survey: SurveyDefinition): {
  allowed: boolean;
  reason?: string;
} {
  if (survey.anonymous) {
    return {
      allowed: false,
      reason: 'پاسخ‌های نظرسنجی ناشناس هرگز قابل اتصال به مخاطب یا سرنخ CRM نیستند.',
    };
  }
  return { allowed: true };
}

/* ==================== 4. Events 2.0 — Schedule Conflicts, Session Enrollment & Check-In Guards ==================== */

export interface EventScheduleConflict {
  type: 'venue_conflict' | 'speaker_conflict';
  sessionAId: string;
  sessionBId: string;
  sessionATitle: string;
  sessionBTitle: string;
  resourceId: string;
  detailFa: string;
}

export function detectEventScheduleConflicts(params: {
  sessions: EventSession[];
  sessionExtensions: EventSessionExtension[];
}): EventScheduleConflict[] {
  const extBySession = new Map(params.sessionExtensions.map((e) => [e.sessionId, e]));
  const conflicts: EventScheduleConflict[] = [];

  const overlaps = (a: EventSession, b: EventSession) =>
    a.startAt < b.endAt && b.startAt < a.endAt;

  for (let i = 0; i < params.sessions.length; i++) {
    for (let j = i + 1; j < params.sessions.length; j++) {
      const a = params.sessions[i];
      const b = params.sessions[j];
      const extA = extBySession.get(a.id);
      const extB = extBySession.get(b.id);
      if (extA?.sessionStatus === 'cancelled' || extB?.sessionStatus === 'cancelled') continue;
      if (!overlaps(a, b)) continue;

      if (extA?.venueId && extB?.venueId && extA.venueId === extB.venueId) {
        conflicts.push({
          type: 'venue_conflict',
          sessionAId: a.id,
          sessionBId: b.id,
          sessionATitle: a.title,
          sessionBTitle: b.title,
          resourceId: extA.venueId,
          detailFa: `تداخل سالن/مکان میان نشست «${a.title}» و «${b.title}» در بازه زمانی هم‌پوشان.`,
        });
      }

      const speakersA = new Set(extA?.speakerIds ?? []);
      for (const spId of extB?.speakerIds ?? []) {
        if (speakersA.has(spId)) {
          conflicts.push({
            type: 'speaker_conflict',
            sessionAId: a.id,
            sessionBId: b.id,
            sessionATitle: a.title,
            sessionBTitle: b.title,
            resourceId: spId,
            detailFa: `تداخل برنامه سخنران میان نشست «${a.title}» و «${b.title}».`,
          });
        }
      }
    }
  }
  return conflicts;
}

export function validateEventSessionEnrollment(params: {
  event: EventRecord;
  session: EventSession;
  sessionExtension?: EventSessionExtension;
  participantId: string;
  eventRegistrations: RegistrationRecord[];
  existingEnrollments: EventSessionEnrollment[];
}): {
  ok: boolean;
  targetStatus?: 'enrolled' | 'waitlisted';
  registrationId?: string;
  reason?: string;
} {
  if (params.sessionExtension?.sessionStatus === 'cancelled') {
    return { ok: false, reason: 'این نشست لغو شده و امکان ثبت‌نام در آن وجود ندارد.' };
  }
  const approvedReg = params.eventRegistrations.find(
    (r) =>
      r.targetType === 'event' &&
      r.targetId === params.event.id &&
      r.participantId === params.participantId &&
      r.status === 'approved'
  );
  if ((params.sessionExtension?.requiresEventRegistration ?? true) && !approvedReg) {
    return {
      ok: false,
      reason: 'برای انتخاب نشست، ابتدا ثبت‌نام رویداد شرکت‌کننده باید در وضعیت «تأییدشده» باشد.',
    };
  }
  const duplicate = params.existingEnrollments.find(
    (e) =>
      e.sessionId === params.session.id &&
      e.participantId === params.participantId &&
      e.status !== 'cancelled'
  );
  if (duplicate) {
    return { ok: false, reason: 'این شرکت‌کننده قبلاً در این نشست ثبت‌نام شده است.' };
  }
  const occupied = params.existingEnrollments.filter(
    (e) => e.sessionId === params.session.id && (e.status === 'enrolled' || e.status === 'attended')
  ).length;

  if (params.session.capacity > 0 && occupied >= params.session.capacity) {
    if (params.sessionExtension?.waitlistEnabled) {
      return {
        ok: true,
        targetStatus: 'waitlisted',
        registrationId: approvedReg?.id ?? '',
      };
    }
    return {
      ok: false,
      reason: `ظرفیت نشست «${params.session.title}» (${params.session.capacity} نفر) تکمیل شده است.`,
    };
  }

  return {
    ok: true,
    targetStatus: 'enrolled',
    registrationId: approvedReg?.id ?? '',
  };
}

export function validateEventCheckIn(params: {
  eventId: string;
  sessionId: string | null;
  participantId: string;
  existingAttendances: EventAttendanceRecord[];
  status: 'checked_in' | 'no_show' | 'cancelled';
}): { ok: boolean; reason?: string } {
  if (params.status === 'checked_in') {
    const dup = params.existingAttendances.find(
      (a) =>
        a.eventId === params.eventId &&
        a.sessionId === params.sessionId &&
        a.participantId === params.participantId &&
        a.status === 'checked_in'
    );
    if (dup) {
      return { ok: false, reason: 'ورود (Check-In) این شرکت‌کننده قبلاً برای این رویداد/نشست ثبت شده است.' };
    }
  }
  return { ok: true };
}

/* ==================== 5. Competitions 2.0 — Conflicts, Multi-Round Scoring, Tie-Breaks & Appeals ==================== */

export function detectJudgeEntryConflict(params: {
  competition: CompetitionRecord;
  judgeId: string;
  entry: CompetitionEntry;
  participants: Participant[];
  teams: Team[];
  declaredConflicts: JudgeConflictDeclaration[];
}): { hasConflict: boolean; reason?: string; conflictRecord?: JudgeConflictDeclaration } {
  // 1. Check explicit conflict declarations (unless authorized_exception)
  const declared = params.declaredConflicts.find(
    (c) =>
      c.competitionId === params.competition.id &&
      c.judgeId === params.judgeId &&
      c.entryId === params.entry.id &&
      c.status === 'active_block'
  );
  if (declared) {
    return {
      hasConflict: true,
      reason: `تعارض منافع اعلام‌شده: ${declared.reasonDetail}`,
      conflictRecord: declared,
    };
  }

  // 2. Auto-detect if judge email matches entry participant or any team member
  const judge = params.competition.judges.find((j) => j.id === params.judgeId);
  if (judge && judge.email) {
    const judgeEmail = judge.email.trim().toLowerCase();
    const entryPart = params.participants.find((p) => p.id === params.entry.participantId);
    if (entryPart && entryPart.email.trim().toLowerCase() === judgeEmail) {
      return {
        hasConflict: true,
        reason: 'تعارض منافع خودکار: داور همان شرکت‌کننده ارسال‌کننده اثر است.',
      };
    }
    if (params.entry.teamId) {
      const team = params.teams.find((t) => t.id === params.entry.teamId);
      if (team) {
        const memberEmails = team.memberParticipantIds
          .map((pid) => params.participants.find((p) => p.id === pid)?.email?.trim().toLowerCase())
          .filter(Boolean);
        if (memberEmails.includes(judgeEmail)) {
          return {
            hasConflict: true,
            reason: `تعارض منافع خودکار: داور عضو تیم شرکت‌کننده «${team.name}» است.`,
          };
        }
      }
    }
  }

  return { hasConflict: false };
}

export function computeRoundRankingsWithTieBreak(params: {
  competition: CompetitionRecord;
  category: CompetitionCategory;
  round: CompetitionRound;
  entries: CompetitionEntry[];
  evaluations: JudgeEvaluation[];
  roundEvaluationIds?: Set<string>;
  declaredConflicts: JudgeConflictDeclaration[];
}): Array<{
  entryId: string;
  entryTitle: string;
  participantId: string;
  teamId?: string;
  rank: number;
  isTied: boolean;
  finalScore: number;
  evaluationCount: number;
  meetsMinEvaluations: boolean;
  firstCriterionAvg: number;
  awardLabel?: string;
}> {
  const eligibleSet = new Set(params.round.eligibleEntryIds);
  const eligibleEntries = params.entries.filter(
    (e) =>
      e.competitionId === params.competition.id &&
      e.categoryId === params.category.id &&
      (eligibleSet.size === 0 || eligibleSet.has(e.id)) &&
      e.status !== 'draft' &&
      e.status !== 'withdrawn' &&
      e.status !== 'disqualified'
  );

  const firstCriterionId = params.category.criteria[0]?.id;

  const rows = eligibleEntries.map((entry) => {
    const validEvals = params.evaluations.filter((ev) => {
      if (ev.competitionId !== params.competition.id || ev.entryId !== entry.id || !ev.submittedFinal) {
        return false;
      }
      if (params.roundEvaluationIds && params.roundEvaluationIds.size > 0 && !params.roundEvaluationIds.has(ev.id)) {
        return false;
      }
      const blocked = params.declaredConflicts.some(
        (c) =>
          c.competitionId === params.competition.id &&
          c.judgeId === ev.judgeId &&
          c.entryId === entry.id &&
          c.status === 'active_block'
      );
      return !blocked;
    });

    const meetsMinEvaluations = validEvals.length >= params.round.minEvaluationsRequired;
    const avgScore =
      validEvals.length > 0
        ? Number((validEvals.reduce((s, ev) => s + ev.weightedTotal, 0) / validEvals.length).toFixed(2))
        : 0;
    const firstCriterionAvg =
      firstCriterionId && validEvals.length > 0
        ? Number(
            (
              validEvals.reduce((s, ev) => s + Number(ev.scoresByCriterion[firstCriterionId] ?? 0), 0) /
              validEvals.length
            ).toFixed(2)
          )
        : 0;
    const finalScore = Number(Math.max(0, avgScore + (entry.manualAdjustment ?? 0)).toFixed(2));

    return {
      entryId: entry.id,
      entryTitle: entry.title,
      participantId: entry.participantId,
      teamId: entry.teamId,
      rank: 0,
      isTied: false,
      finalScore,
      evaluationCount: validEvals.length,
      meetsMinEvaluations,
      firstCriterionAvg,
    };
  });

  rows.sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    if (params.round.tieBreakerPolicy === 'highest_first_criterion' && b.firstCriterionAvg !== a.firstCriterionAvg) {
      return b.firstCriterionAvg - a.firstCriterionAvg;
    }
    if (params.round.tieBreakerPolicy === 'most_evaluations' && b.evaluationCount !== a.evaluationCount) {
      return b.evaluationCount - a.evaluationCount;
    }
    return a.entryId.localeCompare(b.entryId);
  });

  for (let i = 0; i < rows.length; i++) {
    const prev = i > 0 ? rows[i - 1] : null;
    const tiedWithPrev =
      prev !== null &&
      rows[i].finalScore === prev.finalScore &&
      (params.round.tieBreakerPolicy === 'shared_rank' ||
        (params.round.tieBreakerPolicy === 'highest_first_criterion' &&
          rows[i].firstCriterionAvg === prev.firstCriterionAvg) ||
        (params.round.tieBreakerPolicy === 'most_evaluations' &&
          rows[i].evaluationCount === prev.evaluationCount));

    if (tiedWithPrev && prev) {
      rows[i].rank = prev.rank;
      rows[i].isTied = true;
      prev.isTied = true;
    } else {
      rows[i].rank = i + 1;
    }
  }

  return rows.map((r) => ({
    ...r,
    awardLabel:
      r.rank === 1 && r.finalScore > 0
        ? 'رتبه اول (برگزیده طلایی)'
        : r.rank === 2 && r.finalScore > 0
          ? 'رتبه دوم (برگزیده نقره‌ای)'
          : r.rank === 3 && r.finalScore > 0
            ? 'رتبه سوم (برگزیده برنزی)'
            : undefined,
  }));
}

export function selectAdvancingEntriesForRound(params: {
  round: CompetitionRound;
  rankings: Array<{ entryId: string; rank: number; finalScore: number; meetsMinEvaluations: boolean }>;
}): string[] {
  const qualified = params.rankings.filter((r) => r.meetsMinEvaluations);
  if (params.round.advancementPolicy === 'top_n') {
    const topN = params.round.advancementTopN ?? 3;
    return qualified.filter((r) => r.rank <= topN).map((r) => r.entryId);
  }
  if (params.round.advancementPolicy === 'min_score') {
    const minScore = params.round.advancementMinScore ?? 70;
    return qualified.filter((r) => r.finalScore >= minScore).map((r) => r.entryId);
  }
  return params.round.advancedEntryIds;
}

export function buildAmendedResultSnapshotFromAppeal(params: {
  previousSnapshot: CompetitionResultSnapshot;
  appeal: CompetitionAppeal;
  updatedRankings: CompetitionResultSnapshot['rankings'];
  approvedByName: string;
  revisionReason: string;
  nowIso: string;
}): CompetitionResultSnapshot {
  return {
    id: v2MakeId('rsnap'),
    workspaceId: params.previousSnapshot.workspaceId,
    competitionId: params.previousSnapshot.competitionId,
    categoryId: params.previousSnapshot.categoryId,
    roundId: params.previousSnapshot.roundId,
    revisionNumber: params.previousSnapshot.revisionNumber + 1,
    scoringConfigSummary: params.previousSnapshot.scoringConfigSummary,
    tieBreakerApplied: params.previousSnapshot.tieBreakerApplied,
    rankings: params.updatedRankings,
    approvedByName: params.approvedByName,
    publishedAt: params.nowIso,
    supersedesSnapshotId: params.previousSnapshot.id,
    revisionReason: `اصلاح نتیجه پیرو رسیدگی به اعتراض (${params.appeal.id}): ${params.revisionReason}`,
  };
}

/* ==================== 6. Challenges 2.0 — Milestone Cycles, Weighted Progress, Idempotent Awards & Leaderboard ==================== */

export function detectChallengeMilestoneCycles(
  extensions: ChallengeMilestoneExtension[]
): string[] {
  const adj = new Map<string, string[]>();
  for (const ext of extensions) {
    adj.set(ext.milestoneId, ext.prerequisiteMilestoneIds ?? []);
  }
  const visited = new Set<string>();
  const stack = new Set<string>();
  const circular = new Set<string>();

  const dfs = (id: string) => {
    visited.add(id);
    stack.add(id);
    for (const pre of adj.get(id) ?? []) {
      if (!adj.has(pre)) continue;
      if (!visited.has(pre)) {
        dfs(pre);
      } else if (stack.has(pre)) {
        circular.add(id);
        circular.add(pre);
      }
    }
    stack.delete(id);
  };

  for (const id of adj.keys()) {
    if (!visited.has(id)) dfs(id);
  }
  return Array.from(circular);
}

export function computeChallengeProgressV2(params: {
  challenge: ChallengeRecord;
  participation: ChallengeParticipation;
  progressRecords: ChallengeProgressRecord[];
  evidences: ChallengeEvidenceSubmission[];
  milestoneExtensions: ChallengeMilestoneExtension[];
  policy?: ChallengePolicyExtension;
}): {
  completedMilestoneIds: string[];
  blockedByPrerequisiteMilestoneIds: string[];
  approvedQuantity: number;
  rawCompletionPercent: number;
  displayCompletionPercent: number;
  isCompletedByRules: boolean;
  approvedEvidenceCount: number;
  pendingEvidenceCount: number;
} {
  const extMap = new Map(params.milestoneExtensions.map((e) => [e.milestoneId, e]));
  const myProgress = params.progressRecords.filter(
    (p) => p.participationId === params.participation.id && p.challengeId === params.challenge.id
  );
  const myEvidences = params.evidences.filter(
    (e) => e.participationId === params.participation.id && e.challengeId === params.challenge.id
  );

  // Deduplicate by record ID to guarantee zero double-counting
  const approvedProgress = Array.from(
    new Map(
      myProgress
        .filter((p) => p.reviewStatus === 'approved' || p.reviewStatus === 'auto_approved')
        .map((p) => [p.id, p])
    ).values()
  );
  const approvedEvidences = myEvidences.filter((e) => e.reviewStatus === 'approved');
  const pendingEvidences = myEvidences.filter((e) => e.reviewStatus === 'pending');

  // Step 1: raw milestone satisfaction
  const rawSatisfied = new Set<string>();
  for (const ms of params.challenge.milestones) {
    const msDelta = approvedProgress
      .filter((p) => p.milestoneId === ms.id)
      .reduce((s, p) => s + p.valueDelta, 0);
    const hasApprovedEv = approvedEvidences.some((e) => e.milestoneId === ms.id);
    const qtyOk = ms.targetValue <= 0 || msDelta >= ms.targetValue;
    const evOk = !ms.requiresEvidence || hasApprovedEv;
    if (qtyOk && evOk) rawSatisfied.add(ms.id);
  }

  // Step 2: enforce prerequisite milestone dependencies
  const completedMilestoneIds: string[] = [];
  const blockedByPrerequisiteMilestoneIds: string[] = [];
  for (const ms of [...params.challenge.milestones].sort((a, b) => a.order - b.order)) {
    if (!rawSatisfied.has(ms.id)) continue;
    const prereqs = extMap.get(ms.id)?.prerequisiteMilestoneIds ?? [];
    const allPrereqsMet = prereqs.every((preId) => completedMilestoneIds.includes(preId));
    if (allPrereqsMet) {
      completedMilestoneIds.push(ms.id);
    } else {
      blockedByPrerequisiteMilestoneIds.push(ms.id);
    }
  }

  const approvedQuantity = approvedProgress.reduce((s, p) => s + p.valueDelta, 0);

  let rawPercent = 0;
  if (
    (params.challenge.progressMode === 'milestones' ||
      params.challenge.progressMode === 'approved_evidence') &&
    params.challenge.milestones.length > 0
  ) {
    const totalWeight = params.challenge.milestones.reduce(
      (s, ms) => s + (extMap.get(ms.id)?.weightPercent ?? 0),
      0
    );
    if (totalWeight > 0) {
      const doneWeight = completedMilestoneIds.reduce(
        (s, msId) => s + (extMap.get(msId)?.weightPercent ?? 0),
        0
      );
      rawPercent = Math.round((doneWeight / totalWeight) * 100);
    } else {
      rawPercent = Math.round((completedMilestoneIds.length / params.challenge.milestones.length) * 100);
    }
  } else if (params.challenge.targetQuantity > 0) {
    rawPercent = Math.round((approvedQuantity / params.challenge.targetQuantity) * 100);
  }

  const allowOver = params.policy?.allowOverachievement ?? false;
  const displayCompletionPercent = allowOver ? rawPercent : Math.min(100, rawPercent);

  return {
    completedMilestoneIds,
    blockedByPrerequisiteMilestoneIds,
    approvedQuantity,
    rawCompletionPercent: rawPercent,
    displayCompletionPercent,
    isCompletedByRules: displayCompletionPercent >= params.challenge.completionThresholdPercent,
    approvedEvidenceCount: approvedEvidences.length,
    pendingEvidenceCount: pendingEvidences.length,
  };
}

/** Idempotent achievement award check — guarantees an achievement is NEVER duplicated for the same qualifying event */
export function evaluateAchievementAwardIdempotency(params: {
  existingAwards: ChallengeAchievementAward[];
  achievementDef: ChallengeAchievementDef;
  participationId: string;
  qualifyingEventKey: string;
}): { canAward: boolean; reason?: string } {
  const dup = params.existingAwards.find(
    (a) =>
      a.achievementDefId === params.achievementDef.id &&
      a.participationId === params.participationId &&
      a.qualifyingEventKey === params.qualifyingEventKey
  );
  if (dup) {
    return { canAward: false, reason: 'این نشان/دستاورد قبلاً برای این رویداد واجد شرایط اعطا شده است.' };
  }
  return { canAward: true };
}

export function computeOptionalChallengeLeaderboard(params: {
  challenge: ChallengeRecord;
  participations: ChallengeParticipation[];
  progressRecords: ChallengeProgressRecord[];
  evidences: ChallengeEvidenceSubmission[];
  milestoneExtensions: ChallengeMilestoneExtension[];
  policy?: ChallengePolicyExtension;
}): {
  enabled: boolean;
  rows: Array<{
    rank: number;
    participationId: string;
    participantId: string;
    teamId?: string;
    completionPercent: number;
    approvedQuantity: number;
    completedMilestonesCount: number;
  }>;
} {
  if (!params.challenge.rankingEnabled) {
    return { enabled: false, rows: [] };
  }

  const active = params.participations.filter(
    (p) => p.challengeId === params.challenge.id && p.status !== 'withdrawn'
  );

  const scored = active.map((part) => {
    const prog = computeChallengeProgressV2({
      challenge: params.challenge,
      participation: part,
      progressRecords: params.progressRecords,
      evidences: params.evidences,
      milestoneExtensions: params.milestoneExtensions,
      policy: params.policy,
    });
    return {
      rank: 0,
      participationId: part.id,
      participantId: part.participantId,
      teamId: part.teamId,
      completionPercent: prog.displayCompletionPercent,
      approvedQuantity: prog.approvedQuantity,
      completedMilestonesCount: prog.completedMilestoneIds.length,
    };
  });

  scored.sort(
    (a, b) =>
      b.completionPercent - a.completionPercent ||
      b.approvedQuantity - a.approvedQuantity ||
      b.completedMilestonesCount - a.completedMilestonesCount
  );

  for (let i = 0; i < scored.length; i++) {
    if (
      i > 0 &&
      scored[i].completionPercent === scored[i - 1].completionPercent &&
      scored[i].approvedQuantity === scored[i - 1].approvedQuantity
    ) {
      scored[i].rank = scored[i - 1].rank;
    } else {
      scored[i].rank = i + 1;
    }
  }

  return { enabled: true, rows: scored };
}

/* ==================== 7. Shared Cross-Module Link Registry Validator ==================== */

export function validateDomainEntityLink(params: {
  candidate: Omit<DomainEntityLink, 'id' | 'createdAt'>;
  existingLinks: DomainEntityLink[];
  sourceWorkspaceId: string;
  targetWorkspaceId: string;
}): { ok: boolean; reason?: string } {
  if (params.sourceWorkspaceId !== params.candidate.workspaceId || params.targetWorkspaceId !== params.candidate.workspaceId) {
    return {
      ok: false,
      reason: 'پیوند میان موجودیت‌های دو فضای کاری متفاوت مجاز نیست (مرز ایزوله‌سازی فضای کاری).',
    };
  }
  if (
    params.candidate.sourceModule === params.candidate.targetModule &&
    params.candidate.sourceEntityType === params.candidate.targetEntityType &&
    params.candidate.sourceEntityId === params.candidate.targetEntityId
  ) {
    return { ok: false, reason: 'پیوند یک موجودیت به خودش مجاز نیست.' };
  }
  const dup = params.existingLinks.find(
    (l) =>
      l.workspaceId === params.candidate.workspaceId &&
      l.sourceModule === params.candidate.sourceModule &&
      l.sourceEntityType === params.candidate.sourceEntityType &&
      l.sourceEntityId === params.candidate.sourceEntityId &&
      l.targetModule === params.candidate.targetModule &&
      l.targetEntityType === params.candidate.targetEntityType &&
      l.targetEntityId === params.candidate.targetEntityId &&
      l.relationshipType === params.candidate.relationshipType
  );
  if (dup) {
    return { ok: false, reason: 'این پیوند بین‌ماژولی قبلاً ثبت شده است.' };
  }
  return { ok: true };
}
