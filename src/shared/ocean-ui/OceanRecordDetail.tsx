import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileQuestion, Info, Lock, ServerOff } from 'lucide-react';
import { toPersianDigits } from '../../core/logic/platformRules';
import {
  OceanButton,
  OceanPanel,
  OceanSegmentedTabs,
  OceanStatusBadge,
  PageHeader,
  PageSurface,
  type OceanStatusTone,
} from './OceanPrimitives';
import { OceanForbiddenState, OceanSkeleton } from './OceanOverlays';
import {
  OceanKpiStrip,
  OceanRowActionsMenu,
  type OceanKpiItem,
  type OceanRowActionItem,
} from './OceanPresentationPrimitives';
import { ErrorBanner } from '../../components/ui/StateViews';

export type OceanRecordDetailStatus =
  | 'loading'
  | 'ready'
  | 'not_found'
  | 'restricted'
  | 'error'
  | 'unavailable';

export interface OceanRecordMetaItem {
  id?: string;
  label: string;
  value?: React.ReactNode;
  emptyText?: string;
  dir?: 'rtl' | 'ltr';
  mono?: boolean;
  tabular?: boolean;
  spanFull?: boolean;
}

export const OceanRecordMetaGrid: React.FC<{
  items: readonly OceanRecordMetaItem[];
  columns?: 2 | 3;
}> = ({ items, columns = 3 }) => (
  <dl
    className={`grid grid-cols-1 sm:grid-cols-2 ${
      columns === 3 ? 'lg:grid-cols-3' : ''
    } gap-x-6 gap-y-4`}
  >
    {items.map((item, idx) => {
      const hasVal =
        item.value !== undefined &&
        item.value !== null &&
        item.value !== '';
      return (
        <div
          key={item.id ?? `${item.label}-${idx}`}
          className={`min-w-0 space-y-1 ${item.spanFull ? 'sm:col-span-2 lg:col-span-3' : ''}`}
        >
          <dt className="text-[11.5px] font-medium text-[var(--tadbir-text-muted)]">
            {item.label}
          </dt>
          <dd
            dir={item.dir}
            className={`text-[13.5px] font-medium break-words ${
              hasVal ? 'text-[var(--tadbir-text-primary)]' : 'text-[var(--tadbir-text-muted)]'
            } ${item.mono ? 'font-mono text-[13px]' : ''} ${
              item.tabular ? 'tabular-nums' : ''
            } ${item.dir === 'ltr' ? 'text-right' : ''}`}
          >
            {hasVal ? item.value : item.emptyText ?? 'ثبت‌نشده'}
          </dd>
        </div>
      );
    })}
  </dl>
);

export interface OceanRelatedRecordLinkItem {
  id: string;
  title: string;
  subtitle?: string;
  status?: { tone: OceanStatusTone; label: string };
  to?: string;
  onOpen?: () => void;
}

