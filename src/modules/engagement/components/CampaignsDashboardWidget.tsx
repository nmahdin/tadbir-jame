import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Megaphone,
  Target,
  Users,
} from 'lucide-react';
import { useEngagement } from '../EngagementContext';
import { useTadbir } from '../../../core/context/TadbirContext';
import { computeCampaignDerivedMetrics, computeGoalActualValue } from '../campaignRules';
import type { CampaignActivityStatus, CampaignStatus } from '../campaignTypes';
import { toPersianDigits } from '../../../core/logic/platformRules';
import { OceanStatusBadge } from '../../../shared/ocean-ui/OceanPrimitives';

const CAMPAIGN_STATUS_META: Record<
  CampaignStatus,
  { label: string; tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral' }
> = {
  draft: { label: 'پیش‌نویس', tone: 'neutral' },
  planned: { label: 'برنامه‌ریزی‌شده', tone: 'info' },
  active: { label: 'فعال', tone: 'success' },
  paused: { label: 'متوقف موقت', tone: 'warning' },
  completed: { label: 'تکمیل‌شده', tone: 'success' },
  cancelled: { label: 'لغوشده', tone: 'danger' },
  archived: { label: 'بایگانی‌شده', tone: 'neutral' },
};

const ACTIVITY_STATUS_META: Record<
  CampaignActivityStatus,
  { label: string; tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral' }
> = {
  planned: { label: 'برنامه‌ریزی‌شده', tone: 'info' },
  in_progress: { label: 'در حال اجرا', tone: 'warning' },
  completed: { label: 'تکمیل‌شده', tone: 'success' },
  cancelled: { label: 'لغوشده', tone: 'danger' },
  blocked: { label: 'مسدود (وابسته)', tone: 'danger' },
};

export const CampaignsDashboardWidget: React.FC = () => {
  const { activeWorkspace } = useTadbir();
  const {
    repo,
    wsCampaigns,
    wsCampaignGoals,
    wsCampaignActivities,
    wsCampaignResourceLinks,
    wsCampaignMetricObservations,
  } = useEngagement();

  const activeCampaigns = useMemo(
    () => wsCampaigns.filter((c) => c.status === 'active'),
    [wsCampaigns]
  );

  // Show active campaigns first; if none are currently active, showcase planned campaigns so the widget stays informative.
  const featuredCampaigns = useMemo(() => {
    if (activeCampaigns.length > 0) return activeCampaigns.slice(0, 3);
    return wsCampaigns.filter((c) => c.status === 'planned').slice(0, 2);
  }, [activeCampaigns, wsCampaigns]);

  const campaignCards = useMemo(() => {
    return featuredCampaigns.map((campaign) => {
      const metrics = computeCampaignDerivedMetrics({ campaign, repo });
      const goals = wsCampaignGoals.filter((g) => g.campaignId === campaign.id);
      const linksCount = wsCampaignResourceLinks.filter((l) => l.campaignId === campaign.id).length;

      const evaluatedGoals = goals.map((goal) => {
        const evalRes = computeGoalActualValue({
          goal,
          derivedMetrics: metrics,
          observations: wsCampaignMetricObservations,
        });
        const actual = evalRes.actualValue ?? 0;
        const pct =
          goal.targetValue > 0 ? Math.min(100, Math.round((actual / goal.targetValue) * 100)) : 0;
        return {
          goal,
          actual,
          percent: pct,
          isDerived: goal.measurementSource === 'auto_linked',
        };
      });

      const averageGoalPercent =
        evaluatedGoals.length > 0
          ? Math.round(
              evaluatedGoals.reduce((sum, item) => sum + item.percent, 0) / evaluatedGoals.length
            )
          : 0;

      return {
        campaign,
        metrics,
        linksCount,
        evaluatedGoals,
        averageGoalPercent,
      };
    });
  }, [featuredCampaigns, repo, wsCampaignGoals, wsCampaignResourceLinks, wsCampaignMetricObservations]);

  const recentActivities = useMemo(() => {
    const campaignMap = new Map(wsCampaigns.map((c) => [c.id, c]));
    return [...wsCampaignActivities]
      .sort((a, b) => {
        const dateA = a.completedAt || a.scheduledAt || a.createdAt;
        const dateB = b.completedAt || b.scheduledAt || b.createdAt;
        return dateB.localeCompare(dateA);
      })
      .slice(0, 5)
      .map((activity) => ({
        activity,
        campaign: campaignMap.get(activity.campaignId),
      }));
  }, [wsCampaignActivities, wsCampaigns]);

  const overallGoalAvg = useMemo(() => {
    if (campaignCards.length === 0) return 0;
    return Math.round(
      campaignCards.reduce((sum, card) => sum + card.averageGoalPercent, 0) / campaignCards.length
    );
  }, [campaignCards]);

  return (
    <section
      aria-label="ویجت وضعیت کمپین‌های فعال و اهداف"
      className="woodsy-card p-5 space-y-5"
    >
      {/* Widget Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E6ECF8] dark:border-slate-800">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-2xl bg-[#FFF1F2] dark:bg-rose-500/18 text-[#E11D48] dark:text-rose-300 flex items-center justify-center shrink-0">
            <Megaphone className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-[15.5px] font-bold text-[#0F172A] dark:text-white">
                پایش زنده کمپین‌ها و پیشرفت اهداف
              </h2>
              <OceanStatusBadge
                tone={activeCampaigns.length > 0 ? 'success' : 'info'}
                label={`${toPersianDigits(activeCampaigns.length)} کمپین فعال از ${toPersianDigits(wsCampaigns.length)}`}
              />
            </div>
            <p className="text-[12px] text-[#64748B] dark:text-slate-400 mt-0.5">
              خلاصه کمپین‌های فعال، درصد تحقق اهداف و آخرین فعالیت‌های اجرایی فضای کاری «{activeWorkspace.name}»
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {campaignCards.length > 0 && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--tadbir-glass-subtle)] border border-[#DCE5F5] dark:border-slate-700/70 text-[12px]">
              <Target className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400" />
              <span className="text-[#64748B] dark:text-slate-400">میانگین تحقق اهداف:</span>
              <strong className="text-[#0F172A] dark:text-white tabular-nums">
                {toPersianDigits(overallGoalAvg)}٪
              </strong>
            </div>
          )}
          <Link
            to="/campaigns"
            className="ocean-btn-secondary inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12.5px] font-semibold"
          >
            <span>مدیریت کمپین‌ها</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Main 2-Column Bento Body */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Active Campaigns & Goal Progress */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between text-[12.5px]">
            <span className="font-bold text-[#0F172A] dark:text-slate-100 inline-flex items-center gap-1.5">
              <Target className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              <span>
                {activeCampaigns.length > 0
                  ? 'کمپین‌های فعال و درصد تحقق اهداف'
                  : 'کمپین‌های برنامه‌ریزی‌شده پیش‌رو'}
              </span>
            </span>
            <span className="text-[11.5px] text-[#64748B] dark:text-slate-400 tabular-nums">
              محاسبه زنده از رکوردهای متصل
            </span>
          </div>

          {campaignCards.length === 0 ? (
            <div className="ocean-panel p-5 text-center space-y-2">
              <p className="text-[13px] font-semibold text-[#0F172A] dark:text-white">
                هنوز کمپین فعال یا برنامه‌ریزی‌شده‌ای در این فضای کاری ثبت نشده است
              </p>
              <p className="text-[12px] text-[#64748B] dark:text-slate-400">
                از بخش مدیریت کمپین‌ها می‌توانید کمپین جدید یا کمپین مبتنی بر قالب ایجاد کنید.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {campaignCards.map(
                ({ campaign, metrics, linksCount, evaluatedGoals, averageGoalPercent }) => {
                  const statusMeta = CAMPAIGN_STATUS_META[campaign.status];
                  return (
                    <div
                      key={campaign.id}
                      className="ocean-panel p-4 space-y-3.5 transition-colors hover:border-[#BFD3F6] dark:hover:border-blue-500/40"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <OceanStatusBadge tone={statusMeta.tone} label={statusMeta.label} />
                            <span
                              dir="ltr"
                              className="text-[11px] font-mono text-[#64748B] dark:text-slate-400"
                            >
                              {campaign.code}
                            </span>
                            <span className="text-[11px] text-[#64748B] dark:text-slate-400 inline-flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {toPersianDigits(metrics.uniqueAttributedParticipants)} شرکت‌کننده یکتا
                            </span>
                          </div>
                          <Link
                            to="/campaigns"
                            className="block text-[14px] font-bold text-[#0F172A] dark:text-white hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors truncate"
                          >
                            {campaign.name}
                          </Link>
                        </div>

                        <div className="text-left shrink-0">
                          <p className="text-[18px] font-extrabold text-[#2563EB] dark:text-blue-400 tabular-nums leading-none">
                            {toPersianDigits(averageGoalPercent)}٪
                          </p>
                          <p className="text-[10.5px] text-[#64748B] dark:text-slate-400 mt-1">
                            تحقق اهداف
                          </p>
                        </div>
                      </div>

                      {/* Goal Progress Bars */}
                      {evaluatedGoals.length > 0 ? (
                        <div className="space-y-2.5 pt-2 border-t border-[#E6ECF8] dark:border-slate-800/80">
                          {evaluatedGoals.slice(0, 3).map(({ goal, actual, percent, isDerived }) => (
                            <div key={goal.id} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[12px]">
                                <span className="text-[#334155] dark:text-slate-200 font-medium truncate">
                                  {goal.name}
                                  <span className="text-[10.5px] text-[#64748B] dark:text-slate-400 mr-1.5">
                                    ({isDerived ? 'خودکار' : 'دستی'})
                                  </span>
                                </span>
                                <span className="tabular-nums shrink-0 text-[11.5px] text-[#475569] dark:text-slate-300">
                                  <strong className="text-[#0F172A] dark:text-white">
                                    {toPersianDigits(actual)}
                                  </strong>{' '}
                                  / {toPersianDigits(goal.targetValue)} {goal.unit} ·{' '}
                                  <span className="font-bold text-[#2563EB] dark:text-blue-400">
                                    {toPersianDigits(percent)}٪
                                  </span>
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[#DCE5F5] dark:bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                    percent >= 100
                                      ? 'bg-emerald-500'
                                      : percent >= 50
                                        ? 'bg-[#2563EB]'
                                        : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11.5px] text-[#64748B] dark:text-slate-400 pt-1">
                          هدفی برای این کمپین ثبت نشده است.
                        </p>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-slate-400 pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
                            <span>{campaign.startAt}</span>
                            <span>→</span>
                            <span>{campaign.endAt}</span>
                          </span>
                        </span>
                        <span className="tabular-nums">
                          {toPersianDigits(linksCount)} ماژول متصل · پیشرفت فعالیت‌ها:{' '}
                          {toPersianDigits(metrics.activityCompletionPercent)}٪
                        </span>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </div>

        {/* Recent Campaign Activities */}
        <div className="xl:col-span-5 flex flex-col">
          <div className="flex items-center justify-between text-[12.5px] mb-3">
            <span className="font-bold text-[#0F172A] dark:text-slate-100 inline-flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              <span>آخرین فعالیت‌های کمپین‌ها</span>
            </span>
            <span className="text-[11.5px] text-[#64748B] dark:text-slate-400 tabular-nums">
              {toPersianDigits(wsCampaignActivities.length)} فعالیت ثبت‌شده
            </span>
          </div>

          <div className="ocean-panel p-3.5 flex-1 space-y-2.5">
            {recentActivities.length === 0 ? (
              <div className="py-8 text-center text-[12.5px] text-[#64748B] dark:text-slate-400">
                فعالیت اجرایی ثبت‌شده‌ای برای کمپین‌های این فضا وجود ندارد.
              </div>
            ) : (
              recentActivities.map(({ activity, campaign }) => {
                const stMeta = ACTIVITY_STATUS_META[activity.status];
                const isDone = activity.status === 'completed';
                return (
                  <div
                    key={activity.id}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[var(--tadbir-glass-surface)] border border-[#E6ECF8] dark:border-slate-800/80"
                  >
                    <span
                      className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                          : 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[12.5px] font-semibold text-[#0F172A] dark:text-white leading-snug line-clamp-1">
                          {activity.title}
                        </p>
                        <OceanStatusBadge tone={stMeta.tone} label={stMeta.label} />
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                        کمپین: {campaign?.name ?? 'کمپین حذف‌شده'}
                      </p>
                      <div className="flex items-center justify-between text-[10.5px] text-[#64748B] dark:text-slate-400">
                        <span>مسئول: {activity.assignedUserName}</span>
                        <span dir="ltr" className="tabular-nums">
                          {activity.completedAt || activity.scheduledAt || activity.createdAt}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
