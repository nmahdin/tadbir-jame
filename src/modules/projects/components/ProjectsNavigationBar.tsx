/* ==================== TADBIR Comprehensive — Projects & Tasks Specialist Top Bar ==================== */

import React, { useEffect, useState } from 'react';
import { Clock, Square } from 'lucide-react';
import { OceanButton } from '../../../shared/ocean-ui/OceanPrimitives';
import type { PmActiveTimer } from '../types';
import type { PmSimulatedActorRole } from '../useProjects';

interface ProjectsNavigationBarProps {
  activeTimers: PmActiveTimer[];
  onStopTimer: (timerId: string) => void;
  simulatedRole?: PmSimulatedActorRole;
  onChangeRole?: (role: PmSimulatedActorRole) => void;
  workspaceName?: string;
  schemaVersion?: number;
}

export const ProjectsNavigationBar: React.FC<ProjectsNavigationBarProps> = ({
  activeTimers,
  onStopTimer,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (activeTimers.length === 0) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTimers.length]);

  const activeTimer = activeTimers[0] ?? null;
  if (!activeTimer) return null;

  const elapsedSec = Math.max(
    0,
    Math.floor((nowMs - new Date(activeTimer.startedAtIso).getTime()) / 1000)
  );
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="rounded-2xl border border-emerald-300/70 dark:border-emerald-700/60 bg-emerald-50/90 dark:bg-emerald-950/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 text-[12.5px] text-emerald-900 dark:text-emerald-200">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
        <Clock className="w-4 h-4 shrink-0" />
        <span className="font-semibold">زمان‌سنج زنده فعال:</span>
        <span>{activeTimer.taskTitle}</span>
        <span
          className="font-mono font-bold bg-white/80 dark:bg-emerald-900/60 px-2 py-0.5 rounded-lg"
          dir="ltr"
        >
          {mm}:{ss}
        </span>
      </div>
      <OceanButton
        size="sm"
        variant="danger"
        icon={<Square className="w-3.5 h-3.5" />}
        onClick={() => onStopTimer(activeTimer.id)}
      >
        توقف و ثبت زمان (همگام با HRM)
      </OceanButton>
    </div>
  );
};
