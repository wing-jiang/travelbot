import { useState, useEffect, useCallback } from 'react';
import { Routes, Route, useNavigate, useParams, useLocation } from 'react-router-dom';
import '@tdesign-react/chat/es/style/index.js';

import { useSessions } from './hooks/useSessions';
import { useChat } from './hooks/useChat';
import type { Locale } from './i18n';
import { getLocale, setLocale as saveLocale } from './i18n';

import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ChatPage } from './pages/ChatPage';
import { AdminPage } from './pages/AdminPage';

function App() {
  return (
    <Routes>
      <Route path="/" element={<AppContent />} />
      <Route path="/chat/:sessionId" element={<AppContent />} />
      <Route path="/admin" element={<AppContent />} />
    </Routes>
  );
}

function AppContent() {
  const navigate = useNavigate();
  const { sessionId: urlSessionId } = useParams<{ sessionId: string }>();
  const location = useLocation();
  const isAdminPage = location.pathname === '/admin';

  // 语言状态
  const [locale, setLocaleState] = useState<Locale>('zh');

  // 初始化语言设置
  useEffect(() => {
    const saved = getLocale();
    setLocaleState(saved);
  }, []);

  // 切换语言
  const handleLocaleChange = useCallback((newLocale: Locale) => {
    setLocaleState(newLocale);
    saveLocale(newLocale);
  }, []);

  // 移动端侧边栏状态
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 1024);

  // 监听窗口大小变化自动调整侧边栏
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1024 && !sidebarOpen) {
        setSidebarOpen(true);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [sidebarOpen]);

  // 全局侧边栏切换（供移动端调用）
  const toggleSidebar = useCallback(() => {
    setSidebarOpen(prev => !prev);
  }, []);

  // 暴露全局回调
  useEffect(() => {
    (window as any).toggleMobileSidebar = () => {
      setSidebarOpen(false);
    };
  }, []);

  const {
    sessions, setSessions, currentSessionId, setCurrentSessionId,
    currentSession, fetchSessions, deleteSession, addSession,
    updateSession, updateSessionMessages,
  } = useSessions();

  const {
    isLoading, inputValue, setInputValue, permissionRequest,
    handoffSuggested, sendMessage, handleStop,
    handlePermissionAllow, handlePermissionDeny,
  } = useChat({
    currentSession, currentSessionId,
    selectedModel: 'agnes-2.0-flash',
    getAgent: () => undefined,
    addSession, updateSession, updateSessionMessages,
    updateSessionModel: () => {},
    setCurrentSessionId, setSessions,
  });

  useEffect(() => {
    if (urlSessionId && urlSessionId !== currentSessionId) {
      setCurrentSessionId(urlSessionId);
    } else if (!urlSessionId && !isAdminPage && currentSessionId) {
      setCurrentSessionId(null);
    }
  }, [urlSessionId, isAdminPage, currentSessionId, setCurrentSessionId]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleDeleteSession = useCallback(async (sessionId: string) => {
    const navigateTo = await deleteSession(sessionId);
    if (navigateTo) navigate(navigateTo);
  }, [deleteSession, navigate]);

  const handleNewChat = useCallback(() => {
    setCurrentSessionId(null);
    navigate('/');
    // 移动端新建对话时关闭侧边栏
    if (window.innerWidth <= 1024) setSidebarOpen(false);
  }, [navigate, setCurrentSessionId]);

  const handleSelectSession = useCallback((sessionId: string) => {
    setCurrentSessionId(sessionId);
    navigate(`/chat/${sessionId}`);
  }, [navigate, setCurrentSessionId]);

  const handleOpenAdmin = useCallback(() => navigate('/admin'), [navigate]);

  const handleToggleSidebar = useCallback(() => {
    toggleSidebar();
  }, [toggleSidebar]);

  if (isAdminPage) {
    return (
      <div className="flex h-screen w-screen overflow-hidden">
        <Sidebar
          sessions={sessions}
          currentSessionId={currentSessionId}
          sidebarOpen={sidebarOpen}
          onNewChat={handleNewChat}
          onSelectSession={handleSelectSession}
          onDeleteSession={handleDeleteSession}
          onOpenAdmin={handleOpenAdmin}
          locale={locale}
        />
        <main className="flex-1 flex flex-col min-w-0">
          <Header
            sidebarOpen={sidebarOpen}
            currentSession={undefined}
            onToggleSidebar={handleToggleSidebar}
            onOpenAdmin={handleOpenAdmin}
            locale={locale}
            onLocaleChange={handleLocaleChange}
          />
          <AdminPage locale={locale} />
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        sidebarOpen={sidebarOpen}
        onNewChat={handleNewChat}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onOpenAdmin={handleOpenAdmin}
        locale={locale}
      />
      <main className="flex-1 flex flex-col min-w-0">
        <Header
          sidebarOpen={sidebarOpen}
          currentSession={currentSession}
          onToggleSidebar={handleToggleSidebar}
          onOpenAdmin={handleOpenAdmin}
          locale={locale}
          onLocaleChange={handleLocaleChange}
        />
        <ChatPage
          currentSession={currentSession}
          isLoading={isLoading}
          inputValue={inputValue}
          permissionRequest={permissionRequest}
          handoffSuggested={handoffSuggested}
          locale={locale}
          onSendMessage={sendMessage}
          onStop={handleStop}
          onInputChange={setInputValue}
          onPermissionAllow={handlePermissionAllow}
          onPermissionDeny={handlePermissionDeny}
        />
      </main>
    </div>
  );
}

export default App;