export const OceanRelatedRecordsPanel: React.FC<{
  title: string;
  subtitle?: string;
  items: readonly OceanRelatedRecordLinkItem[];
  emptyText?: string;
  restricted?: boolean;
  restrictedMessage?: string;
  action?: React.ReactNode;
}> = ({
  title,
  subtitle,
  items,
  emptyText = 'مورد مرتبطی در این پرونده ثبت نشده است.',
  restricted = false,
  restrictedMessage = 'دسترسی مشاهده اقلام مرتبط برای نقش فعلی مجاز نیست.',
  action,
}) => (
  <OceanPanel title={title} subtitle={subtitle} actions={action}>
    {restricted ? (
      <div className="rounded-[12px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface-subtle)] px-3.5 py-3 text-[12.5px] text-[var(--tadbir-text-muted)] flex items-center gap-2">
        <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{restrictedMessage}</span>
      </div>
    ) : items.length === 0 ? (
      <p className="text-[12.5px] text-[var(--tadbir-text-muted)] py-2">{emptyText}</p>
    ) : (
      <ul className="divide-y divide-[var(--tadbir-border-subtle)]">
        {items.map((item) => (
          <li key={item.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              {item.to ? (
                <Link
                  to={item.to}
                  className="text-[13px] font-semibold text-[var(--tadbir-primary-text)] hover:underline underline-offset-4 block truncate"
                >
                  {item.title}
                </Link>
              ) : item.onOpen ? (
                <button
                  type="button"
                  onClick={item.onOpen}
                  className="text-[13px] font-semibold text-[var(--tadbir-primary-text)] hover:underline underline-offset-4 text-right block truncate cursor-pointer"
                >
                  {item.title}
                </button>
              ) : (
                <p className="text-[13px] font-semibold text-[var(--tadbir-text-primary)] truncate">
                  {item.title}
                </p>
              )}
              {item.subtitle && (
                <p className="text-[11.5px] text-[var(--tadbir-text-muted)] truncate">
                  {item.subtitle}
                </p>
              )}
            </div>
            {item.status && (
              <OceanStatusBadge tone={item.status.tone} label={item.status.label} />
            )}
          </li>
        ))}
      </ul>
    )}
  </OceanPanel>
);

export interface OceanRecordDetailPageShellProps {
  status: OceanRecordDetailStatus;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  recordCode?: string;
  statusBadge?: { tone: OceanStatusTone; label: string };
  backTo?: string;
  backLabel?: string;
  onBack?: () => void;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  overflowActions?: OceanRowActionItem[];
  summaryStrip?: OceanKpiItem[];
  tabs?: Array<{ id: string; label: string; count?: number }>;
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  readOnly?: boolean;
  readOnlyMessage?: string;
  notFoundTitle?: string;
  notFoundDescription?: string;
  restrictedTitle?: string;
  restrictedDescription?: string;
  restrictedPermissionKey?: string;
  errorMessage?: string;
  onRetry?: () => void;
  topBanner?: React.ReactNode;
  children?: React.ReactNode;
}

export const OceanRecordDetailPageShell: React.FC<OceanRecordDetailPageShellProps> = ({
  status,
  eyebrow,
  title,
  subtitle,
  recordCode,
  statusBadge,
  backTo,
  backLabel = 'بازگشت به فهرست',
  onBack,
  primaryAction,
  secondaryActions,
  overflowActions = [],
  summaryStrip = [],
  tabs,
  activeTab,
  onTabChange,
  readOnly = false,
  readOnlyMessage = 'این پرونده در حالت فقط‌خواندنی نمایش داده می‌شود؛ امکان ویرایش برای وضعیت یا نقش فعلی غیرفعال است.',
  notFoundTitle = 'پرونده یا رکورد مورد نظر یافت نشد',
  notFoundDescription = 'ممکن است این رکورد در فضای کاری فعلی وجود نداشته باشد، حذف شده باشد یا با پرونده دیگری ادغام شده باشد.',
  restrictedTitle,
  restrictedDescription,
  restrictedPermissionKey,
  errorMessage,
  onRetry,
  topBanner,
  children,
}) => {
  const headerMeta =
    status === 'ready' && (recordCode || statusBadge) ? (
      <span className="inline-flex flex-wrap items-center gap-2">
        {recordCode && (
          <span
            dir="ltr"
            className="font-mono text-[11.5px] px-2 py-0.5 rounded-[8px] bg-[var(--tadbir-surface-subtle)] border border-[var(--tadbir-border)] text-[var(--tadbir-text-secondary)] tabular-nums"
          >
            {recordCode}
          </span>
        )}
        {statusBadge && <OceanStatusBadge tone={statusBadge.tone} label={statusBadge.label} />}
      </span>
    ) : undefined;

  const headerActions =
    status === 'ready' && (primaryAction || secondaryActions || overflowActions.length > 0) ? (
      <>
        {secondaryActions}
        {primaryAction}
        {overflowActions.length > 0 && (
          <OceanRowActionsMenu label="سایر عملیات پرونده" items={overflowActions} />
        )}
      </>
    ) : undefined;

  const headerTabs =
    status === 'ready' && tabs && tabs.length > 0 && activeTab && onTabChange ? (
      <OceanSegmentedTabs
        tabs={tabs}
        activeId={activeTab}
        onChange={onTabChange}
        ariaLabel="بخش‌های پرونده"
      />
    ) : undefined;

  const fallbackBackButton =
    onBack ? (
      <OceanButton
        variant="secondary"
        size="sm"
        icon={<ArrowRight className="w-3.5 h-3.5" />}
        onClick={onBack}
      >
        {backLabel}
      </OceanButton>
    ) : backTo ? (
      <Link to={backTo}>
        <OceanButton variant="secondary" size="sm" icon={<ArrowRight className="w-3.5 h-3.5" />}>
          {backLabel}
        </OceanButton>
      </Link>
    ) : undefined;

  return (
    <PageSurface className="space-y-5">
      <PageHeader
        eyebrow={eyebrow}
        title={
          status === 'not_found'
            ? notFoundTitle
            : status === 'restricted'
              ? 'محدودیت دسترسی پرونده'
              : title
        }
        subtitle={status === 'ready' ? subtitle : undefined}
        meta={headerMeta}
        backTo={onBack ? undefined : backTo}
        onBack={onBack}
        backLabel={backLabel}
        actions={headerActions}
        tabs={headerTabs}
      />

      {topBanner}

      {status === 'loading' && (
        <OceanPanel>
          <OceanSkeleton rows={5} />
        </OceanPanel>
      )}

      {status === 'restricted' && (
        <OceanForbiddenState
          title={restrictedTitle}
          description={restrictedDescription}
          permissionKey={restrictedPermissionKey}
          action={fallbackBackButton}
        />
      )}

      {status === 'not_found' && (
        <div className="rounded-[22px] border border-[var(--ocean-border)] bg-[var(--ocean-panel)] px-6 py-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--ocean-surface)] border border-[var(--ocean-border)] text-[var(--tadbir-text-muted)] flex items-center justify-center mx-auto">
            <FileQuestion className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-[15.5px] font-bold text-[var(--tadbir-text-primary)]">
            {notFoundTitle}
          </h2>
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] max-w-lg mx-auto leading-relaxed">
            {notFoundDescription}
          </p>
          {fallbackBackButton && <div className="pt-1">{fallbackBackButton}</div>}
        </div>
      )}

      {status === 'error' && (
        <ErrorBanner
          title="خطا در دریافت اطلاعات پرونده"
          message={errorMessage ?? 'دریافت جزئیات پرونده با خطا مواجه شد. لطفاً دوباره تلاش کنید.'}
          onRetry={onRetry}
        />
      )}

      {status === 'unavailable' && (
        <div className="rounded-[20px] border border-[var(--tadbir-warning-border)] bg-[var(--tadbir-warning-bg)] px-6 py-8 text-center space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-[var(--tadbir-surface)] border border-[var(--tadbir-warning-border)] text-[var(--tadbir-warning-icon)] flex items-center justify-center mx-auto">
            <ServerOff className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-[14.5px] font-bold text-[var(--tadbir-text-primary)]">
            سرویس پرونده موقتاً در دسترس نیست
          </h2>
          <p className="text-[12.5px] text-[var(--tadbir-text-secondary)] max-w-md mx-auto">
            داده‌های این پرونده هم‌اکنون در دسترس نیستند؛ کمی بعد دوباره بررسی کنید.
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            {onRetry && (
              <OceanButton variant="secondary" size="sm" onClick={onRetry}>
                تلاش مجدد
              </OceanButton>
            )}
            {fallbackBackButton}
          </div>
        </div>
      )}

      {status === 'ready' && (
        <>
          {readOnly && (
            <div
              role="status"
              className="rounded-[14px] border border-[var(--tadbir-info-border)] bg-[var(--tadbir-info-bg)] px-4 py-2.5 text-[12.5px] text-[var(--tadbir-info-fg)] flex items-center gap-2"
            >
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{readOnlyMessage}</span>
            </div>
          )}

          {summaryStrip.length > 0 && (
            <OceanKpiStrip
              items={summaryStrip}
              columnsClassName={
                summaryStrip.length <= 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : summaryStrip.length === 3
                    ? 'grid-cols-1 sm:grid-cols-3'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              }
            />
          )}

          {children}
        </>
      )}
    </PageSurface>
  );
};

export function formatRecordCountBadge(count: number): string {
  return `${toPersianDigits(count)} مورد`;
}
