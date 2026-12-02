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
        eyebrow="مدیریت پلتفرم · سلامت داده و یکپارچگی"
        title="کنسول یکپارچگی ماژول‌ها و سلامت داده‌ها"
        subtitle={`نسخه ساختار داده: v${toPersianDigits(repo.schemaVersion)} · فضای کاری فعال: ${activeWorkspace.name}`}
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
        <div className="rounded-[14px] border border-[var(--tadbir-warning-border)] bg-[var(--tadbir-warning-bg)] px-4 py-3 text-xs text-[var(--tadbir-warning-fg)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{lastRecoveryNotice}</span>
          </div>
          <Button size="sm" variant="secondary" onClick={dismissRecoveryNotice}>متوجه شدم</Button>
        </div>
      )}

      {statusMessage && (
        <div className="rounded-[14px] border border-[var(--tadbir-primary-border)] bg-[var(--tadbir-primary-subtle)] px-4 py-2.5 text-xs text-[var(--tadbir-primary-text)] flex items-center justify-between">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="font-bold mr-3 cursor-pointer">بستن</button>
        </div>
      )}

      {/* Top Integrity Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <OceanPanel>
          <div className="text-xs text-[var(--tadbir-text-muted)]">کل بررسی‌های یکپارچگی اجراشده</div>
          <div className="text-2xl font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {toPersianDigits(auditReport.totalChecksRun)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-[var(--tadbir-text-muted)]">خطاهای بحرانی</div>
          <div
            className={`text-2xl font-bold mt-1 tabular-nums ${
              auditReport.countsBySeverity.critical === 0
                ? 'text-[var(--tadbir-success-fg)]'
                : 'text-[var(--tadbir-error-fg)]'
            }`}
          >
            {toPersianDigits(auditReport.countsBySeverity.critical)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-[var(--tadbir-text-muted)]">پیوندهای بین‌ماژولی ثبت‌شده</div>
          <div className="text-2xl font-bold text-[var(--tadbir-primary-text)] mt-1 tabular-nums">
            {toPersianDigits((repo.platformEntityLinks ?? []).length)}
          </div>
        </OceanPanel>
        <OceanPanel>
          <div className="text-xs text-[var(--tadbir-text-muted)]">رویدادهای دامنه ثبت‌شده</div>
          <div className="text-2xl font-bold text-[var(--tadbir-text-primary)] mt-1 tabular-nums">
            {toPersianDigits((repo.platformDomainEvents ?? []).length)}
          </div>
        </OceanPanel>
      </div>

      {/* 22-Module Governance & Record Health Matrix */}
      <OceanPanel
        title="ماتریس سلامت و حاکمیت ماژول‌ها"
        subtitle={`ارزیابی هم‌زمان دسترسی اشتراک، فعال‌سازی در «${activeWorkspace.name}» و تعداد رکوردهای ثبت‌شده`}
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
                className="p-3 rounded-[14px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] hover:border-[var(--tadbir-primary)] transition-colors flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--tadbir-text-primary)]">
                    {access.moduleMeta?.titleFa ?? key}
                  </span>
                  <OceanStatusBadge
                    tone={access.allowed ? 'success' : access.status === 'inactive' ? 'warning' : 'neutral'}
                    label={access.allowed ? 'فعال' : access.status === 'inactive' ? 'غیرفعال' : 'طرح بالاتر'}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--tadbir-text-muted)]">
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
            <div className="p-5 rounded-[14px] bg-[var(--tadbir-success-bg)] border border-[var(--tadbir-success-border)] text-xs text-[var(--tadbir-success-fg)] flex items-center gap-2.5 leading-relaxed">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                تمام {toPersianDigits(auditReport.totalChecksRun)} بررسی یکپارچگی (تراز اسناد مالی، یکتایی کدها، ارجاعات رسانه‌ای، تطبیق تدارکات، ساختار سوابق عملیاتی و انزوای فضای کاری) با موفقیت تأیید شد.
              </span>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {auditReport.findings.map((f) => (
                <div key={f.id} className="p-3 rounded-[14px] border border-[var(--tadbir-border)] text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--tadbir-text-primary)]">{f.titleFa}</span>
                    <OceanStatusBadge
                      tone={f.severity === 'critical' ? 'danger' : f.severity === 'warning' ? 'warning' : 'info'}
                      label={f.severity === 'critical' ? 'بحرانی' : f.severity === 'warning' ? 'هشدار' : 'اطلاع'}
                    />
                  </div>
                  <div className="text-[var(--tadbir-text-secondary)]">{f.detailFa}</div>
                  <div className="text-[var(--tadbir-text-muted)]">{f.suggestedActionFa}</div>
                </div>
              ))}
            </div>
          )}
        </OceanPanel>

        <OceanPanel title="پیوندهای بین‌ماژولی و رویدادهای دامنه">
          <div className="space-y-2.5 max-h-72 overflow-y-auto text-xs">
            {(repo.platformEntityLinks ?? []).slice(0, 8).map((lnk) => (
              <div key={lnk.id} className="p-2.5 rounded-[12px] bg-[var(--tadbir-surface-subtle)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Link2 className="w-3.5 h-3.5 text-[var(--tadbir-primary-text)] shrink-0" />
                  <span className="truncate">
                    <strong>{lnk.sourceLabel}</strong> ← {lnk.targetLabel}
                  </span>
                </div>
                <span className="text-[var(--tadbir-text-muted)] shrink-0">{lnk.relationshipType}</span>
              </div>
            ))}
            {(repo.platformDomainEvents ?? []).slice(0, 6).map((ev) => (
              <div key={ev.id} className="p-2.5 rounded-[12px] border border-[var(--tadbir-border-subtle)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Activity className="w-3.5 h-3.5 text-[var(--tadbir-success-icon)] shrink-0" />
                  <span className="truncate">{ev.summaryFa}</span>
                </div>
                <span className="font-mono text-[10px] text-[var(--tadbir-text-muted)] shrink-0">{ev.eventType}</span>
              </div>
            ))}
          </div>
        </OceanPanel>
      </div>

      {/* Backup Export / Validated Restore & Migration History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OceanPanel title="پشتیبان‌گیری و بازیابی اعتبارسنجی‌شده">
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" onClick={handleExportBackup}>
                <Download className="w-4 h-4 ml-1" />
                تولید فایل پشتیبان (JSON)
              </Button>
            </div>
            {backupOutput && (
              <OceanTextarea rows={5} value={backupOutput} readOnly dir="ltr" className="font-mono text-[11px]" />
            )}
            <OceanTextarea
              rows={4}
              value={restoreInput}
              onChange={(e) => setRestoreInput(e.target.value)}
              placeholder="محتوای JSON فایل پشتیبان را برای بازیابی ایمن وارد کنید..."
              dir="ltr"
              className="font-mono text-[11px]"
            />
            <Button size="sm" variant="secondary" onClick={handleRestoreBackup}>
              <Upload className="w-4 h-4 ml-1" />
              اعتبارسنجی و بازیابی داده‌ها
            </Button>
          </div>
        </OceanPanel>

        <OceanPanel title="تاریخچه ارتقای ساختار داده">
          <div className="space-y-2 text-xs">
            {(repo.platformMigrationHistory ?? []).length === 0 ? (
              <div className="p-3 rounded-[12px] bg-[var(--tadbir-surface-subtle)] text-[var(--tadbir-text-secondary)] flex items-center gap-2">
                <Database className="w-4 h-4 text-[var(--tadbir-primary-text)]" />
                <span>ساختار داده روی آخرین نسخه استاندارد (v{toPersianDigits(repo.schemaVersion)}) قرار دارد.</span>
              </div>
            ) : (
              (repo.platformMigrationHistory ?? []).map((m) => (
                <div key={m.id} className="p-3 rounded-[12px] bg-[var(--tadbir-surface-subtle)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[var(--tadbir-primary-text)] shrink-0" />
                    <div>
                      <div className="font-semibold text-[var(--tadbir-text-primary)]">
                        v{toPersianDigits(m.fromVersion)} ← v{toPersianDigits(m.toVersion)}
                      </div>
                      <div className="text-[var(--tadbir-text-muted)]">{m.summaryFa}</div>
                    </div>
                  </div>
                  <OceanStatusBadge tone="success" label="موفق" />
                </div>
              ))
            )}
            <div className="p-3 rounded-[12px] border border-[var(--tadbir-border-subtle)] flex items-center gap-2 text-[var(--tadbir-text-secondary)]">
              <ShieldCheck className="w-4 h-4 text-[var(--tadbir-success-icon)] shrink-0" />
              <span>تمام بررسی‌های سلامت داده و بازیابی بدون آسیب به سوابق فعال کاربران انجام می‌شود.</span>
            </div>
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};
