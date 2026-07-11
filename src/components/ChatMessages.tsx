import { useState, useCallback } from 'react';
import { Loading } from 'tdesign-react';
import { ChatMarkdown } from '@tdesign-react/chat';
import { User, Bot, Volume2, VolumeX } from 'lucide-react';
import { Message, PermissionRequest, ContentBlock } from '../types';
import { ToolCallsCollapse } from './ToolCallsCollapse';
import { InlinePermissionCard } from './InlinePermissionCard';
import { RatingWidget } from './RatingWidget';
import { HandoffButton } from './HandoffButton';

interface ChatMessagesProps {
  messages: Message[];
  messagesEndRef: React.RefObject<HTMLDivElement>;
  permissionRequest?: PermissionRequest | null;
  onPermissionAllow?: () => void;
  onPermissionDeny?: () => void;
  sessionId?: string;
  showRating?: boolean;
  showHandoff?: boolean;
  handoffReason?: string;
  onRated?: (rating: number, comment: string) => void;
  onHandoff?: () => void;
  locale?: 'zh' | 'en';
}

const i18n = {
  zh: {
    thinking: '思考中...',
    voicePlay: '朗读',
    voiceStop: '停止',
  },
  en: {
    thinking: 'Thinking...',
    voicePlay: 'Read aloud',
    voiceStop: 'Stop',
  },
};

