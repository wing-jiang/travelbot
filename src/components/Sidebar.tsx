import { Button } from 'tdesign-react';
import { AddIcon, DeleteIcon, DashboardIcon } from 'tdesign-icons-react';
import { APP_CONFIG } from '../config';
import { Session } from '../types';

interface SidebarProps {
  sessions: Session[];
  currentSessionId: string | null;
  sidebarOpen: boolean;
  onNewChat: () => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onOpenAdmin: () => void;
  locale?: 'zh' | 'en';
}

const i18n = {
  zh: {
    csService: '文旅客服',
    newChat: '新对话',
    noSessions: '暂无对话记录',
    adminPanel: '管理后台',
  },
  en: {
    csService: 'CS Service',
    newChat: 'New Chat',
    noSessions: 'No conversations yet',
    adminPanel: 'Dashboard',
  },
};

export function Sidebar({
  sessions, currentSessionId, sidebarOpen,
  onNewChat, onSelectSession, onDeleteSession, onOpenAdmin,
  locale = 'zh',
}: SidebarProps) {
  const t = i18n[locale];

  return (
    <>
      {/* 移动端遮罩 */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'show' : ''}`}
        onClick={onNewChat} // 点击遮罩关闭侧边栏（复用toggle逻辑）
        style={{ touchAction: 'manipulation' }}
      />
      <aside
        className={`flex flex-col flex-shrink-0 transition-all duration-300 overflow-hidden jn-sidebar ${sidebarOpen ? 'open' : ''}`}
        style={{ width: sidebarOpen ? 260 : 0 }}
      >
        {/* Logo - 印章风格 */}
        <div className="h-14 px-4 flex items-center flex-shrink-0 gap-2 border-b" style={{ borderColor: 'var(--jn-border)' }}>
          <div className="jn-seal jn-seal-md">{APP_CONFIG.nameInitial}</div>
          <div>
            <div className="text-base font-bold" style={{ color: 'var(--jn-text)' }}>
              {APP_CONFIG.name}
            </div>
            <div className="text-xs" style={{ color: 'var(--jn-text-light)' }}>
              {t.csService}
            </div>
          </div>
        </div>

        {/* 新对话 */}
        <div className="p-3">
          <Button
            icon={<AddIcon />}
            onClick={onNewChat}
            block
            variant="outline"
            style={{
              minHeight: '44px', // 触摸友好
              borderRadius: '10px',
              fontWeight: 600,
            }}
          >
            {t.newChat}
          </Button>
        </div>

        {/* 会话列表 */}
        <div className="flex-1 overflow-y-auto px-2 space-y-1" style={{ WebkitOverflowScrolling: 'touch' }}>
          {sessions.length === 0 && (
            <div className="text-center py-8 text-sm" style={{ color: 'var(--jn-text-light)' }}>
              {t.noSessions}
            </div>
          )}
          {sessions.map(session => (
            <div
              key={session.id}
              className={`flex items-center gap-2 px-3 py-3 rounded-lg cursor-pointer transition-colors duration-200 group ${
                session.id === currentSessionId ? 'active-session' : ''
              }`}
              style={{
                backgroundColor: session.id === currentSessionId ? 'var(--jn-red-light)' : 'transparent',
                minHeight: '48px', // 触摸友好
                // 移动端触摸反馈
                WebkitTapHighlightColor: session.id === currentSessionId ? 'transparent' : 'rgba(200,22,29,0.1)',
              }}
              onClick={() => {
                onSelectSession(session.id);
                // 移动端选择后自动关闭侧边栏
                if (window.innerWidth <= 1024 && window.toggleMobileSidebar) {
                  window.toggleMobileSidebar();
                }
              }}
              onMouseEnter={(e) => {
                if (session.id !== currentSessionId) e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.03)';
              }}
              onMouseLeave={(e) => {
                if (session.id !== currentSessionId) e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <span className="flex-1 truncate text-sm" style={{
                color: session.id === currentSessionId ? 'var(--jn-red)' : 'var(--jn-text-secondary)',
                fontWeight: session.id === currentSessionId ? 600 : 400,
              }}>
                {session.title}
              </span>
              <Button
                className="opacity-0 group-hover:opacity-100 transition-opacity"
                variant="text" shape="circle" size="small"
                icon={<DeleteIcon />}
                onClick={(e: any) => { e.stopPropagation(); onDeleteSession(session.id); }}
                style={{ minWidth: '32px', minHeight: '32px' }}
              />
            </div>
          ))}
        </div>

        {/* 管理后台 */}
        <div className="p-3 border-t" style={{ borderColor: 'var(--jn-border)' }}>
          <Button
            icon={<DashboardIcon />}
            onClick={onOpenAdmin}
            block
            variant="text"
            style={{
              minHeight: '44px',
              justifyContent: 'flex-start',
            }}
          >
            {t.adminPanel}
          </Button>
        </div>
      </aside>
    </>
  );
}

// 扩展Window类型用于全局回调
declare global {
  interface Window {
    toggleMobileSidebar?: () => void;
  }
}
