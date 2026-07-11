import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Message, PermissionRequest, HandoffInfo } from '../types';
import { ChatMessages } from '../components/ChatMessages';
import { ChatInput } from '../components/ChatInput';
import { APP_CONFIG } from '../config';
import { i18n, type Locale } from '../i18n';

interface ChatPageProps {
  currentSession: any;
  isLoading: boolean;
  inputValue: string;
  permissionRequest: PermissionRequest | null;
  handoffSuggested?: HandoffInfo | null;
  locale?: Locale;
  onSendMessage: (message: string, newChatOptions?: any, onNavigate?: (path: string) => void) => void;
  onStop: () => void;
  onInputChange: (value: string) => void;
  onPermissionAllow: () => void;
  onPermissionDeny: () => void;
}

export function ChatPage({
  currentSession, isLoading, inputValue, permissionRequest,
  handoffSuggested, locale = 'zh', onSendMessage, onStop, onInputChange,
  onPermissionAllow, onPermissionDeny,
}: ChatPageProps) {
  const navigate = useNavigate();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const t = i18n[locale];

  const [showRating, setShowRating] = useState(false);
  const [showHandoff, setShowHandoff] = useState(false);
  const [handoffReason, setHandoffReason] = useState('');
  const [rated, setRated] = useState(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentSession?.messages]);

  useEffect(() => {
    if (currentSession && !isLoading && currentSession.messages.length > 0) {
      const lastMsg = currentSession.messages[currentSession.messages.length - 1];
      if (lastMsg.role === 'assistant' && !lastMsg.isStreaming) {
        if (!rated && !currentSession.handoff_reason) setShowRating(true);
      }
    }
  }, [currentSession?.messages, isLoading]);

  useEffect(() => {
    if (handoffSuggested?.suggested) {
      setShowHandoff(true);
      setHandoffReason(handoffSuggested.reason || t.handoffReason);
    }
  }, [handoffSuggested]);

  const handleSend = useCallback((message: string) => {
    setShowRating(false);
    setShowHandoff(false);
    setRated(false);
    if (!currentSession) {
      onSendMessage(message, {}, (path: string) => navigate(path));
    } else {
      onSendMessage(message);
    }
  }, [currentSession, onSendMessage, navigate]);

  const handleRated = useCallback(() => setRated(true), []);
  const handleHandoff = useCallback(() => { setShowHandoff(false); setShowRating(false); }, []);

  // 语音状态
  const [isListening, setIsListening] = useState(false);

  const showWelcome = !currentSession || currentSession.messages.length === 0;

  // ========== 济宁文旅欢迎页 ==========
  if (showWelcome) {
    const quickActions = t.quickActions;

    return (
      <>
        <div
          className="flex-1 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div className="text-center animate-fade-in-up w-full" style={{ maxWidth: '520px' }}>
            {/* 印章 Logo */}
            <div style={{
              width: '64px',
              height: '64px',
              margin: '0 auto 16px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, var(--jn-red), var(--jn-red-dark))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 20px var(--jn-shadow-hover), inset 0 1px 0 rgba(255,255,255,0.15)',
            }}>
              <span className="welcome-logo-text" style={{
                fontSize: '28px', fontWeight: 800, color: 'white',
                textShadow: '0 1px 2px rgba(0,0,0,0.15)',
              }}>
                {t.logoText}
              </span>
            </div>

            <h1 className="welcome-title" style={{
              fontSize: window.innerWidth <= 480 ? '22px' : '26px',
              fontWeight: 800,
              color: 'var(--jn-text)',
              marginBottom: '4px',
              letterSpacing: '1px',
            }}>
              {t.brandName}
            </h1>
            <p className="welcome-subtitle" style={{
              fontSize: '13px',
              color: 'var(--jn-text-secondary)',
              marginBottom: '4px',
            }}>
              {t.brandSub}
            </p>
            <p style={{
              fontSize: '12px',
              color: 'var(--jn-text-light)',
              marginBottom: window.innerWidth <= 480 ? '20px' : '28px',
            }}>
              {t.brandDesc}
            </p>

            {/* 快捷入口 - 响应式网格 */}
            <div className={`quick-actions-grid ${window.innerWidth <= 480 ? '' : ''}`} style={{
              display: 'grid',
              gridTemplateColumns: window.innerWidth <= 360 ? '1fr' : 'repeat(2, 1fr)',
              gap: window.innerWidth <= 480 ? '8px' : '10px',
              marginBottom: '20px',
            }}>
              {quickActions.map((item, i) => (
                <div
                  key={i}
                  onClick={() => handleSend(item.prompt)}
                  className="quick-action-card animate-slide-up"
                  style={{
                    padding: window.innerWidth <= 480 ? '12px' : '14px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    background: '#FFFFFF',
                    border: '1px solid var(--jn-border)',
                    borderRadius: '12px',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    touchAction: 'manipulation',
                    animationDelay: `${i * 60}ms`,
                    WebkitTapHighlightColor: 'rgba(196,154,74,0.2)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'var(--jn-gold)';
                    e.currentTarget.style.boxShadow = '0 3px 12px var(--jn-shadow-hover)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--jn-border)';
                    e.currentTarget.style.boxShadow = 'none';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <div className="quick-action-icon" style={{ fontSize: window.innerWidth <= 480 ? '20px' : '22px', marginBottom: '4px' }}>
                    {item.icon}
                  </div>
                  <div className="quick-action-label" style={{
                    fontWeight: 700,
                    fontSize: window.innerWidth <= 480 ? '13px' : '14px',
                    color: 'var(--jn-text)',
                    marginBottom: '2px'
                  }}>
                    {item.label}
                  </div>
                  <div className="quick-action-desc" style={{
                    fontSize: window.innerWidth <= 480 ? '10px' : '11px',
                    color: 'var(--jn-text-secondary)'
                  }}>
                    {item.desc}
                  </div>
                </div>
              ))}
            </div>

            {/* 提示 */}
            <div style={{
              padding: window.innerWidth <= 480 ? '8px 12px' : '10px 14px',
              fontSize: window.innerWidth <= 480 ? '11px' : '12px',
              color: 'var(--jn-text-secondary)',
              background: 'var(--jn-gold-light)',
              borderRadius: '10px',
              border: '1px solid rgba(196, 154, 74, 0.2)',
              lineHeight: 1.5,
            }}>
              {t.welcomeHint}
            </div>
          </div>
        </div>

        {/* 输入区 - 移动端固定底部 */}
        <div className={`${window.innerWidth <= 768 ? 'input-area-fixed' : ''}`}>
          <ChatInput
            inputValue={inputValue}
            isLoading={isLoading}
            onSend={handleSend}
            onStop={onStop}
            onChange={onInputChange}
            isListening={isListening}
            onVoiceStart={() => setIsListening(true)}
            onVoiceStop={() => setIsListening(false)}
            locale={locale}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex-1 overflow-y-auto p-4 sm:p-6" style={{ WebkitOverflowScrolling: 'touch' }}>
        <ChatMessages
          messages={currentSession!.messages}
          messagesEndRef={messagesEndRef}
          permissionRequest={permissionRequest}
          onPermissionAllow={onPermissionAllow}
          onPermissionDeny={onPermissionDeny}
          sessionId={currentSession?.id}
          showRating={showRating}
          showHandoff={showHandoff}
          handoffReason={handoffReason}
          onRated={handleRated}
          onHandoff={handleHandoff}
          locale={locale}
        />
      </div>
      <div className={`${window.innerWidth <= 768 ? 'input-area-fixed' : ''}`}>
        <ChatInput
          inputValue={inputValue}
          isLoading={isLoading}
          onSend={handleSend}
          onStop={onStop}
          onChange={onInputChange}
          isListening={isListening}
          onVoiceStart={() => setIsListening(true)}
          onVoiceStop={() => setIsListening(false)}
          locale={locale}
        />
      </div>
    </>
  );
}
