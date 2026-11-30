import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  Kanban,
  LayoutList,
  ListChecks,
  MessageSquare,
  Play,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { AnimatedTabPanel, AnimatedTabs } from '../../components/ui/AnimatedTabs';
import { Button } from '../../components/ui/Button';
import { Checkbox } from '../../components/ui/Checkbox';
import { CustomSelect } from '../../components/ui/CustomSelect';
import { JalaliDatePicker } from '../../components/ui/JalaliDatePicker';
import { Modal } from '../../components/ui/Modal';
import { EmptyState, StatusText } from '../../components/ui/StateViews';
import { ToggleSwitch } from '../../components/ui/ToggleSwitch';
import {
  detectOperationalAnomalies,
  type OperationalAnomaly,
} from '../../domain/businessIntelligence';
import { toPersianDigits } from '../../domain/formatters';
import { addJalaliDays, CURRENT_JALALI_TODAY } from '../../domain/jalali';
import {
  computeTaskWorkloadByAssignee,
  getTaskSubtaskProgress,
  isTaskOverdue,
} from '../../domain/salesWorkflowEngine';
import type {
  AutomationTriggerType,
  OperationalTask,
  OperationalTaskPriority,
  OperationalTaskStatus,
} from '../../domain/types';
import { useAdminStore } from '../../services/store';

type OpsTab = 'anomalies' | 'tasks' | 'automation';
type TaskViewMode = 'kanban' | 'list';

const ANOMALY_CATEGORY_LABELS: Record<OperationalAnomaly['category'], string> = {
  pricing: 'مغایرت قیمت‌گذاری',
  payment: 'عملیات مالی غیرعادی',
  inventory: 'اختلاف موجودی انبار',
  receivable: 'مطالبه سررسیدگذشته',
};

const TRIGGER_LABELS: Record<AutomationTriggerType, string> = {
  low_stock_below_threshold: 'کاهش موجودی زیر آستانه هشدار',
  invoice_overdue: 'عبور فاکتور فروش از تاریخ سررسید',
  stock_transfer_completed: 'ثبت انتقال کالا میان انبارها',
  anomaly_detected: 'شناسایی مغایرت مالی یا قیمتی',
};

const TASK_CATEGORY_LABELS: Record<NonNullable<OperationalTask['category']>, string> = {
  sales: 'فروش و همکاران B2B',
  inventory: 'انبار و کنترل کیفیت',
  finance: 'مالی و وصول مطالبات',
  content: 'محتوا و کاتالوگ',
  general: 'عملیاتی عمومی',
};

const TASK_QUICK_TEMPLATES: Array<{
  label: string;
  title: string;
  description: string;
  priority: OperationalTaskPriority;
  category: NonNullable<OperationalTask['category']>;
  subtasks: string[];
}> = [
  {
    label: 'پیگیری تسویه همکار',
    title: 'پیگیری تسویه مانده فاکتور سررسیدگذشته همکار عمده',
    description: 'تماس با حسابداری فروشگاه همکار، ارسال صورت‌حساب به‌روز و ثبت تاریخ واریز.',
    priority: 'high',
    category: 'finance',
    subtasks: ['ارسال صورت‌حساب در واتساپ', 'تماس پیگیری با مسئول مالی', 'ثبت رسید واریز در فاکتور'],
  },
  {
    label: 'انبارگردانی سریع',
    title: 'کنترل موجودی فیزیکی اقلام پرفروش در انبار مرکزی',
    description: 'تطبیق موجودی قفسه با سامانه برای رنگین‌کمان و مکعب‌های چوب راش.',
    priority: 'medium',
    category: 'inventory',
    subtasks: ['شمارش فیزیکی قفسه A و B', 'ثبت مغایرت احتمالی در انبار'],
  },
  {
    label: 'ارسال بسته نمونه B2B',
    title: 'آماده‌سازی و ارسال پک نمونه چوب راش برای فروشگاه جدید',
    description: 'بسته‌بندی ۳ محصول منتخب، درج کاتالوگ قیمت عمده و ارسال با تیپاکس.',
    priority: 'medium',
    category: 'sales',
    subtasks: ['کنترل سلامت ظاهری نمونه‌ها', 'قرار دادن کاتالوگ چاپ‌شده', 'ثبت کد رهگیری در قیف B2B'],
  },
  {
    label: 'بررسی مرجوعی قرنطینه',
    title: 'ارزیابی کیفی اقلام مرجوعی واردشده به بخش قرنطینه',
    description: 'تعیین تکلیف کالاهای آسیب‌دیده برای تعمیر در کارگاه، فروش درجه‌دو یا اسقاط.',
    priority: 'high',
    category: 'inventory',
    subtasks: ['عکاسی و بررسی نوع آسیب', 'ثبت تصمیم نهایی در صفحه کنترل کیفیت'],
  },
];

const KANBAN_COLUMNS: Array<{
  status: OperationalTaskStatus;
  label: string;
  accentDot: string;
  headerBg: string;
}> = [
  {
    status: 'open',
    label: 'باز (در انتظار اقدام)',
    accentDot: 'bg-[#A86B14]',
    headerBg: 'bg-[var(--tadbir-glass-subtle)]',
  },
  {
    status: 'in_progress',
    label: 'در حال انجام',
    accentDot: 'bg-[var(--tadbir-primary)]',
    headerBg: 'bg-[var(--tadbir-glass-subtle)]',
  },
  {
    status: 'done',
    label: 'تکمیل‌شده',
    accentDot: 'bg-[var(--tadbir-success-fg)]',
    headerBg: 'bg-[#F3FAF7]',
  },
];

