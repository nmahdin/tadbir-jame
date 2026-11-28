/* ==================== TADBIR Comprehensive — 360° Specialist Project Workspace ==================== */

import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  FolderGit2,
  GanttChart,
  GitPullRequest,
  Layers,
  Link2,
  Lock,
  MessageSquare,
  Paperclip,
  Plus,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react';
import {
  OceanButton,
  OceanField,
  OceanInput,
  OceanPanel,
  OceanSegmentedTabs,
  OceanSelect,
  OceanStatusBadge,
  OceanTextarea,
  PageHeader,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanEmptyState } from '../../../shared/ocean-ui/OceanOverlays';
import { Checkbox } from '../../../components/ui/Checkbox';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { evaluateProjectCompletionGate } from '../engine';
import { ProjectsNavigationBar } from '../components/ProjectsNavigationBar';
import { ProjectGanttAndCpmView } from '../components/ProjectGanttAndCpmView';
import { TasksWorkspaceView } from '../components/TasksWorkspaceView';
import {
  CHANGE_REQUEST_STATUS_LABELS,
  DELIVERABLE_STATUS_LABELS,
  ISSUE_STATUS_LABELS,
  MILESTONE_STATUS_LABELS,
  PROGRESS_RULE_LABELS,
  PROJECT_CLASSIFICATION_LABELS,
  PROJECT_HEALTH_LABELS,
  PROJECT_PRIORITY_LABELS,
  PROJECT_ROLE_LABELS,
  PROJECT_STATUS_LABELS,
  PROJECT_VISIBILITY_LABELS,
  RISK_CATEGORY_LABELS,
  RISK_STATUS_LABELS,
  type PmDeliverableStatus,
  type PmIssueSeverity,
  type PmProject,
  type PmRisk,
  type PmRiskImpact,
  type PmRiskLikelihood,
  type ProjectLifecycleStatus,
  type ProjectMemberRole,
  type ProjectProgressRule,
} from '../types';
import { useProjects } from '../useProjects';

function formatToman(n: number): string {
  return `${toPersianDigits(Math.round(n).toLocaleString('en-US'))} تومان`;
}

