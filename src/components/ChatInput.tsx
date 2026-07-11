import { useRef, useCallback, useState, useEffect } from 'react';
import { ChatSender } from '@tdesign-react/chat';

interface ChatInputProps {
  inputValue: string;
  isLoading: boolean;
  onSend: (message: string) => void;
  onStop: () => void;
  onChange: (value: string) => void;
  onVoiceStart?: () => void;
  onVoiceStop?: () => void;
  isListening?: boolean;
  locale?: 'zh' | 'en';
}

export function ChatInput({
  inputValue,
  isLoading,
  onSend,
  onStop,
  onChange,
  onVoiceStart,
  onVoiceStop,
  isListening = false,
  locale = 'zh',
}: ChatInputProps) {
  const chatSenderRef = useRef<any>(null);
  const [isFocused, setIsFocused] = useState(false);

  // 语音识别支持
  const recognitionRef = useRef<any>(null);
  const [voiceSupported, setVoiceSupported] = useState(false);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setVoiceSupported(true);
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = locale === 'zh' ? 'zh-CN' : 'en-US';

      rec.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
          onChange(finalTranscript);
          if (onVoiceStop) onVoiceStop();
        }
      };

      rec.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        if (isListening && onVoiceStop) onVoiceStop();
      };

      rec.onend = () => {
        if (isListening && onVoiceStop) onVoiceStop();
      };

      recognitionRef.current = rec;
    }
  }, [locale]);

  const handleSend = useCallback((e: any) => {
    const content = e?.detail?.message || e?.detail || e?.message || inputValue;
    if (content && typeof content === 'string' && content.trim()) {
      onSend(content.trim());
    } else if (inputValue.trim()) {
      onSend(inputValue.trim());
    }
  }, [inputValue, onSend]);

  const handleChange = useCallback((e: any) => {
    const value = e?.detail ?? e ?? '';
    onChange(typeof value === 'string' ? value : '');
  }, [onChange]);

  const handleVoiceToggle = useCallback(() => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      if (onVoiceStop) onVoiceStop();
    } else {
      recognitionRef.current.lang = locale === 'zh' ? 'zh-CN' : 'en-US';
      recognitionRef.current.start();
      if (onVoiceStart) onVoiceStart();
    }
  }, [isListening, locale, onVoiceStart, onVoiceStop]);

  return (
    <div
      className="px-3 sm:px-4 pb-3 sm:pb-4 pt-2 sm:pt-3"
      style={{
        background: 'linear-gradient(180deg, transparent 0%, var(--jn-paper) 20%)',
        backdropFilter: 'blur(8px)',
      }}
    >
      <div className="max-w-3xl mx-auto">
        <div
          className="jn-input-wrapper"
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '8px',
            padding: isFocused ? '10px 12px' : '8px 10px',
            background: '#FFFFFF',
            border: `2px solid ${isFocused ? 'var(--jn-gold)' : 'var(--jn-border)'}`,
            borderRadius: '14px',
            boxShadow: isFocused
              ? '0 0 0 3px rgba(196, 154, 74, 0.15), 0 4px 16px rgba(200, 22, 29, 0.08)'
              : '0 1px 6px rgba(0, 0, 0, 0.04)',
            transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
            outline: 'none',
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        >
          {/* 语音按钮 */}
          {voiceSupported && (
            <button
              type="button"
              onClick={handleVoiceToggle}
              style={{
                flexShrink: 0,
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                border: 'none',
                background: isListening
                  ? 'linear-gradient(135deg, var(--jn-red), var(--jn-red-dark))'
                  : 'var(--jn-paper-warm)',
                color: isListening ? '#FFFFFF' : 'var(--jn-text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '16px',
                transition: 'all 0.2s ease',
                animation: isListening ? 'pulse-mic 1.5s ease-in-out infinite' : undefined,
              }}
              title={locale === 'zh' ? (isListening ? '停止录音' : '语音输入') : (isListening ? 'Stop' : 'Voice Input')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                {isListening ? (
                  <>
                    <rect x="5" y="11" width="4" height="9" rx="1" opacity="0.7" />
                    <rect x="15" y="11" width="4" height="9" rx="1" />
                    <path d="M8 11V8a4 4 0 018 0v3" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path d="M12 19v3M8 21h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </>
                ) : (
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91 1A5 5 0 0117 13H19a7 7 0 01-7 7 7 7 0 01-7-7h2a5 5 0 005 5 5 5 0 004.91-4zM12 20v2" />
                )}
              </svg>
            </button>
          )}

          {/* 输入框 */}
          <textarea
            value={inputValue}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            placeholder={locale === 'zh' ? '输入您的问题...' : 'Type your question...'}
            rows={1}
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              resize: 'none',
              fontFamily: "'Noto Sans SC', 'Microsoft YaHei', sans-serif",
              fontSize: '15px',
              lineHeight: '1.5',
              color: 'var(--jn-text)',
              background: 'transparent',
              minHeight: '36px',
              maxHeight: '120px',
              overflowY: 'auto',
              padding: '4px 0',
            }}
          />

          {/* 发送按钮 */}
          <button
            type="button"
            onClick={() => handleSend({})}
            disabled={!inputValue.trim() || isLoading}
            style={{
              flexShrink: 0,
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              border: 'none',
              background: inputValue.trim() && !isLoading
                ? 'linear-gradient(135deg, var(--jn-red), #D42A33)'
                : 'var(--jn-paper-warm)',
              color: inputValue.trim() && !isLoading ? '#FFFFFF' : 'var(--jn-text-light)',
              cursor: inputValue.trim() && !isLoading ? 'pointer' : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '16px',
              transition: 'all 0.25s ease',
              transform: isLoading ? 'scale(0.95)' : undefined,
            }}
            title={isLoading ? (locale === 'zh' ? '停止生成' : 'Stop') : (locale === 'zh' ? '发送' : 'Send')}
          >
            {isLoading ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            )}
          </button>
        </div>

        {/* 底部提示 */}
        <div style={{
          textAlign: 'center',
          marginTop: '8px',
          fontSize: '11px',
          color: 'var(--jn-text-light)',
        }}>
          {locale === 'zh'
            ? '💡 Enter 发送 · Shift+Enter 换行 · 支持语音输入'
            : '💡 Enter to send · Shift+Enter for newline · Voice input supported'}
        </div>
      </div>

      <style>{`
        .jn-input-wrapper textarea::placeholder {
          color: var(--jn-text-light);
        }

        @keyframes pulse-mic {
          0%, 100% { box-shadow: 0 0 0 0 rgba(200, 22, 29, 0.4); }
          50% { box-shadow: 0 0 0 10px rgba(200, 22, 29, 0); }
        }

        /* 移动端优化 */
        @media (max-width: 480px) {
          .jn-input-wrapper {
            padding: 8px 10px !important;
            border-radius: 12px !important;
          }

          .jn-input-wrapper button {
            width: 32px !important;
            height: 32px !important;
          }

          .jn-input-wrapper textarea {
            font-size: 16px !important; /* 防止iOS缩放 */
          }
        }

        /* 触摸设备优化 */
        @media (hover: none) and (pointer: coarse) {
          .jn-input-wrapper button {
            min-height: 44px;
            min-width: 44px;
          }
        }
      `}</style>
    </div>
  );
}
