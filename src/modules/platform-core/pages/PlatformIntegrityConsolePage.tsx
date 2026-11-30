import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  History,
  Link2,
  RefreshCw,
  ShieldCheck,
  Upload,
  Wrench,
} from 'lucide-react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { useEngagement } from '../../engagement/EngagementContext';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { Button } from '../../../components/ui/Button';
import {
  OceanPanel,
  OceanStatusBadge,
  OceanTextarea,
  PageHeader,
  PageSurface,
} from '../../../shared/ocean-ui/OceanPrimitives';
import {
  ALL_22_MODULE_KEYS,
  applySafeAutoRepairs,
  evaluateModuleAccessForWorkspace,
  runPlatformIntegrityAudit,
} from '../engine';

const MODULE_DIRECT_ROUTES: Record<string, string> = {
  projects: '/projects',
  tasks: '/tasks',
  calendar: '/calendar',
  goals: '/goals',
  habits: '/habits',
  notes: '/notes',
  finance: '/finance',
  crm: '/crm',
  hrm: '/hrm',
  forms: '/forms',
  workflows: '/workflows',
  meetings: '/meetings',
  content: '/content',
  dam: '/dam',
  chat: '/chat',
  'operational-records': '/operational-records',
  events: '/events',
  competitions: '/competitions',
  challenges: '/challenges',
  surveys: '/surveys',
  campaigns: '/campaigns',
  procurement: '/procurement',
};

