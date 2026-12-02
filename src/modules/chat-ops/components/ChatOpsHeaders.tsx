import React from 'react';
import { ClipboardList, MessageSquare } from 'lucide-react';
import { PageHeader } from '../../../components/layout/PageHeader';

type DomainMode = 'chat' | 'operational-records';

interface ChatOpsHeaderProps {
  domain: DomainMode;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}

/**
 * Unified module header for Chat and Operational Records.
 * Sub-route navigation lives exclusively in ModuleLocalSidebar to avoid duplicate horizontal bars.
 */
export const ChatOpsHeader: React.FC<ChatOpsHeaderProps> = ({ domain, title, subtitle, actions }) => {
  const isChat = domain === 'chat';
  return (
    <div className="mb-5">
      <PageHeader
        eyebrow={isChat ? 'گفتگو و پیام‌رسان تیمی فضای کاری' : 'دفتر ثبت و پرونده‌های عملیاتی فضای کاری'}
        title={title}
        subtitle={subtitle}
        icon={isChat ? <MessageSquare className="w-5 h-5" /> : <ClipboardList className="w-5 h-5" />}
        actions={actions}
      />
    </div>
  );
};
