/**
 * 国际化 (i18n) 配置
 * 支持中文 (zh) 和英文 (en)
 */

export type Locale = 'zh' | 'en';

export const i18n = {
  zh: {
    // 品牌
    brandName: '文化济宁',
    brandSub: '孔孟之乡 · 运河之都',
    brandDesc: '周游济宁 · 体验圣地',
    logoText: '文',

    // 欢迎页
    welcomeHint: '📿 AI 客服 7×24 小时在线 · 弘扬孔孟文化，服务四海宾客',
    inputPlaceholder: '输入您的问题...',
    inputHint: '💡 Enter 发送 · Shift+Enter 换行 · 支持语音输入',

    // 快捷入口
    quickActions: [
      { icon: '🏛️', label: '济宁文旅咨询', desc: '三孔、微山湖、尼山圣境、梁山', prompt: '你好，我想咨询济宁文旅信息' },
      { icon: '📜', label: '济宁档案查询', desc: '孔府档案、运河文化、非遗', prompt: '你好，我想查询济宁档案资料' },
      { icon: '🎧', label: '售后客服', desc: '订单、退款、投诉、发票', prompt: '你好，我需要售后客服帮助' },
      { icon: '📞', label: '转人工', desc: '直接联系人工客服', prompt: '我需要转人工客服' },
    ],

    // 对话
    thinking: '思考中...',
    stopGenerate: '停止生成',
    send: '发送',
    voiceInput: '语音输入',
    voiceStop: '停止录音',
    voicePlay: '朗读',
    voiceStopPlay: '停止',
    newChat: '新对话',
    noSessions: '暂无对话记录',
    adminPanel: '管理后台',
    csService: '文旅客客',

    // Header
    adminTooltip: '管理后台',

    // 评分
    ratingTitle: '本次服务怎么样？给个评价吧',
    ratingPlaceholder: '说点什么吧（可选）...',
    ratingSubmit: '提交评价',
    ratingThanks: '感谢您的评价！',
    ratingThanksDesc: '您的反馈帮助我们提供更好的文旅客服',
    ratingLabels: ['', '不满意', '一般', '还行', '满意', '非常满意'],

    // 转人工
    handoffTitle: '转人工服务',
    handoffReason: 'AI 建议转人工处理',
    handoffConfirm: '确认转人工',
    handoffCancel: '继续与AI对话',

    // 权限请求
    allow: '允许',
    deny: '拒绝',
  },
  en: {
    // Brand
    brandName: 'Cultural Jining',
    brandSub: 'Hometown of Confucius & Mencius · Capital of Canals',
    brandDesc: 'Explore Jining · Experience the Sacred Land',
    logoText: 'JN',

    // Welcome page
    welcomeHint: '📿 AI CS available 24/7 · Spreading Confucian culture, serving global guests',
    inputPlaceholder: 'Type your question...',
    inputHint: '💡 Enter to send · Shift+Enter for newline · Voice input supported',

    // Quick actions
    quickActions: [
      { icon: '🏛️', label: 'Travel Info', desc: 'Three Temples, Weishan Lake, Nishan, Liangshan', prompt: 'Hi, I want to inquire about Jining tourism info' },
      { icon: '📜', label: 'Archives Query', desc: 'Confucian archives, Canal culture, Heritage', prompt: 'Hi, I want to query Jining archive records' },
      { icon: '🎧', label: 'After-sales Support', desc: 'Orders, refunds, complaints, invoices', prompt: 'Hi, I need after-sales customer support' },
      { icon: '📞', label: 'Human Agent', desc: 'Connect with a human agent directly', prompt: 'I would like to speak to a human agent' },
    ],

    // Chat
    thinking: 'Thinking...',
    stopGenerate: 'Stop generating',
    send: 'Send',
    voiceInput: 'Voice Input',
    voiceStop: 'Stop recording',
    voicePlay: 'Read aloud',
    voiceStopPlay: 'Stop',
    newChat: 'New Chat',
    noSessions: 'No conversations yet',
    adminPanel: 'Dashboard',
    csService: 'CS Service',

    // Header
    adminTooltip: 'Dashboard',

    // Rating
    ratingTitle: 'How was this session? Rate us',
    ratingPlaceholder: 'Leave a comment (optional)...',
    ratingSubmit: 'Submit Rating',
    ratingThanks: 'Thank you for your feedback!',
    ratingThanksDesc: 'Your feedback helps us improve our service',
    ratingLabels: ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'],

    // Handoff
    handoffTitle: 'Transfer to Human Agent',
    handoffReason: 'AI suggests human assistance',
    handoffConfirm: 'Confirm transfer',
    handoffCancel: 'Continue with AI',

    // Permission request
    allow: 'Allow',
    deny: 'Deny',
  },
} as const;

export type I18nKey = typeof i18n.zh;

/**
 * 获取当前语言设置，默认中文
 */
export function getLocale(): Locale {
  if (typeof window === 'undefined') return 'zh';
  const stored = localStorage.getItem('jn-locale');
  if (stored === 'zh' || stored === 'en') return stored;
  return 'zh';
}

/**
 * 保存语言设置
 */
export function setLocale(locale: Locale): void {
  localStorage.setItem('jn-locale', locale);
}

/**
 * 获取翻译文本
 */
export function t(key: keyof I18nKey['zh'], locale?: Locale): string {
  const loc = locale ?? getLocale();
  return i18n[loc][key] || i18n.zh[key] || key;
}
