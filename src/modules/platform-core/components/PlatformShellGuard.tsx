import React from 'react';
import { Link } from 'react-router-dom';
import { useTadbir } from '../../../core/context/TadbirContext';
import { hasVerifiedPermission } from '../../../core/logic/platformRules';
import { PageSurface } from '../../../shared/ocean-ui/OceanPrimitives';
import { OceanForbiddenState } from '../../../shared/ocean-ui/OceanOverlays';
import { Button } from '../../../components/ui/Button';

interface PlatformShellGuardProps {
  requiredPermission?: string;
  children: React.ReactNode;
}

export const PlatformShellGuard: React.FC<PlatformShellGuardProps> = ({
  requiredPermission = 'platform.overview.view',
  children,
}) => {
  const { user, activeWorkspace, switchEnvironment } = useTadbir();

  const hasAccess = hasVerifiedPermission(
    user.platformPermissions,
    'platform',
    requiredPermission
  );

  if (hasAccess) {
    return <>{children}</>;
  }

  return (
    <PageSurface>
      <div className="max-w-3xl mx-auto py-6 space-y-4">
        <OceanForbiddenState
          title="دسترسی به کنسول مدیریت پلتفرم مجاز نیست"
          description="مجوز تأییدشده برای ورود به این بخش از مدیریت پلتفرم در حساب کاربری فعلی شما ثبت نشده است."
          action={
            <Link
              to="/"
              onClick={() =>
                switchEnvironment({
                  targetShell: 'workspace',
                  targetWorkspaceId: activeWorkspace.id,
                })
              }
            >
              <Button variant="primary">بازگشت به فضای کاری فعال</Button>
            </Link>
          }
        />
      </div>
    </PageSurface>
  );
};
