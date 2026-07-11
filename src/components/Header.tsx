import { Button, Tooltip } from 'tdesign-react';
import { MenuFoldIcon, MenuUnfoldIcon, DashboardIcon, TranslateIcon } from 'tdesign-icons-react';
import { APP_CONFIG, INTENT_CONFIG } from '../config';
import { Session } from '../types';

interface HeaderProps {
  sidebarOpen: boolean;
  currentSession: Session | undefined;
  onToggleSidebar: () => void;
  onOpenAdmin?: () => void;
  locale?: 'zh' | 'en';
  onLocaleChange?: (locale: 'zh' | 'en') => void;
}

export function Header({
  sidebarOpen,
  currentSession,
  onToggleSidebar,
  onOpenAdmin,
  locale = 'zh',
  onLocaleChange,
}: HeaderProps) {
  const intentInfo = currentSession?.intent ? INTENT_CONFIG[currentSession.intent as string] : null;

  return (
    <header
      className="h-14 flex justify-between items-center px-3 sm:px-4 flex-shrink-0"
      style={{
        backgroundColor: 'rgba(250, 246, 238, 0.95)',
        borderBottom: '1px solid var(--jn-border)',
        backdropFilter: 'blur(12px)',
        position: 'relative',
        zIndex: 10,
      }}
    >
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <Button
          variant="text"
          shape="circle"
          icon={sidebarOpen ? <MenuFoldIcon /> : <MenuUnfoldIcon />}
          onClick={onToggleSidebar}
          style={{
            minWidth: '40px', minHeight: '40px',
            color: 'var(--jn-text)',
          }}
        />
        <h1
          className="text-base font-bold truncate jn-hide-mobile"
          style={{ color: 'var(--jn-text)' }}
        >
          {currentSession?.title || APP_CONFIG.name}
        </h1>
        {/* 移动端显示短标题 */}
        <span className="sm:hidden text-sm font-bold truncate" style={{ color: 'var(--jn-text)' }}>
          {currentSession?.title || (locale === 'zh' ? '文化济宁' : 'Cultural Jining')}
        </span>
        {intentInfo && (
          <span
            className="jn-tag jn-hide-mobile"
            style={{ background: intentInfo.bg, color: intentInfo.color, borderColor: `${intentInfo.color}20` }}
          >
            {intentInfo.icon} {intentInfo.label}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
        {/* 语言切换 */}
        <div className="lang-switcher">
          <button
            className={locale === 'zh' ? 'active' : ''}
            onClick={() => onLocaleChange?.('zh')}
            aria-label="中文"
          >
            中
          </button>
          <button
            className={locale === 'en' ? 'active' : ''}
            onClick={() => onLocaleChange?.('en')}
            aria-label="English"
          >
            EN
          </button>
        </div>

        {onOpenAdmin && (
          <Tooltip content={locale === 'zh' ? '管理后台' : 'Dashboard'}>
            <Button
              variant="text"
              shape="circle"
              onClick={onOpenAdmin}
              style={{
                minWidth: '40px', minHeight: '40px',
                color: 'var(--jn-text)',
              }}
            >
              <DashboardIcon />
            </Button>
          </Tooltip>
        )}
      </div>
    </header>
  );
}