export const PlatformIntegrityConsolePage: React.FC = () => {
  const { activeWorkspace, workspaces, registeredModules, pushToast } = useTadbir();
  const {
    repo,
    updateRepo,
    lastRecoveryNotice,
    dismissRecoveryNotice,
    exportRepositoryBackup,
    restoreRepositoryFromBackup,
  } = useEngagement();

  const [auditTick, setAuditTick] = useState(0);
  const [backupOutput, setBackupOutput] = useState('');
  const [restoreInput, setRestoreInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const auditReport = useMemo(
    () =>
      runPlatformIntegrityAudit({
        repo,
        knownWorkspaceIds: workspaces.map((w) => w.id),
        nowIso: new Date().toISOString(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [repo, workspaces, auditTick]
  );

  const handleRunAutoRepair = () => {
    const res = applySafeAutoRepairs(repo);
    if (res.repairedCount === 0) {
      setStatusMessage('هیچ خطای قابل تعمیر خودکار یافت نشد؛ مخزن در وضعیت سالم قرار دارد.');
      return;
    }
    updateRepo(res.repairedRepo);
    setAuditTick((t) => t + 1);
    setStatusMessage(res.summaryLines.join(' '));
    pushToast({
      tone: 'success',
      title: 'تعمیر ایمن انجام شد',
      description: `${toPersianDigits(res.repairedCount)} مورد بدون حذف داده‌های کاربری اصلاح شد.`,
    });
  };

  const handleExportBackup = () => {
    const json = exportRepositoryBackup();
    setBackupOutput(json);
    setStatusMessage('نسخه پشتیبان استاندارد نسخه ۱۵ با موفقیت آماده شد.');
  };

  const handleRestoreBackup = () => {
    const res = restoreRepositoryFromBackup(restoreInput);
    setStatusMessage(res.message);
    if (res.ok) {
      setRestoreInput('');
      setAuditTick((t) => t + 1);
    }
  };

  return (
    <PageSurface>
      <PageHeader
        eyebrow="حاکمیت پلتفرم، یکپارچگی داده و بازیابی"
        title="کنسول یکپارچگی ۲۲ ماژول و سلامت مخزن تدبیر"
        subtitle={`مخزن مشترک localStorage · نسخه اسکیما: v${toPersianDigits(repo.schemaVersion)} · فضای کاری فعال: ${activeWorkspace.name}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setAuditTick((t) => t + 1)}>
              <RefreshCw className="w-4 h-4 ml-1" />
              اجرای مجدد ممیزی
            </Button>
            <Button size="sm" variant="primary" onClick={handleRunAutoRepair}>
              <Wrench className="w-4 h-4 ml-1" />
              تعمیر ایمن موارد خودکار ({toPersianDigits(auditReport.countsByCategory.auto_repairable)})
            </Button>
          </div>
        }
      />

      {lastRecoveryNotice && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{lastRecoveryNotice}</span>
          </div>
          <Button size="sm" variant="secondary" onClick={dismissRecoveryNotice}>متوجه شدم</Button>
        </div>
      )}

      {statusMessage && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 px-4 py-2.5 text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="font-bold mr-3">بستن</button>
        </div>
      )}

      {/* Top Integrity Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <OceanPanel>
          <div className="text-xs text-slate-500">کل بررسی‌های یکپارچگی اجراشده</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {toPersianDigits(auditReport.totalChecksRun)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">خطاهای بحرانی (Critical)</div>
          <div
            className={`text-2xl font-bold mt-1 tabular-nums ${
              auditReport.countsBySeverity.critical === 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {toPersianDigits(auditReport.countsBySeverity.critical)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">پیوندهای بین‌ماژولی ثبت‌شده</div>
          <div className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {toPersianDigits((repo.platformEntityLinks ?? []).length)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-slate-500">رویدادهای دامنه محلی (Events)</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {toPersianDigits((repo.platformDomainEvents ?? []).length)}
          </div>
        </OceanPanel>
      </div>

      {/* 22-Module Governance & Record Health Matrix */}
      <OceanPanel
        title="ماتریس سلامت و حاکمیت ۲۲ ماژول تدبیر"
        subtitle={`ارزیابی هم‌زمان استحقاق اشتراک، فعال‌سازی در «${activeWorkspace.name}» و تعداد رکوردهای ثبت‌شده در مخزن`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {ALL_22_MODULE_KEYS.map((key) => {
            const access = evaluateModuleAccessForWorkspace({
              moduleKey: key,
              workspace: activeWorkspace,
              catalog: registeredModules,
            });
            const count = auditReport.moduleRecordCounts[key] ?? 0;
            return (
              <Link
                key={key}
                to={MODULE_DIRECT_ROUTES[key] ?? '/'}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[var(--tadbir-glass-surface)] hover:border-blue-300 dark:hover:border-blue-700 transition-colors flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {access.moduleMeta?.titleFa ?? key}
                  </span>
                  <OceanStatusBadge
                    tone={access.allowed ? 'success' : access.status === 'inactive' ? 'warning' : 'neutral'}
                    label={access.allowed ? 'فعال' : access.status === 'inactive' ? 'غیرفعال' : 'طرح بالاتر'}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono">{key}</span>
                  <span className="tabular-nums">{toPersianDigits(count)} رکورد</span>
                </div>
              </Link>
            );
          })}
        </div>
      </OceanPanel>

      {/* Integrity Audit Findings & Cross-Module Links */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title={`یافته‌های ممیزی داده (${toPersianDigits(auditReport.findings.length)})`}>
          {auditReport.findings.length === 0 ? (
            <div className="p-6 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                تمام {toPersianDigits(auditReport.totalChecksRun)} بررسی یکپارچگی (تراز اسناد مالی، یکتایی کدها، ارجاعات DAM، تطبیق تدارکات، اسکیمای سوابق عملیاتی و انزوای فضای کاری) با موفقیت پاس شد.
              </span>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {auditReport.findings.map((f) => (
                <div key={f.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{f.titleFa}</span>
                    <OceanStatusBadge
                      tone={f.severity === 'critical' ? 'danger' : f.severity === 'warning' ? 'warning' : 'info'}
                      label={f.category}
                    />
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">{f.detailFa}</div>
                  <div className="text-slate-500">{f.suggestedActionFa}</div>
                </div>
              ))}
            </div>
          )}
        </OceanPanel>

        <OceanPanel title="پیوندهای بین‌ماژولی و رویدادهای دامنه محلی">
          <div className="space-y-3 max-h-72 overflow-y-auto text-xs">
            {(repo.platformEntityLinks ?? []).slice(0, 8).map((lnk) => (
              <div key={lnk.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Link2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">
                    <strong>{lnk.sourceLabel}</strong> ← {lnk.targetLabel}
                  </span>
                </div>
                <span className="text-slate-500 shrink-0">{lnk.relationshipType}</span>
              </div>
            ))}
            {(repo.platformDomainEvents ?? []).slice(0, 6).map((ev) => (
              <div key={ev.id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">{ev.summaryFa}</span>
                </div>
                <span className="font-mono text-[10px] text-slate-500 shrink-0">{ev.eventType}</span>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>

      {/* Backup Export / Validated Restore & Migration History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title="پشتیبان‌گیری کامل و بازیابی اعتبارسنجی‌شده (Backup / Restore)">
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" onClick={handleExportBackup}>
                <Download className="w-4 h-4 ml-1" />
                تولید فایل پشتیبان استاندارد (JSON)
              </Button>
            </div>
            {backupOutput && (
              <OceanTextarea rows={5} value={backupOutput} readOnly dir="ltr" className="font-mono text-[11px]" />
            )}
            <OceanTextarea
              rows={4}
              value={restoreInput}
              onChange={(e) => setRestoreInput(e.target.value)}
              placeholder="محتوای JSON فایل پشتیبان (tadbir_comprehensive_backup_v1) را برای بازیابی ایمن وارد کنید..."
              dir="ltr"
              className="font-mono text-[11px]"
            />
            <Button size="sm" variant="secondary" onClick={handleRestoreBackup}>
              <Upload className="w-4 h-4 ml-1" />
              اعتبارسنجی و بازیابی مخزن
            </Button>
          </div>
        </OceanPanel>

        <OceanPanel title="تاریخچه ارتقای اسکیما (Schema Migrations)">
          <div className="space-y-2 text-xs">
            {(repo.platformMigrationHistory ?? []).length === 0 ? (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-600" />
                <span>مخزن مستقیماً روی اسکیمای استاندارد نسخه ۱۵ ایجاد شده است.</span>
              </div>
            ) : (
              (repo.platformMigrationHistory ?? []).map((m) => (
                <div key={m.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        v{toPersianDigits(m.fromVersion)} ← v{toPersianDigits(m.toVersion)}
                      </div>
                      <div className="text-slate-500">{m.summaryFa}</div>
                    </div>
                  </div>
                  <OceanStatusBadge tone="success" label="موفق" />
                </div>
              ))
            )}
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                شفافیت معماری: ذخیره‌سازی در این محیط مرورگر-محلی (localStorage) است و برای محیط تولید به API، احراز هویت و پایگاه داده سمت سرور متصل خواهد شد.
              </span>
            </div>
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};