// TTS 语音播报
function useTTS() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const speak = useCallback((text: string, messageId: string, locale: 'zh' | 'en' = 'zh') => {
    // 停止当前播放
    if (speakingId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    if (!('speechSynthesis' in window)) return;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale === 'zh' ? 'zh-CN' : 'en-US';
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    utteranceRef.current = utterance;
    setSpeakingId(messageId);
    window.speechSynthesis.speak(utterance);
  }, [speakingId]);

  const stop = useCallback(() => {
    window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, []);

  return { speakingId, speak, stop };
}

// 需要在组件外声明ref，但useTTS是hook所以需要在组件内
import { useRef } from 'react';

export function ChatMessages({
  messages, messagesEndRef,
  permissionRequest, onPermissionAllow, onPermissionDeny,
  sessionId, showRating, showHandoff, handoffReason,
  onRated, onHandoff,
  locale = 'zh',
}: ChatMessagesProps) {
  const t = i18n[locale];
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const handleVoicePlay = useCallback((text: string, msgId: string) => {
    if (!('speechSynthesis' in window)) return;

    // 如果正在播放这条消息则停止
    if (speakingId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    // 停止其他正在播放的
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text.replace(/[#*_`\[\]]/g, '')); // 去掉markdown符号
    utterance.lang = locale === 'zh' ? 'zh-CN' : 'en-US';
    utterance.rate = 1.0;

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    setSpeakingId(msgId);
    window.speechSynthesis.speak(utterance);
  }, [speakingId, locale]);

  const renderContentBlock = (block: ContentBlock, index: number, message: Message, isStreaming?: boolean, isLast?: boolean) => {
    if (block.type === 'text') {
      return (
        <div key={`text-${index}`} className="jn-message-assistant relative">
          <div className="chat-markdown">
            <ChatMarkdown content={block.text} />
          </div>
          {/* 语音播报按钮 */}
          {!isStreaming && block.text && (
            <button
              className={`voice-play-btn ${speakingId === `${message.id}-${index}` ? 'playing' : ''}`}
              onClick={() => handleVoicePlay(block.text, `${message.id}-${index}`)}
              title={speakingId === `${message.id}-${index}` ? t.voiceStop : t.voicePlay}
            >
              {speakingId === `${message.id}-${index}` ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          )}
          {isStreaming && isLast && (
            <span className="animate-cursor-blink ml-0.5" style={{ color: 'var(--jn-red)' }}>|</span>
          )}
        </div>
      );
    } else if (block.type === 'tool_use') {
      return (
        <ToolCallsCollapse
          key={`tool-${block.toolCall.id}`}
          toolCalls={[block.toolCall]}
          isStreaming={isStreaming && block.toolCall.status === 'running'}
        />
      );
    }
    return null;
  };

  const renderAssistantContent = (message: Message) => {
    if (message.contentBlocks && message.contentBlocks.length > 0) {
      return message.contentBlocks.map((block, index) =>
        renderContentBlock(block, index, message, message.isStreaming, index === message.contentBlocks!.length - 1)
      );
    }
    return (
      <>
        {message.toolCalls && message.toolCalls.length > 0 && (
          <ToolCallsCollapse toolCalls={message.toolCalls} isStreaming={message.isStreaming} />
        )}
        {message.content && (
          <div className="jn-message-assistant relative">
            <div className="chat-markdown">
              <ChatMarkdown content={message.content} />
            </div>
            {/* 语音播报按钮 */}
            {!message.isStreaming && (
              <button
                className={`voice-play-btn ${speakingId === message.id ? 'playing' : ''}`}
                onClick={() => handleVoicePlay(message.content, message.id)}
                title={speakingId === message.id ? t.voiceStop : t.voicePlay}
              >
                {speakingId === message.id ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
            )}
            {message.isStreaming && (
              <span className="animate-cursor-blink ml-0.5" style={{ color: 'var(--jn-red)' }}>|</span>
            )}
          </div>
        )}
      </>
    );
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5 max-w-3xl mx-auto px-2 sm:px-0">
      {messages.map(message => (
        <div
          key={message.id}
          className={`flex gap-2 sm:gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
        >
          {message.role === 'system' ? (
            <div className="w-full flex justify-center">
              <div className="jn-tag-gold" style={{ borderRadius: '6px', padding: '2px 10px', fontSize: '12px' }}>
                {message.content}
              </div>
            </div>
          ) : (
            <>
              {/* 头像 - 移动端缩小 */}
              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center flex-shrink-0 self-start rounded-full`}
                style={{
                  backgroundColor: message.role === 'user' ? 'var(--jn-water)' : 'var(--jn-red)',
                  color: 'white',
                }}
              >
                {message.role === 'user' ? <User size={13} className="sm:w-[15px]" /> : <Bot size={13} className="sm:w-[15px]" />}
              </div>
              <div className={`flex flex-col gap-2 max-w-[85%] sm:max-w-[80%] ${message.role === 'user' ? 'items-end' : ''}`}>
                {message.role === 'user' && (
                  <div className="jn-message-user">
                    {message.content}
                  </div>
                )}
                {message.role === 'assistant' && renderAssistantContent(message)}
                {message.role === 'assistant' && message.isStreaming &&
                 !message.content &&
                 (!message.contentBlocks || message.contentBlocks.length === 0) &&
                 (!message.toolCalls || message.toolCalls.length === 0) && (
                  <div className="flex items-center gap-2 px-3 py-2 jn-message-assistant">
                    <Loading size="small" />
                    <span className="text-sm" style={{ color: 'var(--jn-text-secondary)' }}>
                      {t.thinking}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      ))}

      {showHandoff && sessionId && (
        <div className="flex gap-3 ml-9 sm:ml-11 animate-fade-in-up">
          <HandoffButton sessionId={sessionId} reason={handoffReason} onHandoff={() => onHandoff?.()} />
        </div>
      )}

      {showRating && sessionId && (
        <div className="flex gap-3 ml-9 sm:ml-11 animate-fade-in-up">
          <RatingWidget sessionId={sessionId} onRated={(r, c) => onRated?.(r, c)} locale={locale} />
        </div>
      )}

      {permissionRequest && onPermissionAllow && onPermissionDeny && (
        <div className="flex gap-3 ml-9 sm:ml-11">
          <InlinePermissionCard request={permissionRequest} onAllow={onPermissionAllow} onDeny={onPermissionDeny} />
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
