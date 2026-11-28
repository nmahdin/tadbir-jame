import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  Database,
  Lock,
  Power,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useTadbir } from '../../../core/context/TadbirContext';
import { useEngagement } from '../../engagement/EngagementContext';
import { evaluateModuleAccessForWorkspace } from '../engine';
import { Button } from '../../../components/ui/Button';
import { OceanPanel, OceanStatusBadge, PageSurface } from '../../../shared/ocean-ui/OceanPrimitives';
import { toPersianDigits } from '../../../core/logic/platformRules';

interface WorkspaceModuleGuardProps {
  moduleKey: string;
  children: React.ReactNode;
}

function countPreservedRecordsForModule(
  moduleKey: string,
  workspaceId: string,
  repo: ReturnType<typeof useEngagement>['repo']
): number {
  const byWs = <T extends { workspaceId?: string }>(arr: readonly T[] | undefined) =>
    (arr ?? []).filter((r) => r.workspaceId === workspaceId).length;

  switch (moduleKey) {
    case 'notes':
      return byWs(repo.koNotes);
    case 'dam':
      return byWs(repo.koAssets);
    case 'content':
      return byWs(repo.koContentItems) + byWs(repo.koContentIdeas);
    case 'procurement':
      return byWs(repo.procPurchaseRequests) + byWs(repo.procPurchaseOrders);
    case 'finance':
      return byWs(repo.financeJournals) + byWs(repo.financeSalesInvoices) + byWs(repo.financePurchaseInvoices);
    case 'crm':
      return byWs(repo.crmLeads) + byWs(repo.crmOpportunities) + byWs(repo.crmContacts);
    case 'hrm':
      return byWs(repo.hrmEmployees) + byWs(repo.hrmLeaveRequests);
    case 'projects':
      return byWs(repo.pmProjects);
    case 'tasks':
      return byWs(repo.pmTasks);
    case 'calendar':
      return byWs(repo.calEntries);
    case 'meetings':
      return byWs(repo.mtgMeetings);
    case 'goals':
      return byWs(repo.ghGoals);
    case 'habits':
      return byWs(repo.ghHabits);
    case 'chat':
      return byWs(repo.chatConversations);
    case 'operational-records':
      return byWs(repo.opsRecords);
    case 'workflows':
      return byWs(repo.workflowDefinitions) + byWs(repo.workflowInstances);
    case 'forms':
      return byWs(repo.forms);
    case 'surveys':
      return byWs(repo.surveys);
    case 'events':
      return byWs(repo.events);
    case 'competitions':
      return byWs(repo.competitions);
    case 'challenges':
      return byWs(repo.challenges);
    case 'campaigns':
      return byWs(repo.campaigns);
    default:
      return 0;
  }
}

export const WorkspaceModuleGuard: React.FC<WorkspaceModuleGuardProps> = ({
  moduleKey,
  children,
}) => {
  const {
    activeWorkspace,
    workspaces,
    registeredModules,
    switchEnvironment,
    toggleWorkspaceModule,
    pushToast,
  } = useTadbir();
  const { repo } = useEngagement();

  const access = evaluateModuleAccessForWorkspace({
    moduleKey,
    workspace: activeWorkspace,
    catalog: registeredModules,
  });

  if (access.allowed) {
    return <>{children}</>;
  }

  const preservedCount = countPreservedRecordsForModule(moduleKey, activeWorkspace.id, repo);
  const canManageModules = activeWorkspace.myWorkspacePermissions.includes('workspace.modules.manage');
  const requiredPerm = access.moduleMeta?.requiredPermission;

  const alternativeWorkspace = workspaces.find(
    (ws) =>
      ws.id !== activeWorkspace.id &&
      ws.entitledModuleKeys.includes(moduleKey) &&
      ws.activatedModuleKeys.includes(moduleKey) &&
      (!requiredPerm || ws.myWorkspacePermissions.includes(requiredPerm))
  );

  const plansRoute =
    activeWorkspace.ownerType === 'organization'
      ? `/organizations/${activeWorkspace.ownerId}/billing/plans`
      : '/billing/plans';

  const handleQuickActivate = () => {
    const res = toggleWorkspaceModule(activeWorkspace.id, moduleKey);
    if (!res.ok) {
      pushToast({ tone: 'danger', title: 'فعال‌سازی انجام نشد', description: res.message });
    }
  };

  return (
    <PageSurface>
      <div className="max-w-3xl mx-auto py-6">
        <OceanPanel>
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-300">
                  {access.status === 'not_entitled' ? (
                    <Lock className="w-5 h-5" />
                  ) : access.status === 'inactive' ? (
                    <Power className="w-5 h-5" />
                  ) : (
                    <ShieldAlert className="w-5 h-5" />
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                      {access.moduleMeta?.titleFa ?? moduleKey}
                    </h1>
                    <OceanStatusBadge
                      tone={access.status === 'inactive' ? 'warning' : 'danger'}
                      label={
                        access.status === 'inactive'
                          ? 'غیرفعال در فضای کاری جاری'
                          : access.status === 'not_entitled'
                            ? 'خارج از طرح اشتراک فعلی'
                            : 'محدودیت دسترسی نقش'
                      }
                    />
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {access.messageFa}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 p-3.5 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <Database className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>
                  سیاست حفظ داده تدبیر: غیرفعال‌سازی یا تغییر طرح هرگز سوابق تاریخی فضای کاری «
                  <strong>{activeWorkspace.name}</strong>» را حذف نمی‌کند.
                </span>
              </div>
              <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0 tabular-nums">
                {toPersianDigits(preservedCount)} رکورد محفوظ
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {access.status === 'inactive' && canManageModules && (
                <Button variant="primary" onClick={handleQuickActivate}>
                  <Power className="w-4 h-4 ml-1.5" />
                  فعال‌سازی مجدد در «{activeWorkspace.name}»
                </Button>
              )}

              {alternativeWorkspace && (
                <Button
                  variant={access.status === 'inactive' && canManageModules ? 'secondary' : 'primary'}
                  onClick={() => {
                    switchEnvironment({
                      targetShell: 'workspace',
                      targetWorkspaceId: alternativeWorkspace.id,
                    });
                  }}
                >
                  <ArrowLeftRight className="w-4 h-4 ml-1.5" />
                  ورود به فضای کاری «{alternativeWorkspace.name}»
                </Button>
              )}

              <Link to={`/workspaces/${activeWorkspace.id}`}>
                <Button variant="secondary">کنسول و مدیریت ماژول‌های فضا</Button>
              </Link>

              {access.status === 'not_entitled' && (
                <Link to={plansRoute}>
                  <Button variant="secondary">
                    <Sparkles className="w-4 h-4 ml-1.5" />
                    مشاهده طرح‌های اشتراک
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </OceanPanel>
      </div>
    </PageSurface>
  );
};
