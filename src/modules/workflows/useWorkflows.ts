import { useCallback, useMemo } from 'react';
import { useTadbir } from '../../core/context/TadbirContext';
import { useEngagement, type MutationOutcome } from '../engagement/EngagementContext';
import type { EngagementRepositoryState } from '../engagement/types';
import { computeProgramCapacity } from '../engagement/rules';
import { computeEffectiveLeaveBalance } from '../hrm/rules';
import { buildApprovedLeaveConsumptionEntry } from '../hrm/v2/engine';
import {
  addHoursIso,
  completeWorkflowTaskEngine,
  computeWorkflowMetrics,
  deepCloneSnapshot,
  dispatchLocalTriggerEventEngine,
  evaluateTimersAndEscalationsEngine,
  instantiateSnapshotFromTemplate,
  isWorkflowCodeUnique,
  startWorkflowInstanceEngine,
  validateWorkflowSnapshot,
  wfMakeId,
  type ActorDirectoryContext,
  type ControlledActionExecutor,
} from './engine';
import type {
  ApprovalDecisionChoice,
  WorkflowConfigurationSnapshot,
  WorkflowDefinition,
  WorkflowDefinitionStatus,
  WorkflowSourceModule,
  WorkflowVersion,
  WorkflowsRepositorySlice,
} from './types';

function extractWorkflowSlice(repo: EngagementRepositoryState): WorkflowsRepositorySlice {
  return {
    workflowDefinitions: repo.workflowDefinitions,
    workflowVersions: repo.workflowVersions,
    workflowTemplates: repo.workflowTemplates,
    workflowInstances: repo.workflowInstances,
    workflowExecutionTokens: repo.workflowExecutionTokens,
    workflowTasks: repo.workflowTasks,
    workflowAssignments: repo.workflowAssignments,
    workflowApprovals: repo.workflowApprovals,
    workflowTimers: repo.workflowTimers,
    workflowActionExecutions: repo.workflowActionExecutions,
    workflowEvents: repo.workflowEvents,
    workflowActionInboxItems: repo.workflowActionInboxItems,
    workflowDemoClockIso: repo.workflowDemoClockIso,
  };
}

