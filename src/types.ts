/**
 * 智能客服 Agent - 类型定义
 */

export type PermissionMode = 'default' | 'acceptEdits' | 'plan' | 'bypassPermissions';

export type IntentType = '咨询' | '客服' | '技术支持' | '';
export type SessionStatus = 'active' | 'handoff' | 'closed';
export type ResolutionStatus = 'resolved' | 'unresolved' | '';

export interface Model {
  modelId: string;
  name: string;
  description?: string;
}

export interface ToolCall {
  id: string;
  name: string;
  input?: Record<string, unknown>;
  status: 'running' | 'completed' | 'error';
  result?: string;
  isError?: boolean;
}

export type ContentBlock = 
  | { type: 'text'; text: string }
  | { type: 'tool_use'; toolCall: ToolCall };

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model?: string;
  timestamp: Date;
  isStreaming?: boolean;
  toolCalls?: ToolCall[];
  contentBlocks?: ContentBlock[];
}

export interface Session {
  id: string;
  title: string;
  model: string;
  agentId?: string;
  cwd?: string;
  permissionMode?: PermissionMode;
  intent?: IntentType;
  intent_confidence?: number;
  status?: SessionStatus;
  handoff_reason?: string;
  handoff_at?: string;
  rating?: number;
  rating_comment?: string;
  rated_at?: string;
  resolution_status?: ResolutionStatus;
  createdAt: Date;
  messages: Message[];
}

export interface CustomAgent {
  id: string;
  name: string;
  description?: string;
  systemPrompt: string;
  icon?: string;
  color?: string;
  permissionMode?: PermissionMode;
  createdAt: Date;
  updatedAt: Date;
}

export type Agent = CustomAgent;
export type Theme = 'light' | 'dark';

export interface PermissionRequest {
  requestId: string;
  toolUseId: string;
  toolName: string;
  input: Record<string, unknown>;
  sessionId: string;
  timestamp: number;
}

export interface PermissionResponse {
  requestId: string;
  behavior: 'allow' | 'deny';
  message?: string;
}

export interface FaqItem {
  id: number;
  category: string;
  question: string;
  answer: string;
  keywords: string;
  priority: number;
  created_at: string;
  updated_at: string;
}

export interface FaqSearchResult {
  results: FaqItem[];
  query: string;
}

export interface HandoffInfo {
  suggested: boolean;
  reason?: string;
}

export interface InitData {
  type: 'init';
  sessionId: string;
  userMessageId: string;
  assistantMessageId: string;
  model: string;
  intent?: string;
  intent_confidence?: number;
  faq_results?: Array<{ question: string; answer: string; category: string }>;
}

export interface ChatDoneData {
  type: 'done';
  duration?: number;
  cost?: number;
  handoff?: HandoffInfo;
}

// ========== 管理后台类型 ==========
export interface AdminStats {
  total_conversations: number;
  resolved_count: number;
  unresolved_count: number;
  handoff_count: number;
  avg_rating: number;
  rating_distribution: { rating: number; count: number }[];
  intent_distribution: { intent: string; count: number }[];
  daily_conversations: { date: string; count: number }[];
  satisfaction_trend: { date: string; avg_rating: number }[];
}

export interface AdminSession {
  id: string;
  title: string;
  model: string;
  intent: string;
  intent_confidence: number;
  status: string;
  handoff_reason: string;
  handoff_at: string;
  rating: number;
  rating_comment: string;
  rated_at: string;
  resolution_status: string;
  created_at: string;
  updated_at: string;
  messageCount?: number;
}

export interface AdminSessionsResponse {
  sessions: AdminSession[];
  total: number;
}