export function OperationsCenterPage({ defaultTab = 'anomalies' }: { defaultTab?: OpsTab }) {
  const {
    products,
    invoices,
    stocks,
    transactions,
    staffUsers,
    operationalTasks,
    automationRules,
    createOperationalTask,
    updateOperationalTaskStatus,
    deleteOperationalTask,
    toggleTaskSubtask,
    addTaskSubtask,
    addTaskComment,
    reassignOperationalTask,
    toggleAutomationRule,
    createAutomationRule,
    runAutomationRulesNow,
    pushToast,
  } = useAdminStore();

  const [activeTab, setActiveTab] = useState<OpsTab>(defaultTab);
  const [severityFilter, setSeverityFilter] = useState<'all' | 'high' | 'medium'>('all');

  // Tasks filters & view
  const [taskViewMode, setTaskViewMode] = useState<TaskViewMode>('kanban');
  const [taskSearch, setTaskSearch] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState<'all' | OperationalTaskStatus>('all');
  const [taskPriorityFilter, setTaskPriorityFilter] = useState<'all' | OperationalTaskPriority>('all');
  const [taskAssigneeFilter, setTaskAssigneeFilter] = useState<string>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [newSubtaskText, setNewSubtaskText] = useState('');
  const [newCommentText, setNewCommentText] = useState('');

  // Create task modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskAssigneeId, setTaskAssigneeId] = useState(staffUsers[0]?.id ?? '');
  const [taskDueDate, setTaskDueDate] = useState(addJalaliDays(CURRENT_JALALI_TODAY, 3));
  const [taskPriority, setTaskPriority] = useState<OperationalTaskPriority>('high');
  const [taskCategory, setTaskCategory] =
    useState<NonNullable<OperationalTask['category']>>('general');
  const [taskDocId, setTaskDocId] = useState(invoices[0]?.id ?? '');
  const [templateSubtasks, setTemplateSubtasks] = useState<string[]>([]);

  // Create automation rule modal
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleDescription, setRuleDescription] = useState('');
  const [ruleTrigger, setRuleTrigger] = useState<AutomationTriggerType>('low_stock_below_threshold');
  const [ruleActionSummary, setRuleActionSummary] = useState(
    'ایجاد خودکار وظیفه پیگیری برای مسئول مربوطه'
  );
  const [ruleAssigneeId, setRuleAssigneeId] = useState(staffUsers[0]?.id ?? '');

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const anomalies = useMemo(
    () =>
      detectOperationalAnomalies({
        products,
        invoices,
        stocks,
        transactions,
        todayJalali: CURRENT_JALALI_TODAY,
      }),
    [products, invoices, stocks, transactions]
  );

  const filteredAnomalies = useMemo(
    () =>
      anomalies.filter((a) =>
        severityFilter === 'all' ? true : a.severity === severityFilter
      ),
    [anomalies, severityFilter]
  );

  const workloadByAssignee = useMemo(
    () => computeTaskWorkloadByAssignee(operationalTasks, CURRENT_JALALI_TODAY),
    [operationalTasks]
  );

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return operationalTasks.filter((t) => {
      if (taskViewMode === 'list' && taskStatusFilter !== 'all' && t.status !== taskStatusFilter) {
        return false;
      }
      if (taskPriorityFilter !== 'all' && t.priority !== taskPriorityFilter) return false;
      if (taskAssigneeFilter !== 'all' && t.assigneeId !== taskAssigneeFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q) ||
        t.linkedDocLabel.toLowerCase().includes(q)
      );
    });
  }, [
    operationalTasks,
    taskViewMode,
    taskStatusFilter,
    taskPriorityFilter,
    taskAssigneeFilter,
    taskSearch,
  ]);

  const selectedTask = useMemo(
    () => (selectedTaskId ? operationalTasks.find((t) => t.id === selectedTaskId) ?? null : null),
    [selectedTaskId, operationalTasks]
  );

  const handleCreateTaskFromAnomaly = (anom: OperationalAnomaly) => {
    const defaultStaff = staffUsers[0];
    createOperationalTask({
      title: `بررسی مغایرت: ${anom.title}`,
      description: anom.description,
      assigneeId: defaultStaff?.id ?? 'staff-1',
      assigneeName: defaultStaff?.fullName ?? 'سعید محمدی',
      dueDateJalali: addJalaliDays(CURRENT_JALALI_TODAY, 2),
      priority: anom.severity === 'high' ? 'high' : 'medium',
      status: 'open',
      category: anom.category === 'inventory' ? 'inventory' : 'finance',
      linkedDocType: anom.docType,
      linkedDocId: anom.documentId,
      linkedDocLabel: anom.documentRef,
      linkedRoute: anom.routePath,
    });
    setActiveTab('tasks');
  };

  const handleApplyTemplate = (tpl: (typeof TASK_QUICK_TEMPLATES)[number]) => {
    setTaskTitle(tpl.title);
    setTaskDescription(tpl.description);
    setTaskPriority(tpl.priority);
    setTaskCategory(tpl.category);
    setTemplateSubtasks(tpl.subtasks);
  };

  const handleSaveManualTask = () => {
    if (!taskTitle.trim()) return;
    const assignee = staffUsers.find((u) => u.id === taskAssigneeId) ?? staffUsers[0];
    const linkedInv = invoices.find((i) => i.id === taskDocId);
    createOperationalTask({
      title: taskTitle.trim(),
      description: taskDescription.trim() || 'پیگیری عملیاتی ثبت‌شده توسط مدیر سامانه',
      assigneeId: assignee?.id ?? 'staff-1',
      assigneeName: assignee?.fullName ?? 'کارشناس عملیات',
      dueDateJalali: taskDueDate,
      priority: taskPriority,
      status: 'open',
      category: taskCategory,
      subtasks: templateSubtasks.map((st, idx) => ({
        id: `st-new-${Date.now()}-${idx}`,
        title: st,
        done: false,
      })),
      linkedDocType: 'sales_invoice',
      linkedDocId: linkedInv?.id ?? 'general',
      linkedDocLabel: linkedInv?.invoiceNumber ?? 'عمومی',
      linkedRoute: linkedInv ? `/sales/invoices/${linkedInv.id}` : '/operations/tasks',
    });
    setTaskModalOpen(false);
    setTaskTitle('');
    setTaskDescription('');
    setTemplateSubtasks([]);
  };

  const handleAddSubtask = () => {
    if (!selectedTask || !newSubtaskText.trim()) return;
    addTaskSubtask(selectedTask.id, newSubtaskText.trim());
    setNewSubtaskText('');
  };

  const handleAddComment = () => {
    if (!selectedTask || !newCommentText.trim()) return;
    addTaskComment(selectedTask.id, newCommentText.trim());
    setNewCommentText('');
  };

  const handleSaveRule = () => {
    if (!ruleName.trim()) return;
    const assignee = staffUsers.find((u) => u.id === ruleAssigneeId) ?? staffUsers[0];
    createAutomationRule({
      name: ruleName.trim(),
      description: ruleDescription.trim() || 'قانون خودکارسازی فرآیندهای داخلی وودزی تویز',
      triggerType: ruleTrigger,
      conditionSummary: TRIGGER_LABELS[ruleTrigger],
      actionSummary: ruleActionSummary.trim() || 'ثبت وظیفه پیگیری خودکار',
      defaultAssigneeId: assignee?.id ?? 'staff-1',
      defaultAssigneeName: assignee?.fullName ?? 'سعید محمدی',
      enabled: true,
    });
    setRuleModalOpen(false);
    setRuleName('');
    setRuleDescription('');
  };

  const handleRunRules = () => {
    const { createdCount } = runAutomationRulesNow();
    if (createdCount > 0) {
      setActiveTab('tasks');
    } else {
      pushToast({
        tone: 'info',
        title: 'ارزیابی قوانین انجام شد',
        description: 'مورد جدیدی خارج از وظایف پیگیری موجود شناسایی نشد.',
      });
    }
  };

  const renderTaskCard = (task: OperationalTask) => {
    const overdue = isTaskOverdue(task, CURRENT_JALALI_TODAY);
    const progress = getTaskSubtaskProgress(task);
    const commentsCount = task.comments?.length ?? 0;

    return (
      <div
        key={task.id}
        className={`bg-[var(--tadbir-glass-surface)] rounded-xl border p-3.5 space-y-2.5 transition-colors hover:border-[var(--tadbir-control-border-hover)] ${
          overdue ? 'border-[#F2C6CC]' : 'border-[var(--tadbir-border-subtle)]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-mono text-[var(--tadbir-text-muted)]" dir="ltr">
              {task.code}
            </span>
            {task.category && (
              <>
                <span className="text-[var(--tadbir-text-disabled)]">·</span>
                <span className="text-[var(--tadbir-text-secondary)] truncate">
                  {TASK_CATEGORY_LABELS[task.category]}
                </span>
              </>
            )}
          </div>
          <StatusText
            tone={
              task.priority === 'high'
                ? 'danger'
                : task.priority === 'medium'
                  ? 'warning'
                  : 'neutral'
            }
            label={
              task.priority === 'high' ? 'فوری' : task.priority === 'medium' ? 'متوسط' : 'عادی'
            }
          />
        </div>

        <button
          type="button"
          onClick={() => setSelectedTaskId(task.id)}
          className="text-right w-full group cursor-pointer"
        >
          <h4
            className={`text-[13.5px] font-bold leading-snug group-hover:text-[var(--tadbir-primary-text)] transition-colors ${
              task.status === 'done' ? 'line-through text-[var(--tadbir-text-muted)]' : 'text-[var(--tadbir-text-primary)]'
            }`}
          >
            {task.title}
          </h4>
          <p className="text-[12px] text-[var(--tadbir-text-secondary)] mt-1 line-clamp-2">{task.description}</p>
        </button>

        {/* Subtask Progress Bar */}
        {progress.total > 0 && (
          <div className="space-y-1 pt-0.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--tadbir-text-muted)] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <CheckSquare className="w-3 h-3 text-[var(--tadbir-primary-text)]" />
                چک‌لیست: {toPersianDigits(progress.done)} از {toPersianDigits(progress.total)}
              </span>
              <span>{toPersianDigits(progress.percent)}٪</span>
            </div>
            <div className="w-full h-1.5 bg-[var(--tadbir-surface-subtle)] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  progress.percent === 100 ? 'bg-[var(--tadbir-success-fg)]' : 'bg-[var(--tadbir-primary)]'
                }`}
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Meta footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F2F7] text-[11.5px]">
          <span className="font-medium text-[var(--tadbir-text-secondary)] truncate">{task.assigneeName}</span>
          <div className="flex items-center gap-2">
            {overdue && (
              <span className="inline-flex items-center gap-1 text-[var(--tadbir-error-fg)] font-semibold">
                <Clock className="w-3 h-3" />
                تأخیر SLA
              </span>
            )}
            <span
              className={`tabular-nums ${
                overdue ? 'text-[var(--tadbir-error-fg)] font-semibold' : 'text-[var(--tadbir-text-muted)]'
              }`}
            >
              {toPersianDigits(task.dueDateJalali)}
            </span>
          </div>
        </div>

        {/* Actions strip */}
        <div className="flex items-center justify-between gap-1.5 pt-1">
          <div className="flex items-center gap-2 text-[11.5px]">
            <Link
              to={task.linkedRoute}
              className="inline-flex items-center gap-1 text-[var(--tadbir-primary-text)] hover:underline truncate max-w-[130px]"
            >
              <ExternalLink className="w-3 h-3 shrink-0" />
              <span className="truncate">{task.linkedDocLabel}</span>
            </Link>
            {commentsCount > 0 && (
              <button
                type="button"
                onClick={() => setSelectedTaskId(task.id)}
                className="inline-flex items-center gap-0.5 text-[var(--tadbir-text-muted)] hover:text-[var(--tadbir-text-primary)] cursor-pointer tabular-nums"
              >
                <MessageSquare className="w-3 h-3" />
                {toPersianDigits(commentsCount)}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {task.status === 'open' && (
              <Button
                variant="subtle"
                size="sm"
                onClick={() => updateOperationalTaskStatus(task.id, 'in_progress')}
              >
                شروع
              </Button>
            )}
            {task.status === 'in_progress' && (
              <Button
                variant="subtle"
                size="sm"
                onClick={() => updateOperationalTaskStatus(task.id, 'done')}
              >
                تکمیل
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedTaskId(task.id)}
            >
              چک‌لیست
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مرکز عملیات هوشمند، پایش مغایرت و اتوماسیون"
        subtitle="شناسایی خودکار عملیات غیرعادی مالی و انبار، مدیریت وظایف و تخته کانبان کارکنان با چک‌لیست اجرایی و قوانین اتوماسیون داخلی."
        icon={<Bot className="w-5 h-5" />}
        eyebrow="هوش عملیاتی و هماهنگی تیم"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Play className="w-4 h-4" />}
              onClick={handleRunRules}
            >
              اجرای قوانین اتوماسیون
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setTaskModalOpen(true)}
            >
              ثبت وظیفه جدید
            </Button>
          </div>
        }
      />

      <AnimatedTabs
        layoutId="operations-center-tabs"
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as OpsTab)}
        tabs={[
          {
            id: 'anomalies',
            label: 'تشخیص مغایرت و عملیات غیرعادی',
            icon: <ShieldAlert className="w-4 h-4" />,
            badge: toPersianDigits(anomalies.length),
          },
          {
            id: 'tasks',
            label: 'مدیریت وظایف و پیگیری کارکنان',
            icon: <ListChecks className="w-4 h-4" />,
            badge: toPersianDigits(operationalTasks.filter((t) => t.status !== 'done').length),
          },
          {
            id: 'automation',
            label: 'موتور اتوماسیون داخلی',
            icon: <Bot className="w-4 h-4" />,
            badge: toPersianDigits(automationRules.filter((r) => r.enabled).length),
          },
        ]}
      />

      <AnimatedTabPanel tabKey={activeTab}>
        {/* TAB 1: ANOMALIES */}
        {activeTab === 'anomalies' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(
                  [
                    { id: 'all', label: `همه موارد (${toPersianDigits(anomalies.length)})` },
                    {
                      id: 'high',
                      label: `اولویت بحرانی (${toPersianDigits(
                        anomalies.filter((a) => a.severity === 'high').length
                      )})`,
                    },
                    {
                      id: 'medium',
                      label: `نیاز به بازبینی (${toPersianDigits(
                        anomalies.filter((a) => a.severity === 'medium').length
                      )})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSeverityFilter(f.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium transition-colors cursor-pointer ${
                      severityFilter === f.id
                        ? 'bg-[var(--tadbir-primary)] text-white'
                        : 'bg-[var(--tadbir-surface)] border border-[var(--tadbir-control-border)] text-[var(--tadbir-text-secondary)] hover:bg-[var(--tadbir-glass-subtle)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-[12px] text-[var(--tadbir-text-muted)]">
                پایش مبتنی بر قوانین کنترل قیمت، تراکنش تکراری، موجودی و سررسیدها
              </span>
            </div>

            {filteredAnomalies.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="w-6 h-6" />}
                title="مغایرت یا عملیات غیرعادی یافت نشد"
                description="داده‌های فروش، تراکنش‌ها و انبارها همگی در محدوده استاندارد قرار دارند."
              />
            ) : (
              <div className="space-y-3">
                {filteredAnomalies.map((anom) => (
                  <div
                    key={anom.id}
                    className="ocean-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          anom.severity === 'high'
                            ? 'bg-[#FFF1F2] text-[var(--tadbir-error-fg)] border border-[#F8CFD4]'
                            : 'bg-[#FFF9EB] text-[#B87414] border border-[#F3DFB4]'
                        }`}
                      >
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                          <StatusText
                            tone={anom.severity === 'high' ? 'danger' : 'warning'}
                            label={anom.severity === 'high' ? 'اولویت بالا' : 'نیاز به بازبینی'}
                          />
                          <span className="text-[var(--tadbir-text-disabled)]">·</span>
                          <span className="text-[var(--tadbir-text-secondary)]">
                            {ANOMALY_CATEGORY_LABELS[anom.category]}
                          </span>
                          <span className="text-[var(--tadbir-text-disabled)]">·</span>
                          <span className="font-mono text-[var(--tadbir-text-muted)]" dir="ltr">
                            {anom.documentRef}
                          </span>
                        </div>
                        <h3 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)] mt-1">
                          {anom.title}
                        </h3>
                        <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] mt-0.5">{anom.description}</p>
                        <p className="text-[12px] text-[var(--tadbir-primary-text)] font-medium mt-1 tabular-nums">
                          شاخص تشخیص: {toPersianDigits(anom.detectedMetric)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link to={anom.routePath}>
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<ExternalLink className="w-3.5 h-3.5" />}
                        >
                          مشاهده سند
                        </Button>
                      </Link>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<UserCheck className="w-3.5 h-3.5" />}
                        onClick={() => handleCreateTaskFromAnomaly(anom)}
                      >
                        ایجاد وظیفه پیگیری
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: OPERATIONAL TASKS (ENHANCED WORKLOAD + KANBAN + CHECKLISTS) */}
        {activeTab === 'tasks' && (
          <div className="space-y-5">
            {/* Staff Workload Summary Strip */}
            {workloadByAssignee.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {workloadByAssignee.map((staff) => {
                  const isSelected = taskAssigneeFilter === staff.assigneeId;
                  const activeCount = staff.openCount + staff.inProgressCount;
                  return (
                    <button
                      key={staff.assigneeId}
                      type="button"
                      onClick={() =>
                        setTaskAssigneeFilter((prev) =>
                          prev === staff.assigneeId ? 'all' : staff.assigneeId
                        )
                      }
                      className={`text-right rounded-2xl border p-4 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--tadbir-surface-selected)] border-[var(--tadbir-primary)] ring-1 ring-[var(--tadbir-primary)]/20'
                          : 'bg-[var(--tadbir-surface)] border-[var(--tadbir-border-subtle)] hover:border-[var(--tadbir-control-border-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] truncate">
                          {staff.assigneeName}
                        </span>
                        <span className="text-[11.5px] font-semibold text-[var(--tadbir-primary-text)] tabular-nums">
                          {toPersianDigits(staff.completionRatePercent)}٪ تکمیل
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-2 text-[12px] text-[var(--tadbir-text-secondary)] tabular-nums">
                        <span>
                          فعال: <strong className="text-[var(--tadbir-text-primary)]">{toPersianDigits(activeCount)}</strong>
                        </span>
                        <span className="text-[var(--tadbir-text-disabled)]">·</span>
                        <span className={staff.overdueCount > 0 ? 'text-[var(--tadbir-error-fg)] font-semibold' : ''}>
                          معوق: {toPersianDigits(staff.overdueCount)}
                        </span>
                        <span className="text-[var(--tadbir-text-disabled)]">·</span>
                        <span>تکمیل: {toPersianDigits(staff.doneCount)}</span>
                      </div>
                      <div className="w-full h-1.5 bg-[var(--tadbir-surface-subtle)] rounded-full overflow-hidden mt-2.5">
                        <div
                          className={`h-full rounded-full ${
                            staff.overdueCount > 0 ? 'bg-[#C23B4B]' : 'bg-[var(--tadbir-primary)]'
                          }`}
                          style={{ width: `${staff.completionRatePercent}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Filters & View Switcher Toolbar */}
            <div className="ocean-panel p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <Search className="w-4 h-4 text-[#7D889E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={taskSearch}
                    onChange={(e) => setTaskSearch(e.target.value)}
                    placeholder="جستجو در عنوان، کد وظیفه یا سند..."
                    className="w-full h-9 pr-9 pl-3 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] text-[12.5px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                  />
                </div>

                {taskViewMode === 'list' && (
                  <div className="w-40">
                    <CustomSelect
                      size="sm"
                      value={taskStatusFilter}
                      onChange={(v) => setTaskStatusFilter(v as typeof taskStatusFilter)}
                      options={[
                        { value: 'all', label: 'همه وضعیت‌ها' },
                        { value: 'open', label: 'باز' },
                        { value: 'in_progress', label: 'در حال انجام' },
                        { value: 'done', label: 'تکمیل‌شده' },
                      ]}
                    />
                  </div>
                )}

                <div className="w-36">
                  <CustomSelect
                    size="sm"
                    value={taskPriorityFilter}
                    onChange={(v) => setTaskPriorityFilter(v as typeof taskPriorityFilter)}
                    options={[
                      { value: 'all', label: 'همه اولویت‌ها' },
                      { value: 'high', label: 'اولویت بالا' },
                      { value: 'medium', label: 'متوسط' },
                      { value: 'low', label: 'عادی' },
                    ]}
                  />
                </div>

                <div className="w-44">
                  <CustomSelect
                    size="sm"
                    value={taskAssigneeFilter}
                    onChange={setTaskAssigneeFilter}
                    options={[
                      { value: 'all', label: 'همه مسئولان' },
                      ...staffUsers.map((u) => ({ value: u.id, label: u.fullName })),
                    ]}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex p-0.5 rounded-lg bg-[#EEF2F8] border border-[var(--tadbir-control-border)]">
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('kanban')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium cursor-pointer transition-colors ${
                      taskViewMode === 'kanban'
                        ? 'bg-[var(--tadbir-surface)] text-[var(--tadbir-text-primary)] shadow-xs'
                        : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
                    }`}
                  >
                    <Kanban className="w-3.5 h-3.5" />
                    تخته کانبان
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('list')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium cursor-pointer transition-colors ${
                      taskViewMode === 'list'
                        ? 'bg-[var(--tadbir-surface)] text-[var(--tadbir-text-primary)] shadow-xs'
                        : 'text-[var(--tadbir-text-secondary)] hover:text-[var(--tadbir-text-primary)]'
                    }`}
                  >
                    <LayoutList className="w-3.5 h-3.5" />
                    فهرست
                  </button>
                </div>

                <Button
                  variant="subtle"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setTaskModalOpen(true)}
                >
                  واگذاری وظیفه
                </Button>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <EmptyState
                icon={<ListChecks className="w-6 h-6" />}
                title="وظیفه‌ای با این فیلتر ثبت نشده است"
                description="می‌توانید وظیفه جدید ثبت کنید یا قوانین اتوماسیون را اجرا نمایید."
              />
            ) : taskViewMode === 'kanban' ? (
              /* KANBAN VIEW (3 Columns) */
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
                {KANBAN_COLUMNS.map((col) => {
                  const colTasks = filteredTasks.filter((t) => t.status === col.status);
                  return (
                    <div
                      key={col.status}
                      className="rounded-2xl border border-[var(--tadbir-border-subtle)] bg-[var(--tadbir-glass-subtle)] overflow-hidden"
                    >
                      <div
                        className={`px-4 py-3 border-b border-[var(--tadbir-border-subtle)] flex items-center justify-between ${col.headerBg}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${col.accentDot}`} />
                          <h3 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)]">{col.label}</h3>
                        </div>
                        <span className="text-[12px] font-semibold text-[var(--tadbir-text-secondary)] tabular-nums">
                          {toPersianDigits(colTasks.length)}
                        </span>
                      </div>
                      <div className="p-3 space-y-3 min-h-[180px]">
                        {colTasks.length === 0 ? (
                          <div className="py-8 text-center text-[12px] text-[#8B96AC]">
                            وظیفه‌ای در این ستون نیست
                          </div>
                        ) : (
                          colTasks.map(renderTaskCard)
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* LIST VIEW */
              <div className="space-y-3">
                {filteredTasks.map((task) => {
                  const overdue = isTaskOverdue(task, CURRENT_JALALI_TODAY);
                  const progress = getTaskSubtaskProgress(task);
                  return (
                    <div
                      key={task.id}
                      className={`bg-[var(--tadbir-glass-surface)] rounded-2xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                        overdue ? 'border-[#F2C6CC]' : 'border-[var(--tadbir-border-subtle)]'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                          <span className="font-mono text-[var(--tadbir-text-muted)]" dir="ltr">
                            {task.code}
                          </span>
                          <StatusText
                            tone={
                              task.priority === 'high'
                                ? 'danger'
                                : task.priority === 'medium'
                                  ? 'warning'
                                  : 'neutral'
                            }
                            label={
                              task.priority === 'high'
                                ? 'اولویت بالا'
                                : task.priority === 'medium'
                                  ? 'اولویت متوسط'
                                  : 'عادی'
                            }
                          />
                          {overdue && <StatusText tone="danger" label="تأخیر SLA" />}
                          <Link
                            to={task.linkedRoute}
                            className="inline-flex items-center gap-1 text-[var(--tadbir-primary-text)] font-medium hover:underline"
                          >
                            سند مرتبط: {task.linkedDocLabel}
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="text-right cursor-pointer"
                        >
                          <h3
                            className={`text-[14.5px] font-bold hover:text-[var(--tadbir-primary-text)] ${
                              task.status === 'done'
                                ? 'line-through text-[var(--tadbir-text-muted)]'
                                : 'text-[var(--tadbir-text-primary)]'
                            }`}
                          >
                            {task.title}
                          </h3>
                        </button>
                        <p className="text-[12.5px] text-[var(--tadbir-text-secondary)]">{task.description}</p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--tadbir-text-muted)]">
                          <span>
                            مهلت اقدام:{' '}
                            <strong
                              className={`tabular-nums ${
                                overdue ? 'text-[var(--tadbir-error-fg)]' : 'text-[var(--tadbir-primary-text)]'
                              }`}
                            >
                              {toPersianDigits(task.dueDateJalali)}
                            </strong>
                          </span>
                          {progress.total > 0 && (
                            <span className="tabular-nums text-[var(--tadbir-primary-text)]">
                              چک‌لیست: {toPersianDigits(progress.done)} از{' '}
                              {toPersianDigits(progress.total)}
                            </span>
                          )}
                          <span>ثبت توسط: {task.createdBy}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="w-40">
                          <CustomSelect
                            size="sm"
                            value={task.assigneeId}
                            onChange={(val) => reassignOperationalTask(task.id, val)}
                            ariaLabel="تغییر مسئول وظیفه"
                            options={staffUsers.map((u) => ({
                              value: u.id,
                              label: u.fullName,
                            }))}
                          />
                        </div>
                        <div className="w-36">
                          <CustomSelect
                            size="sm"
                            value={task.status}
                            onChange={(val) =>
                              updateOperationalTaskStatus(task.id, val as OperationalTaskStatus)
                            }
                            options={[
                              { value: 'open', label: 'باز' },
                              { value: 'in_progress', label: 'در حال انجام' },
                              { value: 'done', label: 'تکمیل‌شده' },
                            ]}
                          />
                        </div>
                        <Button
                          variant="subtle"
                          size="sm"
                          icon={<CheckSquare className="w-3.5 h-3.5" />}
                          onClick={() => setSelectedTaskId(task.id)}
                        >
                          چک‌لیست
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteOperationalTask(task.id)}
                          aria-label="حذف وظیفه"
                        >
                          <Trash2 className="w-4 h-4 text-[var(--tadbir-error-fg)]" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: INTERNAL AUTOMATION ENGINE */}
        {activeTab === 'automation' && (
          <div className="space-y-4">
            <div className="ocean-panel p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[14.5px] font-semibold text-[var(--tadbir-text-primary)]">
                  قوانین اتوماسیون داخلی (رویداد ← اقدام خودکار)
                </h2>
                <p className="text-[12px] text-[var(--tadbir-text-muted)] mt-0.5">
                  با اجرای قوانین فعال، سامانه موجودی انبارها، فاکتورهای سررسیدگذشته و مغایرت‌ها را بررسی کرده و وظایف پیگیری را خودکار ایجاد می‌کند.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  onClick={() => setRuleModalOpen(true)}
                >
                  تعریف قانون جدید
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Play className="w-4 h-4" />}
                  onClick={handleRunRules}
                >
                  اجرای قوانین روی داده‌های فعلی
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {automationRules.map((rule) => (
                <div
                  key={rule.id}
                  className="ocean-panel p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-[15px] font-bold text-[var(--tadbir-text-primary)]">{rule.name}</h3>
                        <p className="text-[12.5px] text-[#647087] mt-0.5">{rule.description}</p>
                      </div>
                      <ToggleSwitch
                        checked={rule.enabled}
                        onChange={() => toggleAutomationRule(rule.id)}
                        ariaLabel={rule.name}
                      />
                    </div>

                    <div className="rounded-xl bg-[#F8FAFD] border border-[#EAEEF6] p-3 space-y-1.5 text-[12px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--tadbir-text-muted)]">شرط محرک (Trigger):</span>
                        <strong className="text-[var(--tadbir-text-primary)]">{rule.conditionSummary}</strong>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--tadbir-text-muted)]">اقدام خودکار (Action):</span>
                        <strong className="text-[var(--tadbir-primary-text)]">{rule.actionSummary}</strong>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[var(--tadbir-text-muted)]">مسئول پیش‌فرض:</span>
                        <strong className="text-[var(--tadbir-text-primary)]">{rule.defaultAssigneeName}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#EEF1F7] flex items-center justify-between text-[12px] text-[var(--tadbir-text-muted)]">
                    <span>
                      دفعات اجرا:{' '}
                      <strong className="text-[var(--tadbir-text-primary)] tabular-nums">
                        {toPersianDigits(rule.runsCount)}
                      </strong>
                    </span>
                    <span>
                      آخرین اجرا:{' '}
                      <strong className="text-[var(--tadbir-text-secondary)] tabular-nums">
                        {rule.lastRunJalali ? toPersianDigits(rule.lastRunJalali) : 'هنوز اجرا نشده'}
                      </strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </AnimatedTabPanel>

      {/* Task Detail, Subtask Checklist & Comments Modal */}
      <Modal
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTaskId(null)}
        title={selectedTask ? `${selectedTask.code} · ${selectedTask.title}` : ''}
        subtitle={selectedTask?.description}
        size="lg"
        footer={
          selectedTask ? (
            <div className="flex items-center justify-between gap-2 w-full">
              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 className="w-3.5 h-3.5 text-[var(--tadbir-error-fg)]" />}
                onClick={() => {
                  deleteOperationalTask(selectedTask.id);
                  setSelectedTaskId(null);
                }}
              >
                حذف وظیفه
              </Button>
              <Button variant="primary" size="sm" onClick={() => setSelectedTaskId(null)}>
                بستن
              </Button>
            </div>
          ) : null
        }
      >
        {selectedTask && (
          <div className="space-y-5">
            {/* Inline Reassign & Status Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[var(--tadbir-border-subtle)]">
              <div className="space-y-1">
                <label className="text-[11.5px] font-medium text-[var(--tadbir-text-muted)]">مسئول پیگیری</label>
                <CustomSelect
                  size="sm"
                  value={selectedTask.assigneeId}
                  onChange={(val) => reassignOperationalTask(selectedTask.id, val)}
                  options={[
                    ...(staffUsers.some((u) => u.id === selectedTask.assigneeId)
                      ? []
                      : [{ value: selectedTask.assigneeId, label: selectedTask.assigneeName }]),
                    ...staffUsers.map((u) => ({
                      value: u.id,
                      label: u.fullName,
                    })),
                  ]}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11.5px] font-medium text-[var(--tadbir-text-muted)]">وضعیت اجرا</label>
                <CustomSelect
                  size="sm"
                  value={selectedTask.status}
                  onChange={(val) =>
                    updateOperationalTaskStatus(selectedTask.id, val as OperationalTaskStatus)
                  }
                  options={[
                    { value: 'open', label: 'باز' },
                    { value: 'in_progress', label: 'در حال انجام' },
                    { value: 'done', label: 'تکمیل‌شده' },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11.5px] font-medium text-[var(--tadbir-text-muted)]">مهلت و سند مرتبط</label>
                <div className="h-9 px-2.5 rounded-lg bg-[var(--tadbir-surface)] border border-[var(--tadbir-control-border)] flex items-center justify-between text-[12px]">
                  <span
                    className={`tabular-nums font-semibold ${
                      isTaskOverdue(selectedTask, CURRENT_JALALI_TODAY)
                        ? 'text-[var(--tadbir-error-fg)]'
                        : 'text-[var(--tadbir-text-primary)]'
                    }`}
                  >
                    {toPersianDigits(selectedTask.dueDateJalali)}
                  </span>
                  <Link
                    to={selectedTask.linkedRoute}
                    onClick={() => setSelectedTaskId(null)}
                    className="text-[var(--tadbir-primary-text)] hover:underline inline-flex items-center gap-1"
                  >
                    {selectedTask.linkedDocLabel}
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Interactive Subtask Checklist */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] inline-flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                  چک‌لیست مراحل اجرا
                </h4>
                <span className="text-[12px] text-[var(--tadbir-text-muted)] tabular-nums">
                  {toPersianDigits(getTaskSubtaskProgress(selectedTask).percent)}٪ تکمیل‌شده
                </span>
              </div>

              <div className="space-y-2">
                {(selectedTask.subtasks ?? []).length === 0 ? (
                  <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">
                    زیرمجموعه‌ای ثبت نشده است. از کادر پایین گام‌های اجرایی را اضافه کنید.
                  </p>
                ) : (
                  (selectedTask.subtasks ?? []).map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[#EAEEF6] bg-[var(--tadbir-glass-surface)] hover:bg-[var(--tadbir-glass-subtle)]"
                    >
                      <Checkbox
                        checked={sub.done}
                        onChange={() => toggleTaskSubtask(selectedTask.id, sub.id)}
                        label={
                          <span
                            className={`text-[13px] ${
                              sub.done ? 'line-through text-[#8B96AC]' : 'text-[var(--tadbir-text-primary)]'
                            }`}
                          >
                            {sub.title}
                          </span>
                        }
                      />
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newSubtaskText}
                  onChange={(e) => setNewSubtaskText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  placeholder="افزودن گام جدید به چک‌لیست..."
                  className="flex-1 h-9 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[12.5px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!newSubtaskText.trim()}
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={handleAddSubtask}
                >
                  افزودن
                </Button>
              </div>
            </div>

            {/* Comments / Follow-up Notes */}
            <div className="space-y-3 pt-3 border-t border-[var(--tadbir-border-subtle)]">
              <h4 className="text-[13.5px] font-bold text-[var(--tadbir-text-primary)] inline-flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                گزارش پیگیری و یادداشت‌های تیم ({toPersianDigits((selectedTask.comments ?? []).length)})
              </h4>

              <div className="space-y-2 max-h-44 overflow-y-auto">
                {(selectedTask.comments ?? []).length === 0 ? (
                  <p className="text-[12.5px] text-[var(--tadbir-text-muted)]">هنوز یادداشتی ثبت نشده است.</p>
                ) : (
                  (selectedTask.comments ?? []).map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[#EAEEF6] text-[12.5px]"
                    >
                      <div className="flex items-center justify-between text-[11.5px] text-[var(--tadbir-text-muted)] mb-1">
                        <strong className="text-[var(--tadbir-text-primary)]">{c.author}</strong>
                        <span className="tabular-nums">{toPersianDigits(c.dateJalali)}</span>
                      </div>
                      <p className="text-[var(--tadbir-text-secondary)]">{c.text}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddComment();
                    }
                  }}
                  placeholder="ثبت نتیجه تماس یا گزارش پیشرفت کار..."
                  className="flex-1 h-9 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[12.5px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
                />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!newCommentText.trim()}
                  icon={<Send className="w-3.5 h-3.5" />}
                  onClick={handleAddComment}
                >
                  ثبت یادداشت
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* New Task Modal with Quick Templates */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="واگذاری وظیفه عملیاتی جدید"
        subtitle="می‌توانید از الگوهای آماده وودزی تویز استفاده کنید یا وظیفه دلخواه ثبت نمایید."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setTaskModalOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!taskTitle.trim()}
              onClick={handleSaveManualTask}
            >
              ثبت و واگذاری وظیفه
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          {/* Quick Templates */}
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--tadbir-text-secondary)]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)]" />
              الگوهای سریع (تکمیل خودکار با چک‌لیست):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TASK_QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="px-2.5 py-1 rounded-lg border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] hover:border-[var(--tadbir-primary)] hover:text-[var(--tadbir-primary-text)] text-[11.5px] font-medium text-[var(--tadbir-text-secondary)] transition-colors cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">عنوان وظیفه</label>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="مثلاً: پیگیری تسویه قسط دوم فاکتور فروشگاه رنگین‌کمان"
              className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">مسئول اقدام</label>
              <CustomSelect
                value={taskAssigneeId}
                onChange={setTaskAssigneeId}
                options={staffUsers.map((u) => ({
                  value: u.id,
                  label: u.fullName,
                  description: u.roleTitle,
                }))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">اولویت</label>
              <CustomSelect
                value={taskPriority}
                onChange={(v) => setTaskPriority(v as OperationalTaskPriority)}
                options={[
                  { value: 'high', label: 'بالا (فوری)' },
                  { value: 'medium', label: 'متوسط' },
                  { value: 'low', label: 'عادی' },
                ]}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">مهلت انجام (شمسی)</label>
              <JalaliDatePicker value={taskDueDate} onChange={setTaskDueDate} />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">دسته‌بندی</label>
              <CustomSelect
                value={taskCategory}
                onChange={(v) => setTaskCategory(v as NonNullable<OperationalTask['category']>)}
                options={(
                  Object.keys(TASK_CATEGORY_LABELS) as Array<NonNullable<OperationalTask['category']>>
                ).map((k) => ({
                  value: k,
                  label: TASK_CATEGORY_LABELS[k],
                }))}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">سند مرتبط (اختیاری)</label>
            <CustomSelect
              value={taskDocId}
              onChange={setTaskDocId}
              options={invoices.map((inv) => ({
                value: inv.id,
                label: inv.invoiceNumber,
                description: inv.partyName,
              }))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">توضیحات</label>
            <textarea
              rows={2}
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
              className="w-full rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] p-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
        </div>
      </Modal>

      {/* New Automation Rule Modal */}
      <Modal
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        title="تعریف قانون اتوماسیون داخلی"
        subtitle="شرط محرک و مسئول دریافت وظیفه خودکار را تعیین کنید."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setRuleModalOpen(false)}>
              انصراف
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!ruleName.trim()}
              onClick={handleSaveRule}
            >
              ذخیره قانون اتوماسیون
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">نام قانون</label>
            <input
              type="text"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="مثلاً: هشدار خودکار تأمین کالاهای پرفروش"
              className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">شرط محرک (Trigger)</label>
            <CustomSelect
              value={ruleTrigger}
              onChange={(v) => setRuleTrigger(v as AutomationTriggerType)}
              options={[
                { value: 'low_stock_below_threshold', label: 'کاهش موجودی زیر آستانه هشدار' },
                { value: 'invoice_overdue', label: 'عبور فاکتور فروش از تاریخ سررسید' },
                { value: 'stock_transfer_completed', label: 'ثبت انتقال کالا میان انبارها' },
                { value: 'anomaly_detected', label: 'شناسایی مغایرت مالی یا قیمتی' },
              ]}
            />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">شرح اقدام خودکار</label>
            <input
              type="text"
              value={ruleActionSummary}
              onChange={(e) => setRuleActionSummary(e.target.value)}
              className="w-full h-10 rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] px-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">مسئول پیش‌فرض</label>
            <CustomSelect
              value={ruleAssigneeId}
              onChange={setRuleAssigneeId}
              options={staffUsers.map((u) => ({
                value: u.id,
                label: u.fullName,
                description: u.roleTitle,
              }))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[var(--tadbir-text-secondary)]">توضیحات</label>
            <textarea
              rows={2}
              value={ruleDescription}
              onChange={(e) => setRuleDescription(e.target.value)}
              className="w-full rounded-xl border border-[var(--tadbir-control-border)] bg-[var(--tadbir-glass-subtle)] p-3 text-[13px] focus:bg-[var(--tadbir-control-bg)] focus:border-[var(--tadbir-primary)] focus:outline-none"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