export function useWorkflows() {
  const { activeWorkspace, user, pushToast } = useTadbir();
  const { repo, updateRepo, wsForms, wsRegistrations, wsPrograms } = useEngagement();

  const workspaceId = activeWorkspace.id;
  const demoClockIso = repo.workflowDemoClockIso;

  // Workspace-isolated views
  const definitions = useMemo(
    () => repo.workflowDefinitions.filter((d) => d.workspaceId === workspaceId),
    [repo.workflowDefinitions, workspaceId]
  );
  const versions = useMemo(
    () => repo.workflowVersions.filter((v) => v.workspaceId === workspaceId),
    [repo.workflowVersions, workspaceId]
  );
  const templates = useMemo(
    () =>
      repo.workflowTemplates.filter(
        (t) => t.isSystemTemplate || t.workspaceId === workspaceId
      ),
    [repo.workflowTemplates, workspaceId]
  );
  const instances = useMemo(
    () => repo.workflowInstances.filter((i) => i.workspaceId === workspaceId),
    [repo.workflowInstances, workspaceId]
  );
  const tokens = useMemo(() => {
    const instIds = new Set(instances.map((i) => i.id));
    return repo.workflowExecutionTokens.filter((t) => instIds.has(t.workflowInstanceId));
  }, [repo.workflowExecutionTokens, instances]);
  const tasks = useMemo(
    () => repo.workflowTasks.filter((t) => t.workspaceId === workspaceId),
    [repo.workflowTasks, workspaceId]
  );
  const assignments = useMemo(() => {
    const taskIds = new Set(tasks.map((t) => t.id));
    return repo.workflowAssignments.filter((a) => taskIds.has(a.workflowTaskId));
  }, [repo.workflowAssignments, tasks]);
  const approvals = useMemo(
    () => repo.workflowApprovals.filter((a) => a.workspaceId === workspaceId),
    [repo.workflowApprovals, workspaceId]
  );
  const timers = useMemo(
    () => repo.workflowTimers.filter((t) => t.workspaceId === workspaceId),
    [repo.workflowTimers, workspaceId]
  );
  const actionExecutions = useMemo(
    () => repo.workflowActionExecutions.filter((e) => e.workspaceId === workspaceId),
    [repo.workflowActionExecutions, workspaceId]
  );
  const events = useMemo(
    () => repo.workflowEvents.filter((e) => e.workspaceId === workspaceId),
    [repo.workflowEvents, workspaceId]
  );
  const actionInboxItems = useMemo(
    () => repo.workflowActionInboxItems.filter((i) => i.workspaceId === workspaceId),
    [repo.workflowActionInboxItems, workspaceId]
  );

  // Cross-module workspace entities for trigger simulator & links
  const wsHrmEmployees = useMemo(
    () => repo.hrmEmployees.filter((e) => e.workspaceId === workspaceId),
    [repo.hrmEmployees, workspaceId]
  );
  const wsHrmLeaveRequests = useMemo(
    () => repo.hrmLeaveRequests.filter((r) => r.workspaceId === workspaceId),
    [repo.hrmLeaveRequests, workspaceId]
  );
  const wsCrmLeads = useMemo(
    () => repo.crmLeads.filter((l) => l.workspaceId === workspaceId),
    [repo.crmLeads, workspaceId]
  );

  // Known workspace actors for assignment resolution
  const actorDirectory = useMemo<ActorDirectoryContext>(() => {
    const workspaceUsers = [
      { userId: user.id, fullName: user.fullName, roleIds: ['owner', 'workspace_admin', 'hr_manager'] },
      { userId: 'user-sara', fullName: 'سارا رضایی', roleIds: ['owner', 'hr_manager', 'reviewer'] },
      { userId: 'user-amir', fullName: 'امیرحسین کاظمی', roleIds: ['finance', 'sales_manager', 'reviewer'] },
      { userId: 'user-niloofar', fullName: 'نیلوفر شریفی', roleIds: ['ops', 'procurement'] },
    ];
    return {
      currentUserId: user.id,
      currentUserName: user.fullName,
      workspaceUsers,
      resolveHrmManager: (employeeId) => {
        if (!employeeId) return null;
        const emp = repo.hrmEmployees.find(
          (e) => e.id === employeeId && e.workspaceId === workspaceId
        );
        if (!emp || !emp.managerEmployeeId) return null;
        const mgr = repo.hrmEmployees.find(
          (e) => e.id === emp.managerEmployeeId && e.workspaceId === workspaceId
        );
        if (!mgr) return null;
        return {
          userId: mgr.linkedUserId ?? user.id,
          fullName: `${mgr.firstName} ${mgr.lastName}`,
        };
      },
      resolveRecordOwner: (sourceModule, sourceEntityId) => {
        if (sourceModule === 'crm' && sourceEntityId) {
          const lead = repo.crmLeads.find(
            (l) => l.id === sourceEntityId && l.workspaceId === workspaceId
          );
          if (lead) {
            return {
              userId: lead.assignedUserId || user.id,
              fullName: lead.assignedUserName || user.fullName,
            };
          }
        }
        return { userId: user.id, fullName: user.fullName };
      },
    };
  }, [user.id, user.fullName, repo.hrmEmployees, repo.crmLeads, workspaceId]);

  // Controlled Cross-Module Domain Action Executor (respects every module's authoritative rules!)
  const createDomainActionExecutor = useCallback(
    (
      draftRepoRef: { current: EngagementRepositoryState }
    ): ControlledActionExecutor => {
      return ({ instance, action, nowIso }) => {
        const curRepo = draftRepoRef.current;

        if (action.actionKey === 'hrm_apply_leave_decision') {
          const leaveId = String(
            instance.currentVariables.leaveRequestId ?? instance.sourceEntityId ?? ''
          );
          const req = curRepo.hrmLeaveRequests.find(
            (r) => r.id === leaveId && r.workspaceId === workspaceId
          );
          if (!req) {
            return {
              ok: false,
              summary: 'درخواست مرخصی در HRM یافت نشد.',
              errorMessage: 'رکورد LeaveRequest متعلق به این فضای کاری یافت نشد.',
            };
          }
          const targetDecision =
            action.config.targetDecision === 'rejected' ? 'rejected' : 'approved';

          if (targetDecision === 'approved') {
            const reqYear = Number(req.startDate.slice(0, 4)) || 1404;
            const bal = curRepo.hrmLeaveBalances.find(
              (b) =>
                b.workspaceId === workspaceId &&
                b.employeeId === req.employeeId &&
                b.leaveTypeId === req.leaveTypeId &&
                b.year === reqYear
            );
            const leaveType = curRepo.hrmLeaveTypes.find(
              (lt) => lt.workspaceId === workspaceId && lt.id === req.leaveTypeId
            );
            if (bal || leaveType) {
              const snap = computeEffectiveLeaveBalance({
                balance: bal,
                leaveType,
                requests: curRepo.hrmLeaveRequests.filter((r) => r.id !== req.id),
                workspaceId,
                employeeId: req.employeeId,
                leaveTypeId: req.leaveTypeId,
                year: reqYear,
              });
              if (req.requestedWorkingDays > snap.remainingDays) {
                return {
                  ok: false,
                  summary: 'مانده مرخصی ناکافی در HRM',
                  errorMessage: `دامنه HRM تأیید را رد کرد: مانده مجاز (${snap.remainingDays} روز) کمتر از روزهای درخواستی (${req.requestedWorkingDays} روز) است.`,
                };
              }
            }
          }

          let nextLedgerEntries = curRepo.hrmLeaveBalanceEntries ?? [];
          if (targetDecision === 'approved') {
            const leaveType = curRepo.hrmLeaveTypes.find(
              (lt) => lt.workspaceId === workspaceId && lt.id === req.leaveTypeId
            );
            const policy = (curRepo.hrmLeavePolicies ?? []).find(
              (p) => p.workspaceId === workspaceId && p.leaveTypeId === req.leaveTypeId
            );
            const ledgerRes = buildApprovedLeaveConsumptionEntry(
              req,
              nextLedgerEntries,
              curRepo.hrmHolidays.filter((h) => h.workspaceId === workspaceId),
              leaveType,
              `گردش کار (${user.fullName})`,
              nowIso.slice(0, 10),
              policy?.allowNegativeBalance ?? false
            );
            if (ledgerRes.ok && ledgerRes.entry) {
              nextLedgerEntries = [ledgerRes.entry, ...nextLedgerEntries];
            }
          }

          draftRepoRef.current = {
            ...curRepo,
            hrmLeaveRequests: curRepo.hrmLeaveRequests.map((r) =>
              r.id === req.id
                ? {
                    ...r,
                    status: targetDecision,
                    reviewerName: `گردش کار (${user.fullName})`,
                    decidedAt: nowIso.slice(0, 10),
                    updatedAt: nowIso.slice(0, 10),
                    reviewNote: 'اعمال‌شده از طریق دامنه HRM پس از تأیید گردش کار',
                  }
                : r
            ),
            hrmLeaveBalanceEntries: nextLedgerEntries,
          };
          return {
            ok: true,
            summary:
              targetDecision === 'approved'
                ? `دامنه HRM درخواست مرخصی (${req.requestedWorkingDays} روز کاری) را تأیید و در محاسبه مانده اعمال کرد.`
                : 'دامنه HRM درخواست مرخصی را بدون کسر مانده رد کرد.',
          };
        }

        if (action.actionKey === 'registration_apply_review') {
          const regId = String(
            instance.currentVariables.registrationId ?? instance.sourceEntityId ?? ''
          );
          const reg = curRepo.registrations.find(
            (r) => r.id === regId && r.workspaceId === workspaceId
          );
          if (!reg) {
            return {
              ok: false,
              summary: 'رکورد ثبت‌نام یافت نشد.',
              errorMessage: 'ثبت‌نام هدف در فضای کاری فعال یافت نشد.',
            };
          }
          const targetStatus = action.config.targetStatus === 'rejected' ? 'rejected' : 'approved';
          if (targetStatus === 'approved' && reg.status !== 'approved') {
            const prog = curRepo.registrationPrograms.find((p) => p.id === reg.programId);
            if (prog) {
              const cap = computeProgramCapacity(prog, curRepo.registrations);
              if (cap.remainingCapacity <= 0) {
                return {
                  ok: false,
                  summary: 'تکمیل ظرفیت در ماژول ثبت‌نام',
                  errorMessage: `ماژول ثبت‌نام تأیید را مسدود کرد: ظرفیت برنامه «${prog.title}» تکمیل است (${cap.consumedCapacity}/${cap.capacity}).`,
                };
              }
            }
          }
          draftRepoRef.current = {
            ...curRepo,
            registrations: curRepo.registrations.map((r) =>
              r.id === reg.id ? { ...r, status: targetStatus, updatedAt: nowIso.slice(0, 10) } : r
            ),
          };
          return {
            ok: true,
            summary:
              targetStatus === 'approved'
                ? 'وضعیت ثبت‌نام با رعایت ظرفیت ماژول ثبت‌نام به تأییدشده تغییر یافت.'
                : 'وضعیت ثبت‌نام در ماژول ثبت‌نام به ردشده تغییر یافت.',
          };
        }

        if (action.actionKey === 'crm_apply_lead_review') {
          const leadId = String(instance.currentVariables.leadId ?? instance.sourceEntityId ?? '');
          const lead = curRepo.crmLeads.find(
            (l) => l.id === leadId && l.workspaceId === workspaceId
          );
          if (!lead) {
            return {
              ok: false,
              summary: 'سرنخ CRM یافت نشد.',
              errorMessage: 'سرنخ هدف در فضای کاری فعال وجود ندارد.',
            };
          }
          const noteId = wfMakeId('crmnote');
          draftRepoRef.current = {
            ...curRepo,
            crmNotes: [
              {
                id: noteId,
                workspaceId,
                entityType: 'lead',
                entityId: lead.id,
                authorUserId: user.id,
                authorName: `گردش کار (${user.fullName})`,
                content:
                  String(action.config.note ?? 'تأییدشده در گردش کار CRM — انتساب کمپین و فرم مبدأ حفظ شد.'),
                visibility: 'workspace',
                archived: false,
                createdAt: nowIso.slice(0, 10),
                updatedAt: nowIso.slice(0, 10),
              },
              ...curRepo.crmNotes,
            ],
          };
          return {
            ok: true,
            summary: `نتیجه بررسی روی سرنخ «${lead.title}» در CRM ثبت شد (انتساب منبع و وضعیت فرصت بدون تغییر غیرمجاز حفظ گردید).`,
          };
        }

        if (action.actionKey === 'create_notification' || action.actionKey === 'append_activity_comment') {
          const title = String(action.config.title ?? action.label);
          draftRepoRef.current = {
            ...curRepo,
            activityRecords: [
              {
                id: wfMakeId('act'),
                workspaceId,
                module: 'workflows' as const,
                entityId: instance.id,
                title: `[گردش کار] ${title}`,
                detail: `اجرای «${instance.workflowNameSnapshot}» — رکورد اعلان داخلی (بدون ارسال ایمیل/پیامک خارجی).`,
                actorName: user.fullName,
                severity: 'success' as const,
                createdAt: nowIso.slice(0, 10),
              },
              ...curRepo.activityRecords,
            ].slice(0, 120),
          };
          return {
            ok: true,
            summary: `اعلان داخلی «${title}» ثبت شد.`,
          };
        }

        if (action.actionKey === 'create_module_task') {
          const linkedId = wfMakeId('modtask');
          return {
            ok: true,
            linkedModuleTaskId: linkedId,
            summary: `وظیفه مرتبط (${linkedId}) در قرارداد ماژول وظایف ثبت و به فرآیند لینک شد.`,
          };
        }

        if (action.actionKey === 'set_variable') {
          const key = String(action.config.variableKey ?? 'updatedFlag');
          const value = action.config.value ?? true;
          return {
            ok: true,
            summary: `متغیر «${key}» مقداردهی شد.`,
            variableUpdates: { [key]: value },
          };
        }

        return {
          ok: true,
          summary: `عملیات کنترل‌شده «${action.label}» اجرا شد.`,
        };
      };
    },
    [workspaceId, user.fullName]
  );

  const metrics = useMemo(
    () =>
      computeWorkflowMetrics({
        workspaceId,
        currentUserId: user.id,
        nowIso: demoClockIso,
        definitions: repo.workflowDefinitions,
        instances: repo.workflowInstances,
        tasks: repo.workflowTasks,
        approvals: repo.workflowApprovals,
        events: repo.workflowEvents,
      }),
    [
      workspaceId,
      user.id,
      demoClockIso,
      repo.workflowDefinitions,
      repo.workflowInstances,
      repo.workflowTasks,
      repo.workflowApprovals,
      repo.workflowEvents,
    ]
  );

  /* ---------- Definition, Draft, Version & Template Operations ---------- */

  const saveWorkflowDefinitionAndDraft = useCallback(
    (params: {
      definitionId?: string;
      name: string;
      code: string;
      description: string;
      category: string;
      snapshot: WorkflowConfigurationSnapshot;
      changeNote?: string;
      publishImmediately?: boolean;
    }): MutationOutcome => {
      const cleanName = params.name.trim();
      const cleanCode = params.code.trim().toUpperCase();
      if (cleanName.length < 3) {
        return { ok: false, message: 'نام گردش کار باید حداقل ۳ کاراکتر باشد.' };
      }
      if (cleanCode.length < 2) {
        return { ok: false, message: 'کد یکتای گردش کار الزامی است.' };
      }
      if (!isWorkflowCodeUnique(cleanCode, workspaceId, repo.workflowDefinitions, params.definitionId)) {
        return { ok: false, message: `کد «${cleanCode}» در این فضای کاری تکراری است.` };
      }

      if (params.publishImmediately) {
        const validation = validateWorkflowSnapshot(params.snapshot, {
          workspaceFormIds: wsForms.map((f) => f.id),
        });
        if (!validation.valid) {
          const firstErr = validation.findings.find((f) => f.severity === 'error');
          return {
            ok: false,
            message: firstErr?.message ?? 'تعریف گردش کار دارای خطای اعتبارسنجی است و قابل انتشار نیست.',
          };
        }
      }

      const nowDate = demoClockIso.slice(0, 10);
      const existingDef = params.definitionId
        ? repo.workflowDefinitions.find(
            (d) => d.id === params.definitionId && d.workspaceId === workspaceId
          )
        : undefined;

      const defId = existingDef?.id ?? wfMakeId('wdef');
      const existingVersions = repo.workflowVersions.filter((v) => v.workflowDefinitionId === defId);
      const latestDraft = existingVersions.find((v) => v.status === 'draft');

      // Published versions are immutable: editing a published workflow creates a NEW draft version!
      let targetVersionId: string;
      let nextVersionNumber: number;
      let isNewVersionRecord = false;

      if (latestDraft) {
        targetVersionId = latestDraft.id;
        nextVersionNumber = latestDraft.versionNumber;
      } else {
        targetVersionId = wfMakeId('wfv');
        nextVersionNumber =
          existingVersions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
        isNewVersionRecord = true;
      }

      const frozenSnapshot = deepCloneSnapshot(params.snapshot);
      // Sync workflowVersionId across snapshot children
      frozenSnapshot.steps = frozenSnapshot.steps.map((s) => ({ ...s, workflowVersionId: targetVersionId }));
      frozenSnapshot.transitions = frozenSnapshot.transitions.map((t) => ({
        ...t,
        workflowVersionId: targetVersionId,
      }));
      frozenSnapshot.conditions = frozenSnapshot.conditions.map((c) => ({
        ...c,
        workflowVersionId: targetVersionId,
      }));
      frozenSnapshot.actions = frozenSnapshot.actions.map((a) => ({
        ...a,
        workflowVersionId: targetVersionId,
      }));
      frozenSnapshot.assignmentRules = frozenSnapshot.assignmentRules.map((r) => ({
        ...r,
        workflowVersionId: targetVersionId,
      }));
      frozenSnapshot.timeoutRules = frozenSnapshot.timeoutRules.map((t) => ({
        ...t,
        workflowVersionId: targetVersionId,
      }));
      frozenSnapshot.triggers = frozenSnapshot.triggers.map((t) => ({
        ...t,
        workflowVersionId: targetVersionId,
      }));

      const versionRecord: WorkflowVersion = {
        id: targetVersionId,
        workflowDefinitionId: defId,
        workspaceId,
        versionNumber: nextVersionNumber,
        status: params.publishImmediately ? 'published' : 'draft',
        changeNote:
          params.changeNote?.trim() ||
          (params.publishImmediately ? `انتشار نسخه v${nextVersionNumber}` : `پیش‌نویس نسخه v${nextVersionNumber}`),
        publishedAt: params.publishImmediately ? demoClockIso : null,
        publishedByUserId: params.publishImmediately ? user.id : null,
        configurationSnapshot: frozenSnapshot,
        createdAt: nowDate,
      };

      const nextDef: WorkflowDefinition = existingDef
        ? {
            ...existingDef,
            name: cleanName,
            code: cleanCode,
            description: params.description.trim(),
            category: params.category.trim() || 'عمومی',
            status: params.publishImmediately ? 'active' : existingDef.status,
            latestVersionId: targetVersionId,
            publishedVersionId: params.publishImmediately
              ? targetVersionId
              : existingDef.publishedVersionId,
            updatedAt: nowDate,
          }
        : {
            id: defId,
            workspaceId,
            name: cleanName,
            code: cleanCode,
            description: params.description.trim(),
            category: params.category.trim() || 'عمومی',
            status: params.publishImmediately ? 'active' : 'draft',
            ownerUserId: user.id,
            ownerName: user.fullName,
            latestVersionId: targetVersionId,
            publishedVersionId: params.publishImmediately ? targetVersionId : null,
            createdByUserId: user.id,
            createdAt: nowDate,
            updatedAt: nowDate,
            archivedAt: null,
          };

      updateRepo((prev) => {
        const nextDefs = existingDef
          ? prev.workflowDefinitions.map((d) => (d.id === defId ? nextDef : d))
          : [nextDef, ...prev.workflowDefinitions];

        const nextVers = isNewVersionRecord
          ? [versionRecord, ...prev.workflowVersions]
          : prev.workflowVersions.map((v) => (v.id === targetVersionId ? versionRecord : v));

        const nextEvent = {
          id: wfMakeId('wevt'),
          workspaceId,
          workflowInstanceId: null,
          workflowDefinitionId: defId,
          actorUserId: user.id,
          actorName: user.fullName,
          eventType: params.publishImmediately
            ? ('version_published' as const)
            : ('workflow_created' as const),
          stepId: null,
          taskId: null,
          occurredAt: demoClockIso,
          payloadSummary: params.publishImmediately
            ? `انتشار نسخه تغییرناپذیر v${nextVersionNumber} برای «${cleanName}» (اجراهای قبلی روی نسخه خود باقی می‌مانند).`
            : `ذخیره پیش‌نویس نسخه v${nextVersionNumber} برای «${cleanName}».`,
        };

        return {
          ...prev,
          workflowDefinitions: nextDefs,
          workflowVersions: nextVers,
          workflowEvents: [nextEvent, ...prev.workflowEvents].slice(0, 600),
        };
      });

      pushToast({
        tone: 'success',
        title: params.publishImmediately ? `نسخه v${nextVersionNumber} منتشر شد` : 'پیش‌نویس گردش کار ذخیره شد',
        description: cleanName,
      });

      return {
        ok: true,
        id: defId,
        message: params.publishImmediately
          ? `گردش کار «${cleanName}» در نسخه v${nextVersionNumber} منتشر شد.`
          : `پیش‌نویس نسخه v${nextVersionNumber} ذخیره شد.`,
      };
    },
    [workspaceId, repo.workflowDefinitions, repo.workflowVersions, wsForms, demoClockIso, user, updateRepo, pushToast]
  );

  const createWorkflowFromTemplate = useCallback(
    (templateId: string, customName?: string): MutationOutcome => {
      const tpl = templates.find((t) => t.id === templateId);
      if (!tpl) return { ok: false, message: 'الگوی مورد نظر یافت نشد.' };

      const suffix = Math.floor(100 + Math.random() * 899);
      const code = `${tpl.codePrefix}-${suffix}`;
      const newVerId = wfMakeId('wfv');
      const remappedSnap = instantiateSnapshotFromTemplate(tpl, newVerId);

      return saveWorkflowDefinitionAndDraft({
        name: customName?.trim() || `${tpl.name} (${suffix})`,
        code,
        description: tpl.description,
        category: tpl.category,
        snapshot: remappedSnap,
        changeNote: `ایجادشده از الگوی «${tpl.name}» با شناسه‌های تازه`,
        publishImmediately: true,
      });
    },
    [templates, saveWorkflowDefinitionAndDraft]
  );

  const duplicateWorkflowDefinition = useCallback(
    (definitionId: string): MutationOutcome => {
      const srcDef = definitions.find((d) => d.id === definitionId);
      if (!srcDef) return { ok: false, message: 'گردش کار یافت نشد.' };
      const srcVer = versions.find(
        (v) => v.id === (srcDef.publishedVersionId ?? srcDef.latestVersionId)
      );
      if (!srcVer) return { ok: false, message: 'نسخه معتبری برای کپی یافت نشد.' };

      const suffix = Math.floor(10 + Math.random() * 89);
      const tempTpl = {
        id: 'dup',
        workspaceId,
        isSystemTemplate: false,
        name: srcDef.name,
        codePrefix: srcDef.code,
        category: srcDef.category,
        description: srcDef.description,
        sourceModule: 'workflows' as const,
        snapshot: srcVer.configurationSnapshot,
        createdAt: demoClockIso.slice(0, 10),
      };
      const remapped = instantiateSnapshotFromTemplate(tempTpl, wfMakeId('wfv'));

      return saveWorkflowDefinitionAndDraft({
        name: `${srcDef.name} (کپی)`,
        code: `${srcDef.code}-COPY-${suffix}`,
        description: srcDef.description,
        category: srcDef.category,
        snapshot: remapped,
        changeNote: `کپی از «${srcDef.name}»`,
        publishImmediately: false,
      });
    },
    [definitions, versions, workspaceId, demoClockIso, saveWorkflowDefinitionAndDraft]
  );

  const updateWorkflowDefinitionStatus = useCallback(
    (definitionId: string, nextStatus: WorkflowDefinitionStatus): MutationOutcome => {
      const target = definitions.find((d) => d.id === definitionId);
      if (!target) return { ok: false, message: 'گردش کار یافت نشد.' };
      if (nextStatus === 'active' && !target.publishedVersionId) {
        return { ok: false, message: 'برای فعال‌سازی، ابتدا باید یک نسخه معتبر منتشر کنید.' };
      }
      const nowDate = demoClockIso.slice(0, 10);
      updateRepo((prev) => ({
        ...prev,
        workflowDefinitions: prev.workflowDefinitions.map((d) =>
          d.id === definitionId
            ? {
                ...d,
                status: nextStatus,
                updatedAt: nowDate,
                archivedAt: nextStatus === 'archived' ? nowDate : null,
              }
            : d
        ),
      }));
      pushToast({
        tone: 'success',
        title: 'وضعیت گردش کار به‌روزرسانی شد',
        description: `تغییر وضعیت «${target.name}» اجراهای تاریخی و فعال را حفظ کرد.`,
      });
      return { ok: true, message: 'وضعیت گردش کار تغییر کرد.' };
    },
    [definitions, demoClockIso, updateRepo, pushToast]
  );

  /* ---------- Runtime Instance, Trigger, Task & Clock Operations ---------- */

  const startManualInstance = useCallback(
    (params: {
      definitionId: string;
      variables?: Record<string, unknown>;
      sourceModule?: WorkflowSourceModule | null;
      sourceEntityType?: string | null;
      sourceEntityId?: string | null;
      sourceEntityLabel?: string | null;
      sourceFormSubmissionId?: string | null;
    }): MutationOutcome => {
      let outcome: MutationOutcome = { ok: false, message: 'خطا در آغاز فرآیند.' };

      updateRepo((prev) => {
        const draftRef = { current: prev };
        const executor = createDomainActionExecutor(draftRef);
        const res = startWorkflowInstanceEngine({
          state: extractWorkflowSlice(prev),
          workspaceId,
          definitionId: params.definitionId,
          actors: actorDirectory,
          variables: params.variables,
          sourceModule: params.sourceModule,
          sourceEntityType: params.sourceEntityType,
          sourceEntityId: params.sourceEntityId,
          sourceEntityLabel: params.sourceEntityLabel,
          sourceFormSubmissionId: params.sourceFormSubmissionId,
          actionExecutor: executor,
          nowIso: prev.workflowDemoClockIso,
        });
        outcome = { ok: res.ok, message: res.message, id: res.instanceId };
        if (!res.ok) return prev;
        return { ...draftRef.current, ...res.state };
      });

      pushToast({
        tone: outcome.ok ? 'success' : 'warning',
        title: outcome.ok ? 'اجرای گردش کار آغاز شد' : 'امکان آغاز وجود ندارد',
        description: outcome.message,
      });
      return outcome;
    },
    [workspaceId, actorDirectory, createDomainActionExecutor, updateRepo, pushToast]
  );

  const emitCrossModuleTrigger = useCallback(
    (params: {
      sourceModule: WorkflowSourceModule;
      sourceEvent: string;
      sourceEntityType: string;
      sourceEntityId: string;
      sourceEntityLabel: string;
      triggerEventId: string;
      variables?: Record<string, unknown>;
      sourceFormSubmissionId?: string | null;
      formId?: string | null;
    }): MutationOutcome => {
      let outcome: MutationOutcome = { ok: false, message: '' };

      updateRepo((prev) => {
        const draftRef = { current: prev };
        const executor = createDomainActionExecutor(draftRef);
        const res = dispatchLocalTriggerEventEngine({
          state: extractWorkflowSlice(prev),
          workspaceId,
          ...params,
          actors: actorDirectory,
          actionExecutor: executor,
          nowIso: prev.workflowDemoClockIso,
        });
        outcome = {
          ok: res.startedInstanceIds.length > 0 || res.duplicateBlockedCount > 0,
          message: res.message,
          id: res.startedInstanceIds[0],
        };
        return { ...draftRef.current, ...res.state };
      });

      pushToast({
        tone: outcome.ok ? 'success' : 'info',
        title: 'پردازش محرک رویداد محلی',
        description: outcome.message,
      });
      return outcome;
    },
    [workspaceId, actorDirectory, createDomainActionExecutor, updateRepo, pushToast]
  );

  const submitTaskDecision = useCallback(
    (params: {
      taskId: string;
      decision?: ApprovalDecisionChoice;
      comment?: string;
      actorOverrideUserId?: string;
      actorOverrideName?: string;
      variableUpdates?: Record<string, unknown>;
    }): MutationOutcome => {
      let outcome: MutationOutcome = { ok: false, message: 'خطا در ثبت تصمیم.' };
      const actorId = params.actorOverrideUserId ?? user.id;
      const actorName = params.actorOverrideName ?? user.fullName;

      updateRepo((prev) => {
        const draftRef = { current: prev };
        const executor = createDomainActionExecutor(draftRef);
        const res = completeWorkflowTaskEngine({
          state: extractWorkflowSlice(prev),
          workspaceId,
          taskId: params.taskId,
          actorUserId: actorId,
          actorName,
          decision: params.decision,
          comment: params.comment,
          variableUpdates: params.variableUpdates,
          actors: actorDirectory,
          actionExecutor: executor,
          nowIso: prev.workflowDemoClockIso,
        });
        outcome = { ok: res.ok, message: res.message, id: res.instanceId };
        if (!res.ok) return prev;
        return { ...draftRef.current, ...res.state };
      });

      pushToast({
        tone: outcome.ok ? 'success' : 'warning',
        title: outcome.ok ? 'تصمیم و گام فرآیند ثبت شد' : 'امکان ثبت تصمیم وجود ندارد',
        description: outcome.message,
      });
      return outcome;
    },
    [workspaceId, user.id, user.fullName, actorDirectory, createDomainActionExecutor, updateRepo, pushToast]
  );

  const claimOrReleaseTask = useCallback(
    (taskId: string, mode: 'claim' | 'release', reassignUser?: { userId: string; fullName: string }): MutationOutcome => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return { ok: false, message: 'وظیفه یافت نشد.' };

      updateRepo((prev) => {
        const nowIso = prev.workflowDemoClockIso;
        const nextUserId =
          mode === 'release' ? null : (reassignUser?.userId ?? user.id);
        const nextUserName =
          mode === 'release' ? 'در صف تیم' : (reassignUser?.fullName ?? user.fullName);

        const assignRecord = {
          id: wfMakeId('wasgn'),
          workflowTaskId: taskId,
          assigneeUserId: nextUserId,
          assigneeName: nextUserName,
          assigneeRoleId: target.assigneeRoleId,
          assignedByName: user.fullName,
          assignedAt: nowIso,
          reason:
            mode === 'release'
              ? 'آزادسازی وظیفه به صف تیم'
              : reassignUser
                ? `بازارجاع صریح به ${reassignUser.fullName}`
                : 'پذیرش وظیفه توسط کاربر',
        };

        const evt = {
          id: wfMakeId('wevt'),
          workspaceId,
          workflowInstanceId: target.workflowInstanceId,
          workflowDefinitionId: null,
          actorUserId: user.id,
          actorName: user.fullName,
          eventType:
            mode === 'release'
              ? ('task_released' as const)
              : reassignUser
                ? ('task_reassigned' as const)
                : ('task_claimed' as const),
          stepId: target.workflowStepId,
          taskId,
          occurredAt: nowIso,
          payloadSummary: assignRecord.reason,
        };

        return {
          ...prev,
          workflowTasks: prev.workflowTasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  status: mode === 'release' ? 'available' : 'claimed',
                  assigneeUserId: nextUserId,
                  assigneeName: nextUserName,
                  claimedAt: mode === 'release' ? null : nowIso,
                }
              : t
          ),
          workflowAssignments: [assignRecord, ...prev.workflowAssignments],
          workflowActionInboxItems: prev.workflowActionInboxItems.map((inb) =>
            inb.workflowTaskId === taskId && inb.status === 'open'
              ? { ...inb, assigneeUserId: nextUserId }
              : inb
          ),
          workflowEvents: [evt, ...prev.workflowEvents].slice(0, 600),
        };
      });

      pushToast({
        tone: 'success',
        title: mode === 'release' ? 'وظیفه آزاد شد' : reassignUser ? 'وظیفه بازارجاع شد' : 'وظیفه پذیرفته شد',
      });
      return { ok: true, message: 'تغییر وضعیت وظیفه ثبت شد.' };
    },
    [tasks, workspaceId, user.id, user.fullName, updateRepo, pushToast]
  );

  const controlInstanceLifecycle = useCallback(
    (instanceId: string, action: 'suspend' | 'resume' | 'cancel'): MutationOutcome => {
      const inst = instances.find((i) => i.id === instanceId);
      if (!inst) return { ok: false, message: 'اجرا یافت نشد.' };

      updateRepo((prev) => {
        const nowIso = prev.workflowDemoClockIso;
        const nextStatus =
          action === 'suspend'
            ? 'suspended'
            : action === 'cancel'
              ? 'cancelled'
              : 'waiting';
        const evtType =
          action === 'suspend'
            ? ('instance_suspended' as const)
            : action === 'cancel'
              ? ('instance_cancelled' as const)
              : ('instance_resumed' as const);

        return {
          ...prev,
          workflowInstances: prev.workflowInstances.map((i) =>
            i.id === instanceId
              ? {
                  ...i,
                  status: nextStatus,
                  cancelledAt: action === 'cancel' ? nowIso : i.cancelledAt,
                  outcome: action === 'cancel' ? 'cancelled' : i.outcome,
                }
              : i
          ),
          workflowTasks:
            action === 'cancel'
              ? prev.workflowTasks.map((t) =>
                  t.workflowInstanceId === instanceId && t.status !== 'completed'
                    ? { ...t, status: 'cancelled', completedAt: nowIso }
                    : t
                )
              : prev.workflowTasks,
          workflowActionInboxItems:
            action === 'cancel'
              ? prev.workflowActionInboxItems.map((inb) =>
                  inb.workflowInstanceId === instanceId && inb.status === 'open'
                    ? { ...inb, status: 'cancelled', resolvedAt: nowIso }
                    : inb
                )
              : prev.workflowActionInboxItems,
          workflowEvents: [
            {
              id: wfMakeId('wevt'),
              workspaceId,
              workflowInstanceId: instanceId,
              workflowDefinitionId: inst.workflowDefinitionId,
              actorUserId: user.id,
              actorName: user.fullName,
              eventType: evtType,
              stepId: null,
              taskId: null,
              occurredAt: nowIso,
              payloadSummary:
                action === 'suspend'
                  ? 'تعلیق موقت اجرای فرآیند (تاریخچه حفظ شد).'
                  : action === 'cancel'
                    ? 'لغو فرآیند و بستن وظایف باز (تاریخچه حفظ شد).'
                    : 'ازسرگیری اجرای فرآیند.',
            },
            ...prev.workflowEvents,
          ].slice(0, 600),
        };
      });

      pushToast({
        tone: 'info',
        title:
          action === 'suspend'
            ? 'فرآیند معلق شد'
            : action === 'cancel'
              ? 'فرآیند لغو شد'
              : 'فرآیند از سر گرفته شد',
      });
      return { ok: true, message: 'عملیات انجام شد.' };
    },
    [instances, workspaceId, user.id, user.fullName, updateRepo, pushToast]
  );

  const advanceDemoClockAndEvaluate = useCallback(
    (hoursToAdd: number): MutationOutcome => {
      let summaryMsg = '';
      updateRepo((prev) => {
        const nextClock = addHoursIso(prev.workflowDemoClockIso, hoursToAdd);
        const draftRef = { current: prev };
        const executor = createDomainActionExecutor(draftRef);
        const res = evaluateTimersAndEscalationsEngine({
          state: extractWorkflowSlice(prev),
          workspaceId,
          nowIso: nextClock,
          actors: actorDirectory,
          actionExecutor: executor,
        });
        summaryMsg = `ساعت شبیه‌ساز ${hoursToAdd} ساعت جلو رفت · تایمر فعال‌شده: ${res.firedCount} · ارجاع تصاعدی: ${res.escalatedCount} · ادامه انتظار: ${res.resumedCount}`;
        return { ...draftRef.current, ...res.state };
      });
      pushToast({
        tone: 'info',
        title: 'ارزیابی ساعت شبیه‌ساز و SLA',
        description: summaryMsg,
      });
      return { ok: true, message: summaryMsg };
    },
    [workspaceId, actorDirectory, createDomainActionExecutor, updateRepo, pushToast]
  );

  const exportWorkflowsJson = useCallback(() => {
    return JSON.stringify(
      {
        workspaceId,
        demoClockIso,
        definitions,
        versions,
        instances,
        tasks,
        approvals,
        timers,
        actionExecutions,
        events,
      },
      null,
      2
    );
  }, [workspaceId, demoClockIso, definitions, versions, instances, tasks, approvals, timers, actionExecutions, events]);

  return {
    workspaceId,
    activeWorkspace,
    currentUser: user,
    demoClockIso,
    definitions,
    versions,
    templates,
    instances,
    tokens,
    tasks,
    assignments,
    approvals,
    timers,
    actionExecutions,
    events,
    actionInboxItems,
    metrics,
    actorDirectory,
    // Cross-module workspace refs
    wsForms,
    wsRegistrations,
    wsPrograms,
    wsHrmEmployees,
    wsHrmLeaveRequests,
    wsCrmLeads,
    // Operations
    saveWorkflowDefinitionAndDraft,
    createWorkflowFromTemplate,
    duplicateWorkflowDefinition,
    updateWorkflowDefinitionStatus,
    startManualInstance,
    emitCrossModuleTrigger,
    submitTaskDecision,
    claimOrReleaseTask,
    controlInstanceLifecycle,
    advanceDemoClockAndEvaluate,
    exportWorkflowsJson,
  };
}
