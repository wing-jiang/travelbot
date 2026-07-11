/**
 * 文化济宁 - 文旅客服系统配置
 */

export const APP_CONFIG = {
  name: '文化济宁',
  nameInitial: '文',
  description: '孔孟之乡 · 运河之都 · 文旅客服',
  version: '4.0.0',
};

export const INTENT_CONFIG: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  '济宁文旅咨询': { label: '文旅咨询', color: '#C8161D', bg: '#FDEEEE', icon: '🏛️' },
  '济宁档案查询': { label: '档案查询', color: '#C49A4A', bg: '#FAF5EB', icon: '📜' },
  '济宁售后客服': { label: '售后客服', color: '#4A7C8C', bg: '#EBF2F5', icon: '🎧' },
};

export default APP_CONFIG;
