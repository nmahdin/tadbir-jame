import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  GitBranch,
  Layers,
  Plus,
  Rocket,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
  Zap,
} from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';
import { Button } from '../../../components/ui/Button';
import { CustomSelect } from '../../../components/ui/CustomSelect';
import { Checkbox } from '../../../components/ui/Checkbox';
import { ToggleSwitch } from '../../../components/ui/ToggleSwitch';
import {
  OceanField,
  OceanInput,
  OceanPanel,
  OceanStatusBadge,
  OceanTextarea,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { useWorkflows } from '../useWorkflows';
import { deepCloneSnapshot, validateWorkflowSnapshot, wfMakeId } from '../engine';
import {
  ACTION_KEY_LABELS,
  APPROVAL_MODE_LABELS,
  ASSIGNMENT_STRATEGY_LABELS,
  CONDITION_OPERATOR_LABELS,
  WORKFLOW_STEP_TYPE_LABELS,
  WORKFLOW_TRANSITION_TYPE_LABELS,
  WORKFLOW_TRIGGER_TYPE_LABELS,
  WORKFLOW_VERSION_STATUS_LABELS,
  type ApprovalMode,
  type AssignmentRuleStrategy,
  type TimeoutActionType,
  type WorkflowActionKey,
  type WorkflowConditionOperator,
  type WorkflowConfigurationSnapshot,
  type WorkflowSourceModule,
  type WorkflowStep,
  type WorkflowStepType,
  type WorkflowTransitionType,
  type WorkflowTriggerType,
  type WorkflowVariableType,
} from '../types';

function createBlankWorkflowSnapshot(): WorkflowConfigurationSnapshot {
  const startId = wfMakeId('wstep');
  const appId = wfMakeId('wstep');
  const endOkId = wfMakeId('wstep');
  const endRejId = wfMakeId('wstep');
  const asgId = wfMakeId('wasg');
  const tmoId = wfMakeId('wtmo');

  return {
    variables: [
      {
        key: 'requestTitle',
        label: 'عنوان درخواست',
        type: 'text',
        required: true,
        defaultValue: 'درخواست جدید',
        source: 'manual',
      },
      {
        key: 'amount',
        label: 'مبلغ یا مقدار عددی',
        type: 'number',
        required: false,
        defaultValue: 0,
        source: 'manual',
      },
    ],
    assignmentRules: [
      {
        id: asgId,
        workflowVersionId: 'draft',
        name: 'تأییدکننده پیش‌فرض',
        strategy: 'specific_user',
        targetUserIds: ['user-sara'],
        orderedApproverNames: { 'user-sara': 'سارا رضایی' },
      },
    ],
    timeoutRules: [
      {
        id: tmoId,
        workflowVersionId: 'draft',
        name: 'مهلت ۲۴ ساعته',
        deadlineHours: 24,
        escalationDelayHours: 12,
        action: 'reassign',
        escalateToUserId: 'user-amir',
        escalateToUserName: 'امیرحسین کاظمی',
      },
    ],
    conditions: [],
    actions: [],
    steps: [
      {
        id: startId,
        workflowVersionId: 'draft',
        key: 'start',
        name: 'شروع فرآیند',
        description: 'نقطه آغاز اجرای گردش کار',
        stepType: 'start',
        configuration: {},
        order: 1,
        createdAt: new Date().toISOString().slice(0, 10),
      },
      {
        id: appId,
        workflowVersionId: 'draft',
        key: 'primary_approval',
        name: 'بررسی و تأیید مسئول',
        description: 'تأیید صریح درخواست توسط مسئول مجاز',
        stepType: 'approval',
        configuration: { approvalMode: 'single', allowRequestChanges: true },
        assignmentRuleId: asgId,
        timeoutRuleId: tmoId,
        order: 2,
        createdAt: new Date().toISOString().slice(0, 10),
      },
      {
        id: endOkId,
        workflowVersionId: 'draft',
        key: 'end_completed',
        name: 'پایان (تکمیل‌شده)',
        description: 'خاتمه موفق فرآیند',
        stepType: 'end',
        configuration: { endOutcome: 'completed' },
        order: 3,
        createdAt: new Date().toISOString().slice(0, 10),
      },
      {
        id: endRejId,
        workflowVersionId: 'draft',
        key: 'end_rejected',
        name: 'پایان (ردشده)',
        description: 'خاتمه با وضعیت ردشده',
        stepType: 'end',
        configuration: { endOutcome: 'rejected' },
        order: 4,
        createdAt: new Date().toISOString().slice(0, 10),
      },
    ],
    transitions: [
      {
        id: wfMakeId('wtr'),
        workflowVersionId: 'draft',
        sourceStepId: startId,
        targetStepId: appId,
        label: 'ارسال برای تأیید',
        transitionType: 'unconditional',
        priority: 1,
        isDefault: true,
      },
      {
        id: wfMakeId('wtr'),
        workflowVersionId: 'draft',
        sourceStepId: appId,
        targetStepId: endOkId,
        label: 'تأیید شد',
        transitionType: 'approval',
        priority: 1,
        isDefault: false,
      },
      {
        id: wfMakeId('wtr'),
        workflowVersionId: 'draft',
        sourceStepId: appId,
        targetStepId: endRejId,
        label: 'رد شد',
        transitionType: 'rejection',
        priority: 2,
        isDefault: false,
      },
    ],
    triggers: [
      {
        id: wfMakeId('wtrg'),
        workflowVersionId: 'draft',
        triggerType: 'manual',
        sourceModule: 'workflows',
        sourceEvent: 'manual_start',
        sourceEntityType: 'workflow_request',
        enabled: true,
        idempotencyPolicy: 'allow_multiple',
        triggerKey: 'manual_start_v1',
      },
    ],
    formReferences: [],
  };
}

export const WorkflowDesignerPage: React.FC = () => {
  const { definitionId } = useParams<{ definitionId?: string }>();
  const navigate = useNavigate();
  const wf = useWorkflows();

  const existingDef = useMemo(
    () => (definitionId ? wf.definitions.find((d) => d.id === definitionId) : undefined),
    [definitionId, wf.definitions]
  );

  const defVersions = useMemo(
    () =>
      existingDef
        ? wf.versions
            .filter((v) => v.workflowDefinitionId === existingDef.id)
            .sort((a, b) => b.versionNumber - a.versionNumber)
        : [],
    [existingDef, wf.versions]
  );

  const baseVersion = useMemo(() => {
    if (!existingDef) return undefined;
    return (
      defVersions.find((v) => v.status === 'draft') ??
      defVersions.find((v) => v.id === existingDef.publishedVersionId) ??
      defVersions[0]
    );
  }, [existingDef, defVersions]);

  const [name, setName] = useState(existingDef?.name ?? '');
  const [code, setCode] = useState(
    existingDef?.code ?? `WF-${Math.floor(100 + Math.random() * 899)}`
  );
  const [category, setCategory] = useState(existingDef?.category ?? 'تأییدیه‌های عمومی');
  const [description, setDescription] = useState(existingDef?.description ?? '');
  const [changeNote, setChangeNote] = useState(
    existingDef ? `به‌روزرسانی نسخه v${(defVersions[0]?.versionNumber ?? 0) + 1}` : 'نسخه اولیه v1'
  );

  const [snapshot, setSnapshot] = useState<WorkflowConfigurationSnapshot>(() =>
    baseVersion ? deepCloneSnapshot(baseVersion.configurationSnapshot) : createBlankWorkflowSnapshot()
  );
  const [selectedStepId, setSelectedStepId] = useState<string>(
    () => snapshot.steps[1]?.id ?? snapshot.steps[0]?.id ?? ''
  );

  // New step / transition / variable builders
  const [newStepType, setNewStepType] = useState<WorkflowStepType>('approval');
  const [newStepName, setNewStepName] = useState('');
  const [newTrSource, setNewTrSource] = useState('');
  const [newTrTarget, setNewTrTarget] = useState('');
  const [newTrType, setNewTrType] = useState<WorkflowTransitionType>('unconditional');
  const [newTrLabel, setNewTrLabel] = useState('');

  const [newVarKey, setNewVarKey] = useState('');
  const [newVarLabel, setNewVarLabel] = useState('');
  const [newVarType, setNewVarType] = useState<WorkflowVariableType>('text');

  // Condition quick builder
  const [condName, setCondName] = useState('');
  const [condField, setCondField] = useState('amount');
  const [condOp, setCondOp] = useState<WorkflowConditionOperator>('gte');
  const [condValue, setCondValue] = useState('10000000');

  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const validation = useMemo(
    () =>
      validateWorkflowSnapshot(snapshot, {
        workspaceFormIds: wf.wsForms.map((f) => f.id),
      }),
    [snapshot, wf.wsForms]
  );

  const selectedStep = useMemo(
    () => snapshot.steps.find((s) => s.id === selectedStepId) ?? snapshot.steps[0],
    [snapshot.steps, selectedStepId]
  );

  const updateSelectedStep = (patch: Partial<WorkflowStep>) => {
    if (!selectedStep) return;
    setSnapshot((prev) => ({
      ...prev,
      steps: prev.steps.map((s) => (s.id === selectedStep.id ? { ...s, ...patch } : s)),
    }));
  };

  const handleAddStep = () => {
    const label = newStepName.trim() || WORKFLOW_STEP_TYPE_LABELS[newStepType];
    const stepId = wfMakeId('wstep');
    let assignmentRuleId: string | null = null;
    let actionDefinitionId: string | undefined;

    const nextAssignRules = [...snapshot.assignmentRules];
    const nextActions = [...snapshot.actions];

    if (newStepType === 'approval' || newStepType === 'human_task') {
      assignmentRuleId = snapshot.assignmentRules[0]?.id ?? wfMakeId('wasg');
      if (!snapshot.assignmentRules[0]) {
        nextAssignRules.push({
          id: assignmentRuleId,
          workflowVersionId: 'draft',
          name: 'مسئول پیش‌فرض گام',
          strategy: 'specific_user',
          targetUserIds: [wf.currentUser.id],
          orderedApproverNames: { [wf.currentUser.id]: wf.currentUser.fullName },
        });
      }
    }

    if (newStepType === 'automated_action') {
      actionDefinitionId = wfMakeId('wact');
      nextActions.push({
        id: actionDefinitionId,
        workflowVersionId: 'draft',
        actionKey: 'create_notification',
        label: `عملیات گام ${label}`,
        config: { title: label },
        idempotencyPolicy: 'per_instance_step',
        retryable: true,
        maxRetries: 2,
      });
    }

    const newStep: WorkflowStep = {
      id: stepId,
      workflowVersionId: 'draft',
      key: `${newStepType}_${snapshot.steps.length + 1}`,
      name: label,
      description: '',
      stepType: newStepType,
      configuration:
        newStepType === 'approval'
          ? { approvalMode: 'single', allowRequestChanges: true }
          : newStepType === 'wait'
            ? { waitMode: 'duration_hours', waitDurationHours: 24 }
            : newStepType === 'parallel_join'
              ? { joinMode: 'all' }
              : newStepType === 'automated_action'
                ? { actionDefinitionId }
                : newStepType === 'end'
                  ? { endOutcome: 'completed' }
                  : {},
      assignmentRuleId,
      timeoutRuleId: null,
      order: snapshot.steps.length + 1,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    setSnapshot((prev) => ({
      ...prev,
      assignmentRules: nextAssignRules,
      actions: nextActions,
      steps: [...prev.steps, newStep],
    }));
    setSelectedStepId(stepId);
    setNewStepName('');
  };

  const handleRemoveStep = (stepId: string) => {
    setSnapshot((prev) => ({
      ...prev,
      steps: prev.steps.filter((s) => s.id !== stepId),
      transitions: prev.transitions.filter(
        (t) => t.sourceStepId !== stepId && t.targetStepId !== stepId
      ),
    }));
  };

  const handleAddTransition = () => {
    const src = newTrSource || snapshot.steps[0]?.id;
    const tgt = newTrTarget || snapshot.steps[snapshot.steps.length - 1]?.id;
    if (!src || !tgt || src === tgt) return;

    setSnapshot((prev) => ({
      ...prev,
      transitions: [
        ...prev.transitions,
        {
          id: wfMakeId('wtr'),
          workflowVersionId: 'draft',
          sourceStepId: src,
          targetStepId: tgt,
          label: newTrLabel.trim() || WORKFLOW_TRANSITION_TYPE_LABELS[newTrType],
          transitionType: newTrType,
          conditionId: newTrType === 'conditional' ? (prev.conditions[0]?.id ?? null) : null,
          priority: prev.transitions.filter((t) => t.sourceStepId === src).length + 1,
          isDefault: newTrType === 'unconditional',
        },
      ],
    }));
    setNewTrLabel('');
  };

  const handleAddCondition = () => {
    if (!condName.trim() || !condField.trim()) return;
    setSnapshot((prev) => ({
      ...prev,
      conditions: [
        ...prev.conditions,
        {
          id: wfMakeId('wcond'),
          workflowVersionId: 'draft',
          name: condName.trim(),
          expression: {
            kind: 'group',
            logic: 'AND',
            items: [
              {
                kind: 'leaf',
                fieldKey: condField.trim(),
                operator: condOp,
                value: condValue,
              },
            ],
          },
        },
      ],
    }));
    setCondName('');
  };

  const handleAddVariable = () => {
    const cleanKey = newVarKey.trim().replace(/\s+/g, '_');
    if (!cleanKey) return;
    if (snapshot.variables.some((v) => v.key === cleanKey)) return;
    setSnapshot((prev) => ({
      ...prev,
      variables: [
        ...prev.variables,
        {
          key: cleanKey,
          label: newVarLabel.trim() || cleanKey,
          type: newVarType,
          required: false,
          source: 'manual',
        },
      ],
    }));
    setNewVarKey('');
    setNewVarLabel('');
  };

  const handleSubmit = (publishImmediately: boolean) => {
    setErrorBanner(null);
    const res = wf.saveWorkflowDefinitionAndDraft({
      definitionId: existingDef?.id,
      name,
      code,
      description,
      category,
      snapshot,
      changeNote,
      publishImmediately,
    });
    if (!res.ok) {
      setErrorBanner(res.message);
      return;
    }
    navigate('/workflows');
  };

  const stepOptions = snapshot.steps.map((s) => ({
    value: s.id,
    label: `${s.name} (${WORKFLOW_STEP_TYPE_LABELS[s.stepType]})`,
  }));

  const currentAssignRule = selectedStep?.assignmentRuleId
    ? snapshot.assignmentRules.find((r) => r.id === selectedStep.assignmentRuleId)
    : undefined;

  const currentActionDef = selectedStep?.configuration.actionDefinitionId
    ? snapshot.actions.find((a) => a.id === selectedStep.configuration.actionDefinitionId)
    : undefined;

  const currentTimeoutRule = selectedStep?.timeoutRuleId
    ? snapshot.timeoutRules.find((t) => t.id === selectedStep.timeoutRuleId)
    : undefined;

  const primaryTrigger = snapshot.triggers[0];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="طراح اختصاصی فرآیند و نسخه‌بندی (Workflow Designer)"
        title={existingDef ? `ویرایش و نسخه‌بندی: ${existingDef.name}` : 'طراحی گردش کار جدید'}
        subtitle={
          existingDef
            ? `فضای کاری: ${wf.activeWorkspace.name} · انتشار تغییرات، نسخه تغییرناپذیر جدید می‌سازد و اجراهای جاری نسخه قبلی را تغییر نمی‌دهد.`
            : `فضای کاری: ${wf.activeWorkspace.name} · ساخت ساختاریافته گام‌ها، شروط، محرک‌ها و عملیات کنترل‌شده (بدون اجرای کد جاوااسکریپت آزاد)`
        }
        backTo="/workflows"
        backLabel="بازگشت به مرکز گردش کار"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Save className="w-4 h-4" />}
              onClick={() => handleSubmit(false)}
            >
              ذخیره پیش‌نویس
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Rocket className="w-4 h-4" />}
              disabled={!validation.valid}
              onClick={() => handleSubmit(true)}
            >
              اعتبارسنجی و انتشار نسخه
            </Button>
          </div>
        }
      />

      {errorBanner && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-[12.5px] text-rose-700 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Main Multi-Section Designer Column */}
        <div className="xl:col-span-8 space-y-5">
          {/* Section 1: Definition Identity & Version Metadata */}
          <OceanPanel className="space-y-4">
            <div className="flex items-center gap-2 text-[var(--ocean-ink)]">
              <GitBranch className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-[14.5px] font-bold">۱. مشخصات پایه و نسخه گردش کار</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <OceanField label="نام گردش کار" required>
                <OceanInput
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً تأیید درخواست خرید تجهیزات"
                />
              </OceanField>

              <OceanField label="کد یکتا در فضای کاری" required>
                <OceanInput
                  dir="ltr"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="WF-PROC-01"
                />
              </OceanField>

              <OceanField label="دسته‌بندی فرآیند">
                <CustomSelect
                  value={category}
                  onChange={setCategory}
                  ariaLabel="دسته‌بندی فرآیند"
                  options={[
                    { value: 'تأییدیه‌های عمومی', label: 'تأییدیه‌های عمومی' },
                    { value: 'منابع انسانی (HRM)', label: 'منابع انسانی (HRM)' },
                    { value: 'فروش و CRM', label: 'فروش و CRM' },
                    { value: 'رویداد و ثبت‌نام', label: 'رویداد و ثبت‌نام' },
                    { value: 'مسابقات و چالش‌ها', label: 'مسابقات و چالش‌ها' },
                    { value: 'تدارکات و خرید', label: 'تدارکات و خرید' },
                    { value: 'ارزیابی تخصصی', label: 'ارزیابی تخصصی' },
                  ]}
                />
              </OceanField>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <OceanField label="توضیحات کسب‌وکار">
                <OceanTextarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="هدف فرآیند، شرایط اجرا و خروجی مورد انتظار..."
                />
              </OceanField>
              <OceanField label="یادداشت تغییرات این نسخه (Change Note)">
                <OceanTextarea
                  rows={2}
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                  placeholder="توضیح تغییرات نسبت به نسخه قبلی..."
                />
              </OceanField>
            </div>
          </OceanPanel>

          {/* Section 2: Interactive Steps Pipeline & Inspector */}
          <OceanPanel className="space-y-4">
            <div className="space-y-3">
              <div>
                <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-600" />
                  <span>۲. گام‌های فرآیند ({toPersianDigits(snapshot.steps.length)} گام)</span>
                </h2>
                <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">
                  روی هر گام کلیک کنید تا تنظیمات تأیید، تخصیص، عملیات خودکار یا مهلت (SLA) آن را ویرایش کنید.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr_auto] gap-2.5 items-center p-2.5 rounded-xl bg-[var(--ocean-surface-muted)]/60 border border-[var(--ocean-border-subtle)]">
                <CustomSelect
                  value={newStepType}
                  onChange={(v) => setNewStepType(v as WorkflowStepType)}
                  ariaLabel="نوع گام جدید"
                  size="sm"
                  options={Object.entries(WORKFLOW_STEP_TYPE_LABELS).map(([k, lbl]) => ({
                    value: k,
                    label: lbl,
                  }))}
                />
                <OceanInput
                  value={newStepName}
                  onChange={(e) => setNewStepName(e.target.value)}
                  placeholder="عنوان گام جدید را وارد کنید..."
                  className="h-9 text-[12.5px]"
                />
                <Button
                  size="sm"
                  variant="subtle"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={handleAddStep}
                >
                  افزودن گام
                </Button>
              </div>
            </div>

            {/* Visual Step Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 p-3 rounded-2xl bg-[var(--ocean-surface-muted)]/70 border border-[var(--ocean-border-subtle)]">
              {snapshot.steps.map((st, idx) => {
                const isSelected = st.id === selectedStep?.id;
                const hasStepErr = validation.findings.some(
                  (f) => f.severity === 'error' && f.stepId === st.id
                );
                const outgoingCount = snapshot.transitions.filter(
                  (t) => t.sourceStepId === st.id
                ).length;

                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStepId(st.id)}
                    className={`text-right px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                      isSelected
                        ? 'bg-white dark:bg-[#182542] border-[#2563EB] ring-2 ring-[#2563EB]/20 shadow-xs'
                        : hasStepErr
                          ? 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-300 dark:border-rose-500/40'
                          : 'bg-[var(--ocean-surface)] border-[var(--ocean-border-subtle)] hover:border-[#2563EB]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--ocean-ink-muted)]">
                      <span className="truncate">{WORKFLOW_STEP_TYPE_LABELS[st.stepType]}</span>
                      <span className="font-mono shrink-0" dir="ltr">
                        #{idx + 1}
                      </span>
                    </div>
                    <p className="text-[12.5px] font-bold text-[var(--ocean-ink)] truncate">
                      {st.name}
                    </p>
                    <div className="flex items-center justify-between text-[10.5px] text-[var(--ocean-ink-muted)] pt-0.5">
                      <span>
                        {st.stepType === 'end'
                          ? 'نقطه پایان'
                          : `${toPersianDigits(outgoingCount)} انتقال خروجی`}
                      </span>
                      {st.stepType !== 'end' && (
                        <ArrowLeft className="w-3 h-3 text-[#2563EB]/70 shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Step Detailed Configuration */}
            {selectedStep && (
              <div className="rounded-2xl border border-[var(--ocean-border)] bg-[var(--ocean-surface)] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--ocean-border-subtle)] pb-2.5">
                  <div>
                    <span className="text-[11px] text-[#2563EB] font-semibold">
                      پیکربندی گام انتخاب‌شده ({WORKFLOW_STEP_TYPE_LABELS[selectedStep.stepType]})
                    </span>
                    <h3 className="text-[14px] font-bold text-[var(--ocean-ink)]">
                      {selectedStep.name}
                    </h3>
                  </div>
                  {selectedStep.stepType !== 'start' && (
                    <Button
                      size="sm"
                      variant="danger"
                      icon={<Trash2 className="w-3.5 h-3.5" />}
                      onClick={() => handleRemoveStep(selectedStep.id)}
                    >
                      حذف گام
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <OceanField label="نام گام">
                    <OceanInput
                      value={selectedStep.name}
                      onChange={(e) => updateSelectedStep({ name: e.target.value })}
                    />
                  </OceanField>
                  <OceanField label="کلید یکتا در نسخه (Step Key)">
                    <OceanInput
                      dir="ltr"
                      value={selectedStep.key}
                      onChange={(e) => updateSelectedStep({ key: e.target.value })}
                    />
                  </OceanField>
                  <OceanField label="توضیح گام">
                    <OceanInput
                      value={selectedStep.description}
                      onChange={(e) => updateSelectedStep({ description: e.target.value })}
                    />
                  </OceanField>
                </div>

                {/* Approval / Human Task Specific Settings */}
                {(selectedStep.stepType === 'approval' || selectedStep.stepType === 'human_task') && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[var(--ocean-border-subtle)]">
                    {selectedStep.stepType === 'approval' && (
                      <OceanField label="الگوی تأیید (Approval Mode)">
                        <CustomSelect
                          value={selectedStep.configuration.approvalMode ?? 'single'}
                          onChange={(val) =>
                            updateSelectedStep({
                              configuration: {
                                ...selectedStep.configuration,
                                approvalMode: val as ApprovalMode,
                              },
                            })
                          }
                          options={Object.entries(APPROVAL_MODE_LABELS).map(([k, lbl]) => ({
                            value: k,
                            label: lbl,
                          }))}
                        />
                      </OceanField>
                    )}

                    <OceanField label="راهبرد تخصیص مسئول">
                      <CustomSelect
                        value={currentAssignRule?.strategy ?? 'specific_user'}
                        onChange={(val) => {
                          const strategy = val as AssignmentRuleStrategy;
                          const ruleId = selectedStep.assignmentRuleId ?? wfMakeId('wasg');
                          setSnapshot((prev) => {
                            const exists = prev.assignmentRules.some((r) => r.id === ruleId);
                            const nextRules = exists
                              ? prev.assignmentRules.map((r) =>
                                  r.id === ruleId
                                    ? {
                                        ...r,
                                        strategy,
                                        orderedApproverUserIds:
                                          strategy === 'approver_group'
                                            ? ['user-sara', 'user-amir']
                                            : r.orderedApproverUserIds,
                                      }
                                    : r
                                )
                              : [
                                  ...prev.assignmentRules,
                                  {
                                    id: ruleId,
                                    workflowVersionId: 'draft',
                                    name: `تخصیص ${selectedStep.name}`,
                                    strategy,
                                    targetUserIds: ['user-sara'],
                                    orderedApproverUserIds: ['user-sara', 'user-amir'],
                                  },
                                ];
                            return {
                              ...prev,
                              assignmentRules: nextRules,
                              steps: prev.steps.map((s) =>
                                s.id === selectedStep.id ? { ...s, assignmentRuleId: ruleId } : s
                              ),
                            };
                          });
                        }}
                        options={Object.entries(ASSIGNMENT_STRATEGY_LABELS).map(([k, lbl]) => ({
                          value: k,
                          label: lbl,
                        }))}
                      />
                    </OceanField>

                    <OceanField label="فرم ورودی گام (اختیاری)">
                      <CustomSelect
                        value={selectedStep.configuration.formId ?? ''}
                        onChange={(fid) => {
                          const form = wf.wsForms.find((f) => f.id === fid);
                          updateSelectedStep({
                            configuration: {
                              ...selectedStep.configuration,
                              formId: fid || undefined,
                              formVersionId: form?.currentVersionId,
                            },
                          });
                        }}
                        options={[
                          { value: '', label: '— بدون فرم متصل —' },
                          ...wf.wsForms.map((f) => ({ value: f.id, label: f.title })),
                        ]}
                      />
                    </OceanField>

                    <OceanField label="مهلت زمانی (ساعت — ۰ یعنی بدون مهلت)">
                      <OceanInput
                        type="number"
                        min={0}
                        value={currentTimeoutRule?.deadlineHours ?? 0}
                        onChange={(e) => {
                          const hrs = Number(e.target.value);
                          if (hrs <= 0) {
                            updateSelectedStep({ timeoutRuleId: null });
                            return;
                          }
                          const tid = selectedStep.timeoutRuleId ?? wfMakeId('wtmo');
                          setSnapshot((prev) => {
                            const exists = prev.timeoutRules.some((t) => t.id === tid);
                            const nextRules = exists
                              ? prev.timeoutRules.map((t) =>
                                  t.id === tid ? { ...t, deadlineHours: hrs } : t
                                )
                              : [
                                  ...prev.timeoutRules,
                                  {
                                    id: tid,
                                    workflowVersionId: 'draft',
                                    name: `مهلت ${hrs} ساعته`,
                                    deadlineHours: hrs,
                                    action: 'reassign' as TimeoutActionType,
                                    escalateToUserId: 'user-amir',
                                    escalateToUserName: 'امیرحسین کاظمی',
                                  },
                                ];
                            return {
                              ...prev,
                              timeoutRules: nextRules,
                              steps: prev.steps.map((s) =>
                                s.id === selectedStep.id ? { ...s, timeoutRuleId: tid } : s
                              ),
                            };
                          });
                        }}
                      />
                    </OceanField>

                    {currentTimeoutRule && (
                      <OceanField label="رفتار هنگام اتمام مهلت (SLA)">
                        <CustomSelect
                          value={currentTimeoutRule.action}
                          onChange={(act) => {
                            setSnapshot((prev) => ({
                              ...prev,
                              timeoutRules: prev.timeoutRules.map((t) =>
                                t.id === currentTimeoutRule.id
                                  ? { ...t, action: act as TimeoutActionType }
                                  : t
                              ),
                            }));
                          }}
                          options={[
                            { value: 'reassign', label: 'ارجاع تصاعدی به کاربر جایگزین' },
                            { value: 'notify', label: 'ثبت هشدار مهلت بدون تغییر مسئول' },
                            { value: 'mark_expired', label: 'منقضی‌شدن وظیفه' },
                            { value: 'timeout_transition', label: 'هدایت به مسیر Timeout' },
                          ]}
                        />
                      </OceanField>
                    )}
                  </div>
                )}

                {/* Automated Action Registry Settings */}
                {selectedStep.stepType === 'automated_action' && currentActionDef && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--ocean-border-subtle)]">
                    <OceanField label="عملیات کنترل‌شده از رجیستری">
                      <CustomSelect
                        value={currentActionDef.actionKey}
                        onChange={(k) => {
                          const key = k as WorkflowActionKey;
                          setSnapshot((prev) => ({
                            ...prev,
                            actions: prev.actions.map((a) =>
                              a.id === currentActionDef.id
                                ? { ...a, actionKey: key, label: ACTION_KEY_LABELS[key] }
                                : a
                            ),
                          }));
                        }}
                        options={Object.entries(ACTION_KEY_LABELS).map(([k, lbl]) => ({
                          value: k,
                          label: lbl,
                        }))}
                      />
                    </OceanField>
                    <OceanField label="سیاست تکرارناپذیری (Idempotency)">
                      <CustomSelect
                        value={currentActionDef.idempotencyPolicy}
                        onChange={(pol) =>
                          setSnapshot((prev) => ({
                            ...prev,
                            actions: prev.actions.map((a) =>
                              a.id === currentActionDef.id
                                ? {
                                    ...a,
                                    idempotencyPolicy: pol as
                                      | 'per_instance_step'
                                      | 'per_trigger_event'
                                      | 'always',
                                  }
                                : a
                            ),
                          }))
                        }
                        options={[
                          { value: 'per_instance_step', label: 'یک‌بار برای هر گام در هر اجرا' },
                          { value: 'per_trigger_event', label: 'یک‌بار برای هر شناسه رویداد محرک' },
                          { value: 'always', label: 'مجاز در هر بار عبور' },
                        ]}
                      />
                    </OceanField>
                  </div>
                )}

                {/* Wait Step Settings */}
                {selectedStep.stepType === 'wait' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--ocean-border-subtle)]">
                    <OceanField label="نوع شرط انتظار (Wait)">
                      <CustomSelect
                        value={selectedStep.configuration.waitMode ?? 'duration_hours'}
                        onChange={(m) =>
                          updateSelectedStep({
                            configuration: {
                              ...selectedStep.configuration,
                              waitMode: m as 'duration_hours' | 'fixed_datetime' | 'local_event',
                            },
                          })
                        }
                        options={[
                          { value: 'duration_hours', label: 'مدت زمان (ساعت)' },
                          { value: 'fixed_datetime', label: 'تاریخ و ساعت مشخص' },
                          { value: 'local_event', label: 'رویداد محلی ماژول' },
                        ]}
                      />
                    </OceanField>
                    <OceanField label="مدت انتظار (ساعت)">
                      <OceanInput
                        type="number"
                        min={1}
                        value={selectedStep.configuration.waitDurationHours ?? 24}
                        onChange={(e) =>
                          updateSelectedStep({
                            configuration: {
                              ...selectedStep.configuration,
                              waitDurationHours: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </OceanField>
                  </div>
                )}

                {/* Parallel Join Settings */}
                {selectedStep.stepType === 'parallel_join' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--ocean-border-subtle)]">
                    <OceanField label="قاعده تجمیع شاخه‌ها">
                      <CustomSelect
                        value={selectedStep.configuration.joinMode ?? 'all'}
                        onChange={(jm) =>
                          updateSelectedStep({
                            configuration: {
                              ...selectedStep.configuration,
                              joinMode: jm as 'all' | 'any',
                            },
                          })
                        }
                        options={[
                          { value: 'all', label: 'همه شاخه‌ها الزامی (AND Join)' },
                          { value: 'any', label: 'اولین شاخه تکمیل‌شده (OR Join)' },
                        ]}
                      />
                    </OceanField>
                  </div>
                )}

                {/* End Step Outcome */}
                {selectedStep.stepType === 'end' && (
                  <div className="max-w-xs pt-2 border-t border-[var(--ocean-border-subtle)]">
                    <OceanField label="نتیجه نهایی فرآیند">
                      <CustomSelect
                        value={selectedStep.configuration.endOutcome ?? 'completed'}
                        onChange={(o) =>
                          updateSelectedStep({
                            configuration: {
                              ...selectedStep.configuration,
                              endOutcome: o as 'completed' | 'rejected' | 'cancelled',
                            },
                          })
                        }
                        options={[
                          { value: 'completed', label: 'تکمیل موفق (Completed)' },
                          { value: 'rejected', label: 'ردشده (Rejected)' },
                          { value: 'cancelled', label: 'لغوشده (Cancelled)' },
                        ]}
                      />
                    </OceanField>
                  </div>
                )}
              </div>
            )}
          </OceanPanel>

          {/* Section 3: Transitions & Conditions */}
          <OceanPanel className="space-y-4">
            <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-teal-600" />
              <span>۳. مسیرهای انتقال (Transitions) و قوانین شرطی ({toPersianDigits(snapshot.transitions.length)})</span>
            </h2>

            <div className="space-y-2">
              {snapshot.transitions.map((tr) => {
                const src = snapshot.steps.find((s) => s.id === tr.sourceStepId);
                const tgt = snapshot.steps.find((s) => s.id === tr.targetStepId);
                return (
                  <div
                    key={tr.id}
                    className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/45 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[var(--ocean-ink)]">{src?.name ?? '؟'}</span>
                      <ArrowLeft className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span className="font-bold text-[var(--ocean-ink)]">{tgt?.name ?? '؟'}</span>
                      <OceanStatusBadge
                        tone={
                          tr.transitionType === 'approval'
                            ? 'success'
                            : tr.transitionType === 'rejection'
                              ? 'danger'
                              : 'info'
                        }
                        label={tr.label || WORKFLOW_TRANSITION_TYPE_LABELS[tr.transitionType]}
                      />
                      {tr.isDefault && (
                        <span className="text-[10.5px] text-[var(--ocean-ink-muted)]">(مسیر پیش‌فرض)</span>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                      aria-label="حذف مسیر انتقال"
                      onClick={() =>
                        setSnapshot((prev) => ({
                          ...prev,
                          transitions: prev.transitions.filter((x) => x.id !== tr.id),
                        }))
                      }
                    />
                  </div>
                );
              })}
            </div>

            {/* Add Transition Row */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 pt-3 border-t border-[var(--ocean-border-subtle)] items-end">
              <OceanField label="از گام">
                <CustomSelect
                  value={newTrSource || snapshot.steps[0]?.id || ''}
                  onChange={setNewTrSource}
                  size="sm"
                  options={stepOptions}
                />
              </OceanField>
              <OceanField label="به گام">
                <CustomSelect
                  value={newTrTarget || snapshot.steps[snapshot.steps.length - 1]?.id || ''}
                  onChange={setNewTrTarget}
                  size="sm"
                  options={stepOptions}
                />
              </OceanField>
              <OceanField label="نوع انتقال">
                <CustomSelect
                  value={newTrType}
                  onChange={(v) => setNewTrType(v as WorkflowTransitionType)}
                  size="sm"
                  options={Object.entries(WORKFLOW_TRANSITION_TYPE_LABELS).map(([k, lbl]) => ({
                    value: k,
                    label: lbl,
                  }))}
                />
              </OceanField>
              <OceanField label="برچسب مسیر">
                <OceanInput
                  value={newTrLabel}
                  onChange={(e) => setNewTrLabel(e.target.value)}
                  placeholder="مثلاً تأیید شد"
                  className="h-9 text-[12.5px]"
                />
              </OceanField>
              <Button size="sm" variant="secondary" icon={<Plus className="w-3.5 h-3.5" />} onClick={handleAddTransition}>
                افزودن مسیر
              </Button>
            </div>

            {/* Structured Deterministic Condition Builder */}
            <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink)]">
                قوانین شرطی ساختاریافته (بدون اجرای JS آزاد): {toPersianDigits(snapshot.conditions.length)} شرط
              </p>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2 items-end">
                <OceanInput
                  value={condName}
                  onChange={(e) => setCondName(e.target.value)}
                  placeholder="نام شرط (مثلاً مبلغ بالا)"
                  className="h-9 text-[12px]"
                />
                <OceanInput
                  dir="ltr"
                  value={condField}
                  onChange={(e) => setCondField(e.target.value)}
                  placeholder="کلید متغیر"
                  className="h-9 text-[12px]"
                />
                <CustomSelect
                  value={condOp}
                  onChange={(v) => setCondOp(v as WorkflowConditionOperator)}
                  size="sm"
                  options={Object.entries(CONDITION_OPERATOR_LABELS).map(([k, lbl]) => ({
                    value: k,
                    label: lbl,
                  }))}
                />
                <OceanInput
                  dir="ltr"
                  value={condValue}
                  onChange={(e) => setCondValue(e.target.value)}
                  placeholder="مقدار مقایسه"
                  className="h-9 text-[12px]"
                />
                <Button size="sm" variant="subtle" onClick={handleAddCondition}>
                  افزودن شرط
                </Button>
              </div>
            </div>
          </OceanPanel>

          {/* Section 4: Trigger & Typed Variables */}
          <OceanPanel className="space-y-4">
            <h2 className="text-[14.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-600" />
              <span>۴. محرک آغاز (Trigger) و متغیرهای ساختاری فرآیند</span>
            </h2>

            {primaryTrigger && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <OceanField label="نوع محرک آغاز">
                  <CustomSelect
                    value={primaryTrigger.triggerType}
                    onChange={(val) => {
                      const t = val as WorkflowTriggerType;
                      const modMap: Record<WorkflowTriggerType, WorkflowSourceModule> = {
                        manual: 'workflows',
                        form_submission: 'forms',
                        registration_submitted: 'registrations',
                        registration_approved: 'registrations',
                        crm_lead_created: 'crm',
                        crm_lead_qualified: 'crm',
                        hr_leave_submitted: 'hrm',
                        hr_application_submitted: 'hrm',
                        event_registration_closed: 'events',
                        competition_entry_submitted: 'competitions',
                        challenge_evidence_submitted: 'challenges',
                        project_change_request_submitted: 'projects',
                        meeting_minutes_submitted: 'meetings',
                        goal_review_submitted: 'goals',
                        okr_approval_requested: 'goals',
                        note_review_submitted: 'notes',
                        asset_review_submitted: 'dam',
                        content_approval_requested: 'content',
                        operational_record_submitted: 'operational_records',
                        operational_record_closure_requested: 'operational_records',
                        scheduled: 'workflows',
                      };
                      setSnapshot((prev) => ({
                        ...prev,
                        triggers: prev.triggers.map((x, idx) =>
                          idx === 0
                            ? { ...x, triggerType: t, sourceModule: modMap[t], sourceEvent: t }
                            : x
                        ),
                      }));
                    }}
                    options={Object.entries(WORKFLOW_TRIGGER_TYPE_LABELS).map(([k, lbl]) => ({
                      value: k,
                      label: lbl,
                    }))}
                  />
                </OceanField>

                <OceanField label="سیاست تکرارناپذیری محرک">
                  <CustomSelect
                    value={primaryTrigger.idempotencyPolicy}
                    onChange={(pol) =>
                      setSnapshot((prev) => ({
                        ...prev,
                        triggers: prev.triggers.map((x, idx) =>
                          idx === 0
                            ? {
                                ...x,
                                idempotencyPolicy: pol as
                                  | 'once_per_event'
                                  | 'once_per_source_entity'
                                  | 'allow_multiple',
                              }
                            : x
                        ),
                      }))
                    }
                    options={[
                      { value: 'once_per_event', label: 'یک‌بار برای هر شناسه رویداد' },
                      { value: 'once_per_source_entity', label: 'یک‌بار برای هر رکورد مبدأ' },
                      { value: 'allow_multiple', label: 'اجازه شروع متعدد (دستی)' },
                    ]}
                  />
                </OceanField>

                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]">
                  <span className="text-[12.5px] font-medium text-[var(--ocean-ink)]">محرک فعال است</span>
                  <ToggleSwitch
                    checked={primaryTrigger.enabled}
                    onChange={(enabled) =>
                      setSnapshot((prev) => ({
                        ...prev,
                        triggers: prev.triggers.map((x, idx) => (idx === 0 ? { ...x, enabled } : x)),
                      }))
                    }
                    ariaLabel="فعال‌سازی محرک گردش کار"
                  />
                </div>
              </div>
            )}

            {/* Typed Variables List */}
            <div className="pt-3 border-t border-[var(--ocean-border-subtle)] space-y-2.5">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink)]">
                متغیرهای تعریف‌شده ({toPersianDigits(snapshot.variables.length)})
              </p>
              <div className="flex flex-wrap gap-2">
                {snapshot.variables.map((v) => (
                  <span
                    key={v.key}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--ocean-surface-muted)] border border-[var(--ocean-border-subtle)] text-[11.5px]"
                  >
                    <strong className="text-[var(--ocean-ink)]">{v.label}</strong>
                    <span dir="ltr" className="font-mono text-[#2563EB]">
                      {v.key}
                    </span>
                    <span className="text-[var(--ocean-ink-muted)]">({v.type})</span>
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                <OceanInput
                  dir="ltr"
                  value={newVarKey}
                  onChange={(e) => setNewVarKey(e.target.value)}
                  placeholder="کلید متغیر (مثلاً budget)"
                  className="h-9 text-[12px]"
                />
                <OceanInput
                  value={newVarLabel}
                  onChange={(e) => setNewVarLabel(e.target.value)}
                  placeholder="عنوان فارسی متغیر"
                  className="h-9 text-[12px]"
                />
                <CustomSelect
                  value={newVarType}
                  onChange={(v) => setNewVarType(v as WorkflowVariableType)}
                  size="sm"
                  options={[
                    { value: 'text', label: 'متن (Text)' },
                    { value: 'number', label: 'عدد (Number)' },
                    { value: 'boolean', label: 'منطقی (Boolean)' },
                    { value: 'date', label: 'تاریخ (Date)' },
                    { value: 'entity_ref', label: 'مرجع رکورد (Entity Ref)' },
                  ]}
                />
                <Button size="sm" variant="secondary" onClick={handleAddVariable}>
                  افزودن متغیر
                </Button>
              </div>
            </div>
          </OceanPanel>
        </div>

        {/* Sticky Sidebar: Live 14-Point Validator & Version History */}
        <div className="xl:col-span-4 space-y-5">
          <OceanPanel className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--ocean-ink)]">
                <ShieldCheck className="w-4.5 h-4.5 text-[#2563EB]" />
                <h3 className="text-[14px] font-bold">اعتبارسنجی ۱۴ مرحله‌ای پیش از انتشار</h3>
              </div>
              <OceanStatusBadge
                tone={validation.valid ? 'success' : 'danger'}
                label={validation.valid ? 'آماده انتشار' : 'نیازمند اصلاح'}
              />
            </div>

            {validation.findings.length === 0 ? (
              <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 p-3 text-[12px] text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  تمامی قواعد گراف (شروع یکتا، پایان قابل دسترس، نبود حلقه خودکار بی‌نهایت، اعتبار تخصیص، رجیستری عملیات و متغیرها) با موفقیت تأیید شدند.
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                {validation.findings.map((f, i) => (
                  <div
                    key={`${f.code}-${i}`}
                    className={`rounded-xl p-2.5 text-[12px] border flex items-start gap-2 ${
                      f.severity === 'error'
                        ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/35 text-rose-800 dark:text-rose-200'
                        : 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-500/35 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{f.message}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-[var(--ocean-border-subtle)] space-y-2 text-[11.5px] text-[var(--ocean-ink-muted)]">
              <Checkbox
                checked={validation.valid}
                onChange={() => {}}
                disabled
                size="sm"
                label="تضمین نبود اجرای کد JS دلخواه و استفاده صرف از رجیستری کنترل‌شده"
              />
            </div>
          </OceanPanel>

          {/* Immutable Version History */}
          {existingDef && (
            <OceanPanel className="space-y-3">
              <h3 className="text-[13.5px] font-bold text-[var(--ocean-ink)] flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600" />
                <span>تاریخچه نسخه‌های تغییرناپذیر ({toPersianDigits(defVersions.length)})</span>
              </h3>
              <p className="text-[11.5px] text-[var(--ocean-ink-muted)] leading-relaxed">
                اجراهای قبلی همچنان بر اساس اسنپ‌شات نسخه زمان شروع خود ادامه می‌یابند و تغییرناپذیرند.
              </p>

              <div className="space-y-2">
                {defVersions.map((ver) => {
                  const verInstCount = wf.instances.filter(
                    (i) => i.workflowVersionId === ver.id
                  ).length;
                  return (
                    <div
                      key={ver.id}
                      className="rounded-xl border border-[var(--ocean-border-subtle)] bg-[var(--ocean-surface-muted)]/55 p-3 space-y-1 text-[12px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--ocean-ink)]">
                          نسخه v{toPersianDigits(ver.versionNumber)}
                        </span>
                        <OceanStatusBadge
                          tone={ver.status === 'published' ? 'success' : 'info'}
                          label={WORKFLOW_VERSION_STATUS_LABELS[ver.status]}
                        />
                      </div>
                      <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">
                        {ver.changeNote}
                      </p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)] tabular-nums">
                        {toPersianDigits(ver.configurationSnapshot.steps.length)} گام ·{' '}
                        {toPersianDigits(verInstCount)} اجرای ثبت‌شده روی این نسخه
                      </p>
                    </div>
                  );
                })}
              </div>
            </OceanPanel>
          )}
        </div>
      </div>
    </div>
  );
};