export const ProjectDetail360Page: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const pm = useProjects();

  const project = useMemo(
    () => pm.projects.find((p) => p.id === projectId) ?? null,
    [pm.projects, projectId]
  );

  const [activeTab, setActiveTab] = useState<string>('charter');

  // Local form states
  const [phaseName, setPhaseName] = useState('');
  const [phaseStart, setPhaseStart] = useState(project?.plannedStartDate ?? pm.referenceTodayIso);
  const [phaseEnd, setPhaseEnd] = useState(project?.plannedEndDate ?? '2026-12-20');
  const [phaseGate, setPhaseGate] = useState(true);

  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState('2026-12-15');
  const [msMandatory, setMsMandatory] = useState(true);

  const [dlvTitle, setDlvTitle] = useState('');
  const [dlvCriteria, setDlvCriteria] = useState('');
  const [dlvDue, setDlvDue] = useState('2026-12-15');
  const [dlvMandatory, setDlvMandatory] = useState(true);

  const [wpPhaseId, setWpPhaseId] = useState('');
  const [wpCode, setWpCode] = useState('3.1');
  const [wpTitle, setWpTitle] = useState('');
  const [wpHours, setWpHours] = useState('16');

  const [memEmpId, setMemEmpId] = useState(pm.wsEmployees[0]?.id ?? '');
  const [memJobTitle, setMemJobTitle] = useState('کارشناس اجرایی پروژه');
  const [memRole, setMemRole] = useState<ProjectMemberRole>('contributor');
  const [memAlloc, setMemAlloc] = useState('50');
  const [memCap, setMemCap] = useState('40');

  const [timeTaskId, setTimeTaskId] = useState('');
  const [timeEmpId, setTimeEmpId] = useState(pm.wsEmployees[0]?.id ?? '');
  const [timeDate, setTimeDate] = useState(pm.referenceTodayIso);
  const [timeMinutes, setTimeMinutes] = useState('90');
  const [timeDesc, setTimeDesc] = useState('');
  const [timeBillable, setTimeBillable] = useState(true);
  const [timeSyncHrm, setTimeSyncHrm] = useState(true);

  const [riskTitle, setRiskTitle] = useState('');
  const [riskCat, setRiskCat] = useState<PmRisk['category']>('schedule');
  const [riskLike, setRiskLike] = useState<PmRiskLikelihood>(3);
  const [riskImpact, setRiskImpact] = useState<PmRiskImpact>(4);
  const [riskMitigation, setRiskMitigation] = useState('');

  const [issueTitle, setIssueTitle] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [issueSev, setIssueSev] = useState<PmIssueSeverity>('high');
  const [issueBlocker, setIssueBlocker] = useState(true);

  const [decTitle, setDecTitle] = useState('');
  const [decRationale, setDecRationale] = useState('');

  const [crTitle, setCrTitle] = useState('');
  const [crScope, setCrScope] = useState('');
  const [crDays, setCrDays] = useState('5');
  const [crBudget, setCrBudget] = useState('3000000');
  const [crHours, setCrHours] = useState('12');

  const [bslName, setBslName] = useState('');
  const [bslNotes, setBslNotes] = useState('');
  const [compareBaselineId, setCompareBaselineId] = useState('');

  const [commentBody, setCommentBody] = useState('');
  const [attFileName, setAttFileName] = useState('');
  const [attDamCode, setAttDamCode] = useState('');
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingNotes, setMeetingNotes] = useState('');

  // Finance link editor
  const [linkFinProjId, setLinkFinProjId] = useState(project?.links.financeProjectId ?? '');
  const [linkFinBudgetId, setLinkFinBudgetId] = useState(project?.links.financeBudgetId ?? '');
  const [linkCrmCompanyId, setLinkCrmCompanyId] = useState(project?.links.crmCompanyId ?? '');

  if (!project) {
    return (
      <PageSurface>
        <ProjectsNavigationBar
          activeTimers={pm.activeTimers}
          onStopTimer={pm.stopTimerAndLog}
          simulatedRole={pm.simulatedRole}
          onChangeRole={pm.setSimulatedRole}
          workspaceName={pm.activeWorkspace.name}
          schemaVersion={pm.schemaVersion}
        />
        <OceanEmptyState
          title="پروژه مورد نظر در این فضای کاری یافت نشد"
          description="ممکن است شناسه پروژه مربوط به فضای کاری دیگری باشد (ایزولاسیون کامل فضاهای کاری)."
          action={
            <Link to="/projects/list">
              <OceanButton variant="primary">بازگشت به فهرست پروژه‌ها</OceanButton>
            </Link>
          }
        />
      </PageSurface>
    );
  }

  // Strict Project Access Control (cannot bypass via arbitrary URL!)
  const canView = pm.checkProjectPermission(project, 'view_project');
  if (!canView) {
    return (
      <PageSurface>
        <ProjectsNavigationBar
          activeTimers={pm.activeTimers}
          onStopTimer={pm.stopTimerAndLog}
          simulatedRole={pm.simulatedRole}
          onChangeRole={pm.setSimulatedRole}
          workspaceName={pm.activeWorkspace.name}
          schemaVersion={pm.schemaVersion}
        />
        <OceanPanel className="py-10 text-center space-y-3">
          <Lock className="w-10 h-10 text-amber-500 mx-auto" />
          <h2 className="text-[16px] font-bold text-[var(--ocean-ink)]">
            دسترسی محدود به اعضای تیم پروژه ({PROJECT_VISIBILITY_LABELS[project.visibility]})
          </h2>
          <p className="text-[13px] text-[var(--ocean-ink-secondary)] max-w-lg mx-auto">
            پروژه «{project.name}» دارای سطح دسترسی محدود است و نقش فعلی شما (کاربر غیرعضو پروژه) مجوز مشاهده اطلاعات آن را ندارد.
          </p>
          <div className="pt-2">
            <Link to="/projects/list">
              <OceanButton variant="secondary" icon={<ArrowRight className="w-4 h-4" />}>
                بازگشت به فهرست پروژه‌ها
              </OceanButton>
            </Link>
          </div>
        </OceanPanel>
      </PageSurface>
    );
  }

  const canEdit = pm.checkProjectPermission(project, 'edit_project');
  const canManageTasks = pm.checkProjectPermission(project, 'manage_tasks');
  const canApproveDeliverable = pm.checkProjectPermission(project, 'approve_deliverable');
  const canApproveCr = pm.checkProjectPermission(project, 'approve_change_request');
  const canManageFinance = pm.checkProjectPermission(project, 'manage_finance_links');
  const canCaptureBaseline = pm.checkProjectPermission(project, 'capture_baseline');
  const canManageMembers = pm.checkProjectPermission(project, 'manage_members');

  const pPhases = pm.phases.filter((x) => x.projectId === project.id).sort((a, b) => a.orderIndex - b.orderIndex);
  const pWorkPackages = pm.workPackages.filter((x) => x.projectId === project.id);
  const pMilestones = pm.milestones.filter((x) => x.projectId === project.id);
  const pDeliverables = pm.deliverables.filter((x) => x.projectId === project.id);
  const pTasks = pm.tasks.filter((x) => x.projectId === project.id);
  const pDeps = pm.taskDependencies.filter((x) => x.projectId === project.id);
  const pMembers = pm.projectMembers.filter((x) => x.projectId === project.id);
  const pTimeEntries = pm.timeEntries.filter((x) => x.projectId === project.id);
  const pRisks = pm.risks.filter((x) => x.projectId === project.id);
  const pIssues = pm.issues.filter((x) => x.projectId === project.id);
  const pDecisions = pm.decisions.filter((x) => x.projectId === project.id);
  const pCrs = pm.changeRequests.filter((x) => x.projectId === project.id);
  const pBaselines = pm.baselines.filter((x) => x.projectId === project.id);
  const pComments = pm.comments.filter((x) => x.projectId === project.id);
  const pAttachments = pm.attachments.filter((x) => x.projectId === project.id);
  const pMeetings = pm.meetings.filter((x) => x.projectId === project.id);
  const pLogs = pm.activityLogs.filter((x) => x.projectId === project.id);

  const progressPct = pm.projectProgressMap.get(project.id) ?? 0;
  const schedule = pm.projectScheduleMap.get(project.id)!;
  const financials = pm.projectFinancialsMap.get(project.id)!;
  const timeSummary = pm.projectTimeMap.get(project.id)!;

  const completionGate = evaluateProjectCompletionGate({
    project,
    deliverables: pDeliverables,
    milestones: pMilestones,
    issues: pIssues,
    changeRequests: pCrs,
    requireDeliverableSignOff: pm.settings.requireDeliverableSignOffForClosure,
  });

  const activeComparisonId = compareBaselineId || pBaselines[0]?.id || '';
  const baselineComparison = activeComparisonId ? pm.getBaselineComparison(activeComparisonId) : null;

  const projectWorkload = pm.workloadMatrix.filter((w) =>
    pMembers.some((m) => (m.employeeId || m.displayName) === w.resourceKey)
  );

  return (
    <PageSurface className="space-y-5">
      <ProjectsNavigationBar
        activeTimers={pm.activeTimers}
        onStopTimer={pm.stopTimerAndLog}
        simulatedRole={pm.simulatedRole}
        onChangeRole={pm.setSimulatedRole}
        workspaceName={pm.activeWorkspace.name}
        schemaVersion={pm.schemaVersion}
      />

      <PageHeader
        eyebrow={`${project.code} · ${PROJECT_CLASSIFICATION_LABELS[project.classification]} · مالک: ${project.ownerName}`}
        title={project.name}
        subtitle={project.description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <OceanStatusBadge
              tone={
                project.status === 'completed'
                  ? 'success'
                  : project.status === 'at_risk'
                    ? 'danger'
                    : 'info'
              }
              label={PROJECT_STATUS_LABELS[project.status]}
            />
            <OceanStatusBadge
              tone={
                project.health === 'on_track' || project.health === 'completed'
                  ? 'success'
                  : project.health === 'critical'
                    ? 'danger'
                    : 'warning'
              }
              label={`سلامت: ${PROJECT_HEALTH_LABELS[project.health]}`}
            />
            <Link to="/projects/list">
              <OceanButton size="sm" variant="secondary" icon={<ArrowRight className="w-3.5 h-3.5" />}>
                فهرست پروژه‌ها
              </OceanButton>
            </Link>
          </div>
        }
      />

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">پیشرفت محاسبه‌شده</p>
          <p className="text-[18px] font-bold text-[#2563EB] dark:text-blue-400 tabular-nums mt-0.5">
            {toPersianDigits(progressPct)}٪
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">مسیر بحرانی / تأخیر</p>
          <p className="text-[15px] font-bold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
            {toPersianDigits(schedule.criticalTaskIds.length)} بحرانی · {toPersianDigits(schedule.overdueTaskIds.length)} تأخیر
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">کارکرد واقعی / برنامه</p>
          <p className="text-[15px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
            {toPersianDigits(timeSummary.totalHours)} / {toPersianDigits(project.plannedEffortHours)} ساعت
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">بودجه مصوب</p>
          <p className="text-[14px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
            {formatToman(financials.approvedBudgetToman)}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">تعهدات + هزینه واقعی</p>
          <p className="text-[14px] font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
            {formatToman(financials.procurementCommitmentsToman + financials.actualExpensesToman)}
          </p>
        </OceanPanel>
        <OceanPanel className="py-3 px-3.5">
          <p className="text-[11px] text-[var(--ocean-ink-muted)]">ریسک و درخواست تغییر</p>
          <p className="text-[15px] font-bold text-[var(--ocean-ink)] tabular-nums mt-0.5">
            {toPersianDigits(pRisks.length)} ریسک · {toPersianDigits(pCrs.length)} CR
          </p>
        </OceanPanel>
      </div>

      {/* 9 Specialist Tabs */}
      <OceanSegmentedTabs
        wrap
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'charter', label: 'منشور و چرخه حیات' },
          { id: 'wbs', label: 'WBS، مایلستون و تحویل‌شدنی', count: pPhases.length + pMilestones.length },
          { id: 'tasks', label: 'وظایف و کانبان', count: pTasks.length },
          { id: 'schedule', label: 'گانت و مسیر بحرانی (CPM)' },
          { id: 'resources', label: 'تیم و بار کاری', count: pMembers.length },
          { id: 'time', label: 'زمان‌سنجی و HRM', count: pTimeEntries.length },
          { id: 'finance', label: 'کنترل مالی و تدارکات' },
          { id: 'risks', label: 'ریسک، مسئله و تغییر (CR)', count: pRisks.length + pIssues.length + pCrs.length },
          { id: 'baseline', label: 'خط مبنا (Baseline) و همکاری', count: pBaselines.length },
        ]}
      />

      {/* ==================== TAB 1: CHARTER & LIFECYCLE ==================== */}
      {activeTab === 'charter' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <OceanPanel
            className="xl:col-span-2 space-y-4"
            title="منشور پروژه (Project Charter)"
            subtitle={`حامی پروژه: ${project.charter.sponsorName} · تاریخ تصویب: ${project.charter.approvedAt ?? 'ثبت نشده'}`}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px]">
              <div className="p-3.5 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-1.5">
                <p className="font-bold text-[var(--ocean-ink)]">اهداف کلیدی پروژه</p>
                <ul className="list-disc pr-4 space-y-1 text-[var(--ocean-ink-secondary)]">
                  {project.charter.objectives.map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-1.5">
                <p className="font-bold text-[var(--ocean-ink)]">معیارهای موفقیت و پذیرش</p>
                <ul className="list-disc pr-4 space-y-1 text-[var(--ocean-ink-secondary)]">
                  {project.charter.successCriteria.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[12.5px]">
              <div>
                <p className="font-semibold text-[var(--ocean-ink)] mb-1">خلاصه محدوده (In-Scope)</p>
                <p className="text-[var(--ocean-ink-secondary)] leading-relaxed">{project.charter.scopeSummary}</p>
              </div>
              <div>
                <p className="font-semibold text-[var(--ocean-ink)] mb-1">خارج از محدوده (Out-of-Scope)</p>
                <p className="text-[var(--ocean-ink-secondary)] leading-relaxed">
                  {project.charter.outOfScope || 'موردی ثبت نشده است.'}
                </p>
              </div>
            </div>
            {canEdit && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-[var(--ocean-border-subtle)]">
                <OceanField label="قاعده محاسبه پیشرفت">
                  <OceanSelect
                    value={project.progressRule}
                    onChange={(e) =>
                      pm.updateProjectDetails(project.id, {
                        progressRule: e.target.value as ProjectProgressRule,
                      })
                    }
                  >
                    {(Object.keys(PROGRESS_RULE_LABELS) as ProjectProgressRule[]).map((r) => (
                      <option key={r} value={r}>
                        {PROGRESS_RULE_LABELS[r]}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="سطح دسترسی پروژه">
                  <OceanSelect
                    value={project.visibility}
                    onChange={(e) =>
                      pm.updateProjectDetails(project.id, {
                        visibility: e.target.value as PmProject['visibility'],
                      })
                    }
                  >
                    {(Object.keys(PROJECT_VISIBILITY_LABELS) as PmProject['visibility'][]).map((v) => (
                      <option key={v} value={v}>
                        {PROJECT_VISIBILITY_LABELS[v]}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="اولویت پروژه">
                  <OceanSelect
                    value={project.priority}
                    onChange={(e) =>
                      pm.updateProjectDetails(project.id, {
                        priority: e.target.value as PmProject['priority'],
                      })
                    }
                  >
                    {(Object.keys(PROJECT_PRIORITY_LABELS) as PmProject['priority'][]).map((p) => (
                      <option key={p} value={p}>
                        {PROJECT_PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </OceanSelect>
                </OceanField>
              </div>
            )}
          </OceanPanel>

          {/* Lifecycle & Strict Completion Gate */}
          <OceanPanel
            title="کنترل چرخه حیات و دروازه اختتام پروژه"
            subtitle="تکمیل ۱۰۰٪ وظایف به‌تنهایی پروژه را مختومه نمی‌کند؛ تأیید تحویل‌شدنی‌های الزامی و بستن موانع بحرانی الزامی است."
            className="space-y-4"
          >
            <div className="space-y-2">
              <p className="text-[12px] font-semibold text-[var(--ocean-ink-secondary)]">انتقال وضعیت پروژه:</p>
              <div className="flex flex-wrap gap-1.5">
                {(['planned', 'active', 'on_hold', 'at_risk', 'completed'] as ProjectLifecycleStatus[]).map((st) => (
                  <OceanButton
                    key={st}
                    size="xs"
                    variant={project.status === st ? 'primary' : 'secondary'}
                    disabled={!canEdit || project.status === st}
                    onClick={() => pm.transitionProjectStatus(project.id, st)}
                  >
                    {PROJECT_STATUS_LABELS[st]}
                  </OceanButton>
                ))}
              </div>
            </div>

            <div
              className={`p-3.5 rounded-xl border text-[12px] space-y-2 ${
                completionGate.canComplete
                  ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
                  : 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                {completionGate.canComplete ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-800 dark:text-emerald-300">شرایط اختتام پروژه برقرار است</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                    <span className="text-amber-900 dark:text-amber-300">موانع فعال دروازه اختتام (Completion Gate)</span>
                  </>
                )}
              </div>
              {completionGate.blockers.map((b, idx) => (
                <p key={idx} className="text-[var(--ocean-ink-secondary)] leading-relaxed">
                  • {b}
                </p>
              ))}
            </div>
          </OceanPanel>
        </div>
      )}

      {/* ==================== TAB 2: WBS, PHASES, MILESTONES & DELIVERABLES ==================== */}
      {activeTab === 'wbs' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Phases & Work Packages */}
            <OceanPanel title="فازها و بسته‌های کاری (WBS)" subtitle="ساختار سلسله‌مراتبی اجرای پروژه">
              <div className="space-y-3">
                {pPhases.map((ph) => {
                  const wps = pWorkPackages.filter((w) => w.phaseId === ph.id);
                  return (
                    <div key={ph.id} className="p-3.5 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#2563EB]">{ph.code}</span>
                          <span className="font-bold text-[13px] text-[var(--ocean-ink)]">{ph.name}</span>
                        </div>
                        <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)]" dir="ltr">
                          {ph.plannedStartDate} → {ph.plannedEndDate}
                        </span>
                      </div>
                      {wps.length > 0 && (
                        <div className="pr-4 space-y-1.5 pt-1">
                          {wps.map((wp) => (
                            <div key={wp.id} className="flex items-center justify-between text-[12px] p-2 rounded-lg bg-[var(--ocean-surface)] border border-[var(--ocean-border-subtle)]">
                              <span>
                                <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)] ml-1.5">WBS {wp.wbsCode}</span>
                                <span className="font-medium text-[var(--ocean-ink)]">{wp.title}</span>
                              </span>
                              <span className="text-[11px] text-[var(--ocean-ink-muted)]">
                                {toPersianDigits(wp.plannedHours)} ساعت · {formatToman(wp.plannedCostToman)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {canEdit && (
                  <div className="p-3 rounded-xl border border-dashed border-[var(--ocean-border-subtle)] space-y-2.5">
                    <p className="text-[12px] font-bold text-[var(--ocean-ink)]">افزودن فاز جدید</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <OceanInput value={phaseName} onChange={(e) => setPhaseName(e.target.value)} placeholder="عنوان فاز..." />
                      <OceanInput type="date" value={phaseStart} onChange={(e) => setPhaseStart(e.target.value)} />
                      <OceanInput type="date" value={phaseEnd} onChange={(e) => setPhaseEnd(e.target.value)} />
                    </div>
                    <div className="flex items-center justify-between">
                      <Checkbox size="sm" checked={phaseGate} onChange={setPhaseGate} label="الزام تأیید دروازه فاز (Phase Gate)" />
                      <OceanButton
                        size="xs"
                        variant="primary"
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => {
                          if (pm.addPhase({ projectId: project.id, name: phaseName, plannedStartDate: phaseStart, plannedEndDate: phaseEnd, gateRequired: phaseGate }).ok) {
                            setPhaseName('');
                          }
                        }}
                      >
                        ثبت فاز
                      </OceanButton>
                    </div>
                  </div>
                )}

                {canEdit && pPhases.length > 0 && (
                  <div className="p-3 rounded-xl border border-dashed border-[var(--ocean-border-subtle)] space-y-2.5">
                    <p className="text-[12px] font-bold text-[var(--ocean-ink)]">افزودن بسته کاری (Work Package)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <OceanSelect value={wpPhaseId || pPhases[0].id} onChange={(e) => setWpPhaseId(e.target.value)}>
                        {pPhases.map((ph) => (
                          <option key={ph.id} value={ph.id}>{ph.code}</option>
                        ))}
                      </OceanSelect>
                      <OceanInput value={wpCode} onChange={(e) => setWpCode(e.target.value)} placeholder="کد WBS" />
                      <OceanInput value={wpTitle} onChange={(e) => setWpTitle(e.target.value)} placeholder="عنوان بسته کاری..." />
                      <OceanInput type="number" value={wpHours} onChange={(e) => setWpHours(e.target.value)} placeholder="ساعت" />
                    </div>
                    <div className="flex justify-end">
                      <OceanButton
                        size="xs"
                        variant="secondary"
                        onClick={() => {
                          if (pm.addWorkPackage({ projectId: project.id, phaseId: wpPhaseId || pPhases[0].id, wbsCode: wpCode, title: wpTitle, plannedHours: Number(wpHours) || 12, plannedCostToman: 0 }).ok) {
                            setWpTitle('');
                          }
                        }}
                      >
                        افزودن بسته کاری
                      </OceanButton>
                    </div>
                  </div>
                )}
              </div>
            </OceanPanel>

            {/* Milestones & Deliverables */}
            <div className="space-y-4">
              <OceanPanel title="مایلستون‌ها (Milestones)" subtitle="نقاط عطف کلیدی پروژه">
                <div className="space-y-2">
                  {pMilestones.map((ms) => (
                    <div key={ms.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-bold text-[var(--ocean-ink)]">{ms.title}</p>
                        <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                          موعد: <span className="font-mono" dir="ltr">{ms.targetDate}</span>
                          {ms.isMandatory ? ' · الزامی برای اختتام' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <OceanStatusBadge
                          tone={ms.status === 'achieved' ? 'success' : ms.status === 'at_risk' || ms.status === 'missed' ? 'danger' : 'info'}
                          label={MILESTONE_STATUS_LABELS[ms.status]}
                        />
                        {canEdit && ms.status !== 'achieved' && (
                          <OceanButton size="xs" variant="primary" onClick={() => pm.updateMilestoneStatus(ms.id, 'achieved')}>
                            ثبت تحقق
                          </OceanButton>
                        )}
                      </div>
                    </div>
                  ))}
                  {canEdit && (
                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      <OceanInput value={msTitle} onChange={(e) => setMsTitle(e.target.value)} placeholder="عنوان مایلستون جدید..." className="flex-1 !min-w-[180px]" />
                      <OceanInput type="date" value={msDate} onChange={(e) => setMsDate(e.target.value)} className="!w-36" />
                      <Checkbox size="sm" checked={msMandatory} onChange={setMsMandatory} label="الزامی" />
                      <OceanButton
                        size="xs"
                        variant="secondary"
                        onClick={() => {
                          if (pm.addMilestone({ projectId: project.id, phaseId: pPhases[0]?.id ?? null, title: msTitle, targetDate: msDate, isMandatory: msMandatory }).ok) {
                            setMsTitle('');
                          }
                        }}
                      >
                        افزودن
                      </OceanButton>
                    </div>
                  )}
                </div>
              </OceanPanel>

              <OceanPanel title="تحویل‌شدنی‌ها و تأیید نهایی (Deliverables)" subtitle="تأیید رسمی تحویل‌شدنی‌های الزامی شرط اختتام پروژه است.">
                <div className="space-y-2">
                  {pDeliverables.map((d) => (
                    <div key={d.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-[var(--ocean-ink)]">
                          <span className="font-mono text-[11px] text-[var(--ocean-ink-muted)] ml-1.5">{d.code}</span>
                          {d.title}
                        </span>
                        <OceanStatusBadge
                          tone={d.status === 'approved' || d.status === 'delivered' ? 'success' : d.status === 'rejected' ? 'danger' : 'warning'}
                          label={DELIVERABLE_STATUS_LABELS[d.status]}
                        />
                      </div>
                      <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">معیار پذیرش: {d.acceptanceCriteria}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-[var(--ocean-ink-muted)]">
                          موعد: <span className="font-mono" dir="ltr">{d.dueDate}</span>
                          {d.approvedByName ? ` · تأیید توسط ${d.approvedByName} (${d.approvedAt})` : ''}
                        </span>
                        {canApproveDeliverable && d.status !== 'approved' && d.status !== 'delivered' && (
                          <OceanButton
                            size="xs"
                            variant="primary"
                            icon={<FileCheck2 className="w-3.5 h-3.5" />}
                            onClick={() => pm.updateDeliverableStatus(d.id, 'approved' as PmDeliverableStatus)}
                          >
                            تأیید رسمی تحویل‌شدنی
                          </OceanButton>
                        )}
                      </div>
                    </div>
                  ))}
                  {canEdit && (
                    <div className="pt-2 space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <OceanInput value={dlvTitle} onChange={(e) => setDlvTitle(e.target.value)} placeholder="عنوان تحویل‌شدنی جدید..." />
                        <OceanInput type="date" value={dlvDue} onChange={(e) => setDlvDue(e.target.value)} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <OceanInput value={dlvCriteria} onChange={(e) => setDlvCriteria(e.target.value)} placeholder="معیار پذیرش کارفرما..." className="flex-1" />
                        <Checkbox size="sm" checked={dlvMandatory} onChange={setDlvMandatory} label="الزامی برای اختتام" />
                        <OceanButton
                          size="xs"
                          variant="secondary"
                          onClick={() => {
                            if (pm.addDeliverable({ projectId: project.id, phaseId: pPhases[0]?.id ?? null, milestoneId: pMilestones[0]?.id ?? null, title: dlvTitle, dueDate: dlvDue, acceptanceCriteria: dlvCriteria, isMandatoryForClosure: dlvMandatory }).ok) {
                              setDlvTitle('');
                              setDlvCriteria('');
                            }
                          }}
                        >
                          ثبت تحویل‌شدنی
                        </OceanButton>
                      </div>
                    </div>
                  )}
                </div>
              </OceanPanel>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: TASKS, SUBTASKS, KANBAN ==================== */}
      {activeTab === 'tasks' && (
        <TasksWorkspaceView
          tasks={pm.tasks}
          projects={pm.projects}
          phases={pm.phases}
          employees={pm.wsEmployees}
          savedViews={pm.savedViews}
          referenceTodayIso={pm.referenceTodayIso}
          fixedProjectId={project.id}
          canEdit={canManageTasks}
          onCreateTask={pm.createTask}
          onUpdateStatus={pm.updateTaskStatus}
          onBulkUpdate={pm.bulkUpdateTasks}
          onToggleChecklist={pm.toggleTaskChecklistItem}
          onAddChecklist={pm.addTaskChecklistItem}
          onStartTimer={pm.startTimer}
          onSaveView={pm.saveTaskView}
          onDeleteView={pm.deleteSavedView}
        />
      )}

      {/* ==================== TAB 4: GANTT & CPM ==================== */}
      {activeTab === 'schedule' && (
        <ProjectGanttAndCpmView
          project={project}
          tasks={pTasks}
          milestones={pMilestones}
          dependencies={pDeps}
          baselines={pBaselines}
          schedule={schedule}
          canEdit={canManageTasks}
          onAddDependency={pm.addTaskDependency}
          onRemoveDependency={pm.removeTaskDependency}
        />
      )}

      {/* ==================== TAB 5: RESOURCES & WORKLOAD ==================== */}
      {activeTab === 'resources' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <OceanPanel className="xl:col-span-2" title="اعضای تیم پروژه، نقش‌ها و بار کاری (Capacity vs Planned)">
            <div className="space-y-3">
              {pMembers.map((m) => {
                const wl = projectWorkload.find((w) => w.resourceKey === (m.employeeId || m.displayName));
                return (
                  <div key={m.id} className="p-3.5 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[13.5px] font-bold text-[var(--ocean-ink)]">{m.displayName}</p>
                        <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                          {m.jobTitle} · {PROJECT_ROLE_LABELS[m.projectRole]} · ظرفیت هفتگی: {toPersianDigits(m.capacityHoursPerWeek)} ساعت
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <OceanStatusBadge
                          tone={wl?.isOverallocated ? 'danger' : 'success'}
                          label={wl ? `اشغال بار: ${toPersianDigits(wl.utilizationPercent)}٪` : `${toPersianDigits(m.allocationPercent)}٪ تخصیص`}
                        />
                        {wl?.isOverallocated && <OceanStatusBadge tone="danger" label="تراکم بیش از ظرفیت!" />}
                      </div>
                    </div>
                    {wl && wl.conflictDescriptions.length > 0 && (
                      <div className="text-[11.5px] text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 p-2 rounded-lg">
                        {wl.conflictDescriptions.map((c, i) => (
                          <p key={i}>• {c}</p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </OceanPanel>

          <OceanPanel title="افزودن عضو از فهرست HRM" subtitle="تخصیص نقش و ظرفیت هفتگی">
            {canManageMembers ? (
              <div className="space-y-3">
                <OceanField label="کارمند (HRM)">
                  <OceanSelect value={memEmpId} onChange={(e) => setMemEmpId(e.target.value)}>
                    {pm.wsEmployees.map((e) => (
                      <option key={e.id} value={e.id}>{e.fullName} ({e.employeeCode})</option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="نقش در پروژه">
                  <OceanSelect value={memRole} onChange={(e) => setMemRole(e.target.value as ProjectMemberRole)}>
                    {(Object.keys(PROJECT_ROLE_LABELS) as ProjectMemberRole[]).map((r) => (
                      <option key={r} value={r}>{PROJECT_ROLE_LABELS[r]}</option>
                    ))}
                  </OceanSelect>
                </OceanField>
                <OceanField label="عنوان سمت اجرایی">
                  <OceanInput value={memJobTitle} onChange={(e) => setMemJobTitle(e.target.value)} />
                </OceanField>
                <div className="grid grid-cols-2 gap-2">
                  <OceanField label="تخصیص (٪)">
                    <OceanInput type="number" value={memAlloc} onChange={(e) => setMemAlloc(e.target.value)} />
                  </OceanField>
                  <OceanField label="ظرفیت هفتگی (ساعت)">
                    <OceanInput type="number" value={memCap} onChange={(e) => setMemCap(e.target.value)} />
                  </OceanField>
                </div>
                <OceanButton
                  variant="primary"
                  className="w-full"
                  icon={<Users className="w-4 h-4" />}
                  onClick={() =>
                    pm.addProjectMember({
                      projectId: project.id,
                      employeeId: memEmpId || null,
                      displayName: '',
                      jobTitle: memJobTitle,
                      projectRole: memRole,
                      allocationPercent: Number(memAlloc) || 50,
                      capacityHoursPerWeek: Number(memCap) || 40,
                      hourlyCostRateToman: 400_000,
                    })
                  }
                >
                  افزودن به تیم پروژه
                </OceanButton>
              </div>
            ) : (
              <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">نقش فعلی مجوز تغییر ترکیب تیم پروژه را ندارد.</p>
            )}
          </OceanPanel>
        </div>
      )}

      {/* ==================== TAB 6: TIME TRACKING & DEDUPLICATED HRM SYNC ==================== */}
      {activeTab === 'time' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <OceanPanel title="ثبت کارکرد جدید (همگام بدون تکرار با تایم‌شیت HRM)">
            <div className="space-y-3">
              <OceanField label="وظیفه مرتبط">
                <OceanSelect value={timeTaskId} onChange={(e) => setTimeTaskId(e.target.value)}>
                  <option value="">کل پروژه (عمومی)</option>
                  {pTasks.map((t) => (
                    <option key={t.id} value={t.id}>{t.code} — {t.title}</option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="کارمند ثبت‌کننده (HRM)">
                <OceanSelect value={timeEmpId} onChange={(e) => setTimeEmpId(e.target.value)}>
                  {pm.wsEmployees.map((e) => (
                    <option key={e.id} value={e.id}>{e.fullName}</option>
                  ))}
                </OceanSelect>
              </OceanField>
              <div className="grid grid-cols-2 gap-2">
                <OceanField label="تاریخ">
                  <OceanInput type="date" value={timeDate} onChange={(e) => setTimeDate(e.target.value)} />
                </OceanField>
                <OceanField label="مدت (دقیقه)">
                  <OceanInput type="number" min="15" value={timeMinutes} onChange={(e) => setTimeMinutes(e.target.value)} />
                </OceanField>
              </div>
              <OceanField label="شرح کار انجام‌شده">
                <OceanInput value={timeDesc} onChange={(e) => setTimeDesc(e.target.value)} placeholder="توضیح فعالیت انجام‌شده..." />
              </OceanField>
              <div className="space-y-2">
                <Checkbox size="sm" checked={timeBillable} onChange={setTimeBillable} label="قابل صورت‌حساب به کارفرما (Billable)" />
                <Checkbox size="sm" checked={timeSyncHrm} onChange={setTimeSyncHrm} label="همگام‌سازی خودکار و بدون تکرار در تایم‌شیت HRM" />
              </div>
              <OceanButton
                variant="primary"
                className="w-full"
                icon={<Clock className="w-4 h-4" />}
                onClick={() => {
                  if (pm.logTimeEntry({
                    projectId: project.id,
                    taskId: timeTaskId || null,
                    employeeId: timeEmpId || null,
                    date: timeDate,
                    durationMinutes: Number(timeMinutes) || 60,
                    billable: timeBillable,
                    description: timeDesc,
                    syncToHrm: timeSyncHrm,
                  }).ok) {
                    setTimeDesc('');
                  }
                }}
              >
                ثبت کارکرد و به‌روزرسانی ساعات واقعی
              </OceanButton>
            </div>
          </OceanPanel>

          <OceanPanel
            className="xl:col-span-2"
            title="دفترچه زمان کارکرد پروژه (یکپارچه با HRM)"
            subtitle={`جمع کل بدون دوباره‌شماری: ${toPersianDigits(timeSummary.totalHours)} ساعت (قابل صورت‌حساب: ${toPersianDigits(timeSummary.billableHours)} ساعت)`}
          >
            <div className="space-y-2">
              {pTimeEntries.map((te) => (
                <div key={te.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <div>
                    <p className="font-semibold text-[var(--ocean-ink)]">{te.description}</p>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">
                      {te.memberName} · <span className="font-mono" dir="ltr">{te.date}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <OceanStatusBadge tone="info" label={`${toPersianDigits(te.durationMinutes)} دقیقه`} />
                    {te.linkedHrmTimesheetEntryId && (
                      <OceanStatusBadge tone="success" label="متصل به HRM (بدون تکرار)" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </OceanPanel>
        </div>
      )}

      {/* ==================== TAB 7: 4-TIER FINANCIAL CONTROL & PROCUREMENT ==================== */}
      {activeTab === 'finance' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <OceanPanel className="border-r-4 border-r-[#2563EB]">
              <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">۱. بودجه مصوب (Approved Budget)</p>
              <p className="text-[17px] font-bold text-[var(--ocean-ink)] mt-1">{formatToman(financials.approvedBudgetToman)}</p>
              <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">سقف مصوب ماژول مالی / منشور</p>
            </OceanPanel>
            <OceanPanel className="border-r-4 border-r-amber-500">
              <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">۲. تعهدات باز تدارکات (Commitments)</p>
              <p className="text-[17px] font-bold text-amber-600 dark:text-amber-400 mt-1">{formatToman(financials.procurementCommitmentsToman)}</p>
              <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
                {toPersianDigits(financials.linkedCommitmentsCount)} سفارش خرید باز (هنوز هزینه قطعی نشده)
              </p>
            </OceanPanel>
            <OceanPanel className="border-r-4 border-r-rose-500">
              <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">۳. هزینه واقعی شناسایی‌شده (Actual)</p>
              <p className="text-[17px] font-bold text-rose-600 dark:text-rose-400 mt-1">{formatToman(financials.actualExpensesToman)}</p>
              <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
                {toPersianDigits(financials.linkedExpensesCount)} هزینه ثبت‌شده + {toPersianDigits(financials.linkedPurchaseInvoicesCount)} فاکتور خرید
              </p>
            </OceanPanel>
            <OceanPanel className="border-r-4 border-r-emerald-500">
              <p className="text-[11.5px] text-[var(--ocean-ink-muted)]">۴. پرداخت نقدی قطعی (Cash Paid)</p>
              <p className="text-[17px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">{formatToman(financials.cashPaymentsToman)}</p>
              <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
                مانده بودجه پس از تعهدات: {formatToman(financials.remainingBudgetAfterCommitmentsToman)}
              </p>
            </OceanPanel>
          </div>

          <OceanPanel
            title="اتصال معتبر به سوابق مالی، بودجه، تدارکات و CRM"
            subtitle="تمامی ارقام بالا مستقیماً از رکوردهای معتبر ماژول مالی و تدارکات خوانده می‌شوند و هرگز بودجه، تعهد، هزینه و پرداخت نقدی با هم ادغام نمی‌شوند."
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <OceanField label="مرجع پروژه مالی (Finance Project)">
                <OceanSelect value={linkFinProjId} onChange={(e) => setLinkFinProjId(e.target.value)} disabled={!canManageFinance}>
                  <option value="">متصل نشده</option>
                  {pm.wsFinanceProjects.map((fp) => (
                    <option key={fp.id} value={fp.id}>{fp.code} — {fp.name}</option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="بودجه مصوب مرتبط (Finance Budget)">
                <OceanSelect value={linkFinBudgetId} onChange={(e) => setLinkFinBudgetId(e.target.value)} disabled={!canManageFinance}>
                  <option value="">انتخاب بودجه...</option>
                  {pm.wsFinanceBudgets.map((b) => (
                    <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
                  ))}
                </OceanSelect>
              </OceanField>
              <OceanField label="مشتری / شرکت مرتبط در CRM">
                <OceanSelect value={linkCrmCompanyId} onChange={(e) => setLinkCrmCompanyId(e.target.value)} disabled={!canManageFinance}>
                  <option value="">بدون ارتباط CRM</option>
                  {pm.wsCrmCompanies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </OceanSelect>
              </OceanField>
            </div>
            {canManageFinance && (
              <div className="flex justify-end mt-3">
                <OceanButton
                  size="sm"
                  variant="primary"
                  icon={<Link2 className="w-3.5 h-3.5" />}
                  onClick={() =>
                    pm.updateProjectCrossModuleLinks(project.id, {
                      financeProjectId: linkFinProjId || null,
                      financeBudgetId: linkFinBudgetId || null,
                      crmCompanyId: linkCrmCompanyId || null,
                    })
                  }
                >
                  ذخیره پیوندهای مالی و CRM
                </OceanButton>
              </div>
            )}
          </OceanPanel>
        </div>
      )}

      {/* ==================== TAB 8: RISKS, ISSUES, DECISIONS & CHANGE REQUESTS ==================== */}
      {activeTab === 'risks' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Risk Register */}
          <OceanPanel title="ثبت و پایش ریسک‌ها (Risk Register)" subtitle="امتیاز ریسک = احتمال (۱ تا ۵) × اثر (۱ تا ۵)">
            <div className="space-y-2.5">
              {pRisks.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[13px] text-[var(--ocean-ink)]">{r.code} · {r.title}</span>
                    <OceanStatusBadge
                      tone={r.score >= 15 ? 'danger' : r.score >= 9 ? 'warning' : 'info'}
                      label={`امتیاز ${toPersianDigits(r.score)} (${toPersianDigits(r.likelihood)}×${toPersianDigits(r.impact)})`}
                    />
                  </div>
                  <p className="text-[11.5px] text-[var(--ocean-ink-secondary)]">برنامه کاهش اثر: {r.mitigationPlan}</p>
                  <div className="flex items-center justify-between text-[11px] text-[var(--ocean-ink-muted)]">
                    <span>{RISK_CATEGORY_LABELS[r.category]} · مسئول: {r.ownerName}</span>
                    <OceanStatusBadge tone="neutral" label={RISK_STATUS_LABELS[r.status]} />
                  </div>
                </div>
              ))}
              {canEdit && (
                <div className="p-3 rounded-xl border border-dashed border-[var(--ocean-border-subtle)] space-y-2">
                  <OceanInput value={riskTitle} onChange={(e) => setRiskTitle(e.target.value)} placeholder="عنوان ریسک جدید..." />
                  <div className="grid grid-cols-3 gap-2">
                    <OceanSelect value={riskCat} onChange={(e) => setRiskCat(e.target.value as PmRisk['category'])}>
                      {(Object.keys(RISK_CATEGORY_LABELS) as PmRisk['category'][]).map((k) => (
                        <option key={k} value={k}>{RISK_CATEGORY_LABELS[k]}</option>
                      ))}
                    </OceanSelect>
                    <OceanSelect value={String(riskLike)} onChange={(e) => setRiskLike(Number(e.target.value) as PmRiskLikelihood)}>
                      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>احتمال: {toPersianDigits(n)}</option>)}
                    </OceanSelect>
                    <OceanSelect value={String(riskImpact)} onChange={(e) => setRiskImpact(Number(e.target.value) as PmRiskImpact)}>
                      {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>اثر: {toPersianDigits(n)}</option>)}
                    </OceanSelect>
                  </div>
                  <OceanInput value={riskMitigation} onChange={(e) => setRiskMitigation(e.target.value)} placeholder="برنامه کاهش اثر (Mitigation)..." />
                  <OceanButton
                    size="xs"
                    variant="primary"
                    onClick={() => {
                      if (pm.addRisk({ projectId: project.id, title: riskTitle, category: riskCat, likelihood: riskLike, impact: riskImpact, mitigationPlan: riskMitigation }).ok) {
                        setRiskTitle('');
                        setRiskMitigation('');
                      }
                    }}
                  >
                    ثبت ریسک جدید
                  </OceanButton>
                </div>
              )}
            </div>
          </OceanPanel>

          {/* Change Requests (CR Lifecycle + Workflows Trigger) */}
          <OceanPanel title="درخواست‌های تغییر (Change Requests)" subtitle="تأیید درخواست تغییر به‌صورت ساختاریافته اثر زمان و پیش‌بینی هزینه را اعمال و سابقه را حفظ می‌کند.">
            <div className="space-y-2.5">
              {pCrs.map((cr) => (
                <div key={cr.id} className="p-3.5 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[13px] text-[var(--ocean-ink)]">{cr.code} · {cr.title}</span>
                    <OceanStatusBadge
                      tone={cr.status === 'implemented' || cr.status === 'approved' ? 'success' : cr.status === 'rejected' ? 'danger' : 'warning'}
                      label={CHANGE_REQUEST_STATUS_LABELS[cr.status]}
                    />
                  </div>
                  <p className="text-[12px] text-[var(--ocean-ink-secondary)]">اثر محدوده: {cr.scopeImpact}</p>
                  <div className="flex flex-wrap gap-3 text-[11.5px] font-semibold">
                    <span className="text-amber-700 dark:text-amber-300">زمان: +{toPersianDigits(cr.scheduleImpactDays)} روز</span>
                    <span className="text-rose-700 dark:text-rose-300">هزینه: +{formatToman(cr.budgetImpactToman)}</span>
                    <span className="text-blue-700 dark:text-blue-300">تلاش: +{toPersianDigits(cr.effortImpactHours)} ساعت</span>
                  </div>
                  {canApproveCr && (cr.status === 'submitted' || cr.status === 'under_review') && (
                    <div className="flex items-center gap-2 pt-1">
                      <OceanButton
                        size="xs"
                        variant="primary"
                        icon={<GitPullRequest className="w-3.5 h-3.5" />}
                        onClick={() => pm.decideChangeRequest(cr.id, 'approved', 'تأیید و اعمال در برنامه پروژه', true)}
                      >
                        تأیید و اعمال اثر در پروژه
                      </OceanButton>
                      <OceanButton
                        size="xs"
                        variant="danger"
                        onClick={() => pm.decideChangeRequest(cr.id, 'rejected', 'رد به دلیل حفظ سقف بودجه', false)}
                      >
                        رد درخواست
                      </OceanButton>
                    </div>
                  )}
                </div>
              ))}

              <div className="p-3 rounded-xl border border-dashed border-[var(--ocean-border-subtle)] space-y-2">
                <p className="text-[12px] font-bold text-[var(--ocean-ink)]">ثبت درخواست تغییر جدید (CR)</p>
                <OceanInput value={crTitle} onChange={(e) => setCrTitle(e.target.value)} placeholder="عنوان درخواست تغییر..." />
                <OceanInput value={crScope} onChange={(e) => setCrScope(e.target.value)} placeholder="توضیح اثر بر محدوده پروژه..." />
                <div className="grid grid-cols-3 gap-2">
                  <OceanField label="اثر زمان (روز)">
                    <OceanInput type="number" value={crDays} onChange={(e) => setCrDays(e.target.value)} />
                  </OceanField>
                  <OceanField label="اثر بودجه (تومان)">
                    <OceanInput type="number" value={crBudget} onChange={(e) => setCrBudget(e.target.value)} />
                  </OceanField>
                  <OceanField label="اثر تلاش (ساعت)">
                    <OceanInput type="number" value={crHours} onChange={(e) => setCrHours(e.target.value)} />
                  </OceanField>
                </div>
                <OceanButton
                  size="xs"
                  variant="primary"
                  onClick={() => {
                    if (pm.submitChangeRequest({
                      projectId: project.id,
                      title: crTitle,
                      description: crScope,
                      justification: 'نیاز عملیاتی ثبت‌شده توسط تیم پروژه',
                      scopeImpact: crScope,
                      scheduleImpactDays: Number(crDays) || 0,
                      budgetImpactToman: Number(crBudget) || 0,
                      effortImpactHours: Number(crHours) || 0,
                    }).ok) {
                      setCrTitle('');
                      setCrScope('');
                    }
                  }}
                >
                  ارسال رسمی درخواست تغییر
                </OceanButton>
              </div>
            </div>
          </OceanPanel>

          {/* Issues & Blockers */}
          <OceanPanel title="مسائل و موانع اجرایی (Issues & Blockers)">
            <div className="space-y-2">
              {pIssues.map((iss) => (
                <div key={iss.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[12.5px] text-[var(--ocean-ink)]">{iss.code} · {iss.title}</span>
                      {iss.isBlocker && <OceanStatusBadge tone="danger" label="مانع اختتام" />}
                    </div>
                    <p className="text-[11.5px] text-[var(--ocean-ink-muted)] mt-0.5">{iss.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <OceanStatusBadge tone={iss.status === 'resolved' || iss.status === 'closed' ? 'success' : 'warning'} label={ISSUE_STATUS_LABELS[iss.status]} />
                    {canEdit && iss.status !== 'resolved' && iss.status !== 'closed' && (
                      <OceanButton size="xs" variant="secondary" onClick={() => pm.updateIssueStatus(iss.id, 'resolved', 'رفع کامل مانع اجرایی')}>
                        رفع و بستن
                      </OceanButton>
                    )}
                  </div>
                </div>
              ))}
              {canEdit && (
                <div className="p-3 rounded-xl border border-dashed border-[var(--ocean-border-subtle)] space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <OceanInput value={issueTitle} onChange={(e) => setIssueTitle(e.target.value)} placeholder="عنوان مسئله یا مانع..." />
                    <OceanSelect value={issueSev} onChange={(e) => setIssueSev(e.target.value as PmIssueSeverity)}>
                      <option value="low">شدت: کم</option>
                      <option value="medium">شدت: متوسط</option>
                      <option value="high">شدت: بالا</option>
                      <option value="critical">شدت: بحرانی</option>
                    </OceanSelect>
                  </div>
                  <OceanInput value={issueDesc} onChange={(e) => setIssueDesc(e.target.value)} placeholder="شرح دقیق مانع..." />
                  <div className="flex items-center justify-between">
                    <Checkbox size="sm" checked={issueBlocker} onChange={setIssueBlocker} label="ثبت به‌عنوان مانع اجرایی (Blocker)" />
                    <OceanButton
                      size="xs"
                      variant="danger"
                      onClick={() => {
                        if (pm.addIssue({ projectId: project.id, title: issueTitle, description: issueDesc, severity: issueSev, isBlocker: issueBlocker }).ok) {
                          setIssueTitle('');
                          setIssueDesc('');
                        }
                      }}
                    >
                      ثبت مسئله
                    </OceanButton>
                  </div>
                </div>
              )}
            </div>
          </OceanPanel>

          {/* Decisions Log */}
          <OceanPanel title="ثبت تصمیمات پروژه (Decisions Log)">
            <div className="space-y-2">
              {pDecisions.map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)]">
                  <p className="font-bold text-[12.5px] text-[var(--ocean-ink)]">{d.code} · {d.title}</p>
                  <p className="text-[11.5px] text-[var(--ocean-ink-secondary)] mt-0.5">{d.rationale}</p>
                  <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">مصوب توسط {d.decidedByName} در {d.decidedAt}</p>
                </div>
              ))}
              {canEdit && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <OceanInput value={decTitle} onChange={(e) => setDecTitle(e.target.value)} placeholder="عنوان تصمیم جدید..." className="flex-1" />
                  <OceanInput value={decRationale} onChange={(e) => setDecRationale(e.target.value)} placeholder="دلیل و اثر تصمیم..." className="flex-1" />
                  <OceanButton
                    size="xs"
                    variant="secondary"
                    onClick={() => {
                      if (pm.addDecision({ projectId: project.id, title: decTitle, rationale: decRationale, impactSummary: decRationale }).ok) {
                        setDecTitle('');
                        setDecRationale('');
                      }
                    }}
                  >
                    ثبت تصمیم
                  </OceanButton>
                </div>
              )}
            </div>
          </OceanPanel>
        </div>
      )}

      {/* ==================== TAB 9: IMMUTABLE BASELINES & COLLABORATION ==================== */}
      {activeTab === 'baseline' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {/* Capture Immutable Baseline */}
            <OceanPanel title="ثبت خط مبنای جدید (Immutable Baseline)" subtitle="اسنپ‌شات غیرقابل تغییر از تاریخ‌ها، بودجه و نفر-ساعت فعلی">
              {canCaptureBaseline ? (
                <div className="space-y-3">
                  <OceanField label="نام نسخه خط مبنا">
                    <OceanInput value={bslName} onChange={(e) => setBslName(e.target.value)} placeholder="مثلاً: Baseline v2.0 (پس از CR-011)" />
                  </OceanField>
                  <OceanField label="توضیحات">
                    <OceanTextarea rows={2} value={bslNotes} onChange={(e) => setBslNotes(e.target.value)} placeholder="دلیل ثبت اسنپ‌شات خط مبنا..." />
                  </OceanField>
                  <OceanButton
                    variant="primary"
                    className="w-full"
                    icon={<Camera className="w-4 h-4" />}
                    onClick={() => {
                      if (pm.captureProjectBaseline(project.id, bslName, bslNotes).ok) {
                        setBslName('');
                        setBslNotes('');
                      }
                    }}
                  >
                    ثبت خط مبنای تغییرناپذیر
                  </OceanButton>
                </div>
              ) : (
                <p className="text-[12.5px] text-[var(--ocean-ink-muted)]">نقش فعلی مجوز ثبت خط مبنا را ندارد.</p>
              )}
            </OceanPanel>

            {/* Baseline vs Current Comparison */}
            <OceanPanel
              className="xl:col-span-2"
              title="مقایسه خط مبنای مصوب با وضعیت فعلی پروژه"
              actions={
                pBaselines.length > 0 ? (
                  <div className="w-56">
                    <OceanSelect value={activeComparisonId} onChange={(e) => setCompareBaselineId(e.target.value)}>
                      {pBaselines.map((b) => (
                        <option key={b.id} value={b.id}>{b.name} ({b.capturedAt})</option>
                      ))}
                    </OceanSelect>
                  </div>
                ) : undefined
              }
            >
              {!baselineComparison ? (
                <OceanEmptyState
                  title="هنوز خط مبنایی ثبت نشده است"
                  description="برای مقایسه انحراف زمان، هزینه و تلاش، اولین خط مبنای پروژه را ثبت کنید."
                />
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-3 text-[12.5px]">
                    <div className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)]">
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">انحراف تاریخ پایان</p>
                      <p className={`font-bold text-[15px] mt-0.5 ${baselineComparison.endDateVarianceDays > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {baselineComparison.endDateVarianceDays > 0
                          ? `+${toPersianDigits(baselineComparison.endDateVarianceDays)} روز تأخیر`
                          : `${toPersianDigits(baselineComparison.endDateVarianceDays)} روز`}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)]">
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">انحراف پیش‌بینی بودجه</p>
                      <p className={`font-bold text-[14px] mt-0.5 ${baselineComparison.budgetVarianceToman > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {formatToman(baselineComparison.budgetVarianceToman)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)]">
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">وظایف لغزش‌یافته / افزوده‌شده</p>
                      <p className="font-bold text-[15px] mt-0.5 text-[var(--ocean-ink)]">
                        {toPersianDigits(baselineComparison.slippedTasksCount)} لغزش · {toPersianDigits(baselineComparison.addedTasksCount)} جدید
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="border-b border-[var(--ocean-border-subtle)] text-right text-[var(--ocean-ink-muted)]">
                          <th className="py-1.5 px-2">وظیفه</th>
                          <th className="py-1.5 px-2">سررسید مبنا</th>
                          <th className="py-1.5 px-2">سررسید فعلی</th>
                          <th className="py-1.5 px-2">انحراف</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--ocean-border-subtle)]">
                        {baselineComparison.taskDeltas.map((td) => (
                          <tr key={td.taskId}>
                            <td className="py-1.5 px-2 font-medium">{td.code} — {td.title}</td>
                            <td className="py-1.5 px-2 font-mono" dir="ltr">{td.baselineDueDate}</td>
                            <td className="py-1.5 px-2 font-mono" dir="ltr">{td.currentDueDate}</td>
                            <td className={`py-1.5 px-2 font-bold ${td.slipDays > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                              {td.slipDays > 0 ? `+${toPersianDigits(td.slipDays)} روز` : 'مطابق مبنا'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </OceanPanel>
          </div>

          {/* Collaboration: Comments & @Mentions, Meetings, DAM Attachments, Audit History */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <OceanPanel title="گفتگو و اشاره‌های محلی (@Mention)" subtitle="استفاده از @نام باعث ثبت رکورد محلی اشاره می‌شود.">
              <div className="space-y-2.5">
                <div className="flex gap-2">
                  <OceanInput value={commentBody} onChange={(e) => setCommentBody(e.target.value)} placeholder="مثلاً: @نیما لطفاً وضعیت فایل چاپ را بررسی کنید..." />
                  <OceanButton
                    size="sm"
                    variant="primary"
                    icon={<MessageSquare className="w-3.5 h-3.5" />}
                    onClick={() => {
                      if (pm.addComment({ projectId: project.id, taskId: null, body: commentBody }).ok) {
                        setCommentBody('');
                      }
                    }}
                  >
                    ارسال
                  </OceanButton>
                </div>
                {pComments.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] text-[12px]">
                    <div className="flex items-center justify-between text-[11px] text-[var(--ocean-ink-muted)] mb-1">
                      <span className="font-bold text-[var(--ocean-ink)]">{c.authorName}</span>
                      <span className="font-mono" dir="ltr">{c.createdAt}</span>
                    </div>
                    <p className="text-[var(--ocean-ink-secondary)] leading-relaxed">{c.body}</p>
                  </div>
                ))}
              </div>
            </OceanPanel>

            <OceanPanel title="جلسات و پیوست‌های DAM">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  {pAttachments.map((a) => (
                    <div key={a.id} className="flex items-center justify-between p-2 rounded-lg bg-[var(--ocean-surface-2)] text-[12px]">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Paperclip className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span className="truncate font-mono">{a.fileName}</span>
                      </span>
                      <OceanStatusBadge tone="neutral" label={a.damRefCode} />
                    </div>
                  ))}
                  <div className="flex gap-1.5 pt-1">
                    <OceanInput value={attFileName} onChange={(e) => setAttFileName(e.target.value)} placeholder="نام فایل (مثلاً report.pdf)" className="!h-8 !text-[12px]" />
                    <OceanInput value={attDamCode} onChange={(e) => setAttDamCode(e.target.value)} placeholder="کد DAM" className="!h-8 !w-28 !text-[12px]" />
                    <OceanButton
                      size="xs"
                      variant="secondary"
                      onClick={() => {
                        if (pm.addAttachmentMeta({ projectId: project.id, taskId: null, fileName: attFileName, sizeLabel: '1.2 MB', damRefCode: attDamCode }).ok) {
                          setAttFileName('');
                          setAttDamCode('');
                        }
                      }}
                    >
                      اتصال
                    </OceanButton>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--ocean-border-subtle)] space-y-1.5">
                  {pMeetings.map((mt) => (
                    <div key={mt.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-2)] text-[12px]">
                      <p className="font-bold text-[var(--ocean-ink)]">{mt.title}</p>
                      <p className="text-[11px] text-[var(--ocean-ink-muted)]">{mt.meetingDate} · {mt.decisionsSummary}</p>
                    </div>
                  ))}
                  <div className="flex gap-1.5">
                    <OceanInput value={meetingTitle} onChange={(e) => setMeetingTitle(e.target.value)} placeholder="ثبت جلسه پروژه..." className="!h-8 !text-[12px]" />
                    <OceanInput value={meetingNotes} onChange={(e) => setMeetingNotes(e.target.value)} placeholder="خلاصه مصوبات" className="!h-8 !text-[12px]" />
                    <OceanButton
                      size="xs"
                      variant="secondary"
                      onClick={() => {
                        if (pm.addMeetingRef({ projectId: project.id, title: meetingTitle, meetingDate: pm.referenceTodayIso, attendeesText: project.ownerName, decisionsSummary: meetingNotes, notes: meetingNotes }).ok) {
                          setMeetingTitle('');
                          setMeetingNotes('');
                        }
                      }}
                    >
                      ثبت
                    </OceanButton>
                  </div>
                </div>
              </div>
            </OceanPanel>

            <OceanPanel title="تاریخچه عملیاتی و ممیزی پروژه">
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {pLogs.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-xl bg-[var(--ocean-surface-2)] border border-[var(--ocean-border-subtle)] text-[12px]">
                    <p className="text-[var(--ocean-ink)] leading-snug">{log.summary}</p>
                    <p className="text-[11px] text-[var(--ocean-ink-muted)] mt-1">
                      {log.actorName} · <span className="font-mono" dir="ltr">{log.createdAt}</span>
                    </p>
                  </div>
                ))}
              </div>
            </OceanPanel>
          </div>
        </div>
      )}
    </PageSurface>
  );
};
