import React from 'react';
import { OceanEmptyState } from './OceanOverlays';

export interface OceanColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: 'start' | 'center' | 'end';
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface OceanTableProps<T> {
  data: T[];
  columns: OceanColumn<T>[];
  keyExtractor: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  className?: string;
}

const ALIGN_CLASS: Record<NonNullable<OceanColumn<unknown>['align']>, string> = {
  start: 'text-right',
  center: 'text-center',
  end: 'text-left',
};

export function OceanTable<T>({
  data,
  columns,
  keyExtractor,
  onRowClick,
  emptyTitle = 'موردی برای نمایش یافت نشد',
  emptyDescription = 'فیلترهای جستجو را تغییر دهید یا رکورد جدیدی ثبت کنید.',
  emptyAction,
  className = '',
}: OceanTableProps<T>) {
  if (data.length === 0) {
    return (
      <OceanEmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div
      className={`rounded-[16px] border border-[var(--tadbir-border)] bg-[var(--tadbir-surface)] overflow-hidden shadow-xs ${className}`}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] border-collapse">
          <thead>
            <tr className="bg-[var(--tadbir-surface-subtle)]/75 border-b border-[var(--tadbir-border)] text-[11.5px] font-semibold text-[var(--tadbir-text-muted)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`py-3 px-4 whitespace-nowrap ${ALIGN_CLASS[col.align ?? 'start']} ${
                    col.headerClassName ?? ''
                  }`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--tadbir-border-subtle)]">
            {data.map((row, idx) => (
              <tr
                key={keyExtractor(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors duration-120 hover:bg-[var(--tadbir-surface-hover)]/70 ${
                  onRowClick ? 'cursor-pointer' : ''
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`py-3 px-4 align-middle ${ALIGN_CLASS[col.align ?? 'start']} ${
                      col.cellClassName ?? ''
                    }`}
                  >
                    {col.render(row, idx)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
