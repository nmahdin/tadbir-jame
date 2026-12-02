import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar as CalendarIcon } from 'lucide-react';
import { PageHeader } from '../../../shared/ocean-ui/OceanPrimitives';
import type { CalMtgSimulatedRole } from '../engine';

export const MeetingsNavHeader: React.FC<{
  title: string;
  subtitle: string;
  simulatedRole?: CalMtgSimulatedRole;
  onChangeRole?: (role: CalMtgSimulatedRole) => void;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => {
  return (
    <div className="no-print">
      <PageHeader
        eyebrow="سامانه تخصصی مدیریت جلسات و مصوبات"
        title={title}
        subtitle={subtitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/calendar"
              className="h-9 px-3 rounded-[10px] border border-[var(--ocean-border)] bg-white dark:bg-[var(--tadbir-surface)] text-[12.5px] font-medium text-[var(--ocean-ink-secondary)] hover:text-[#2563EB] inline-flex items-center gap-1.5 transition-colors"
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>تقویم و منابع</span>
            </Link>
            {actions}
          </div>
        }
      />
    </div>
  );
};
