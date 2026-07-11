import { useState, useEffect, useCallback } from 'react';
import { Table, Tag, Button, Input, Select, Pagination, Card, Loading, MessagePlugin } from 'tdesign-react';
import { SearchIcon, RefreshIcon, ViewListIcon } from 'tdesign-icons-react';
import { AdminStats, AdminSession, FaqItem } from '../types';
import { INTENT_CONFIG } from '../config';

interface AdminPageProps {
  locale?: 'zh' | 'en';
}

const adminI18n = {
  zh: {
    overview: '数据概览',
    conversations: '对话记录',
    faqManage: 'FAQ 管理',
    last7Days: '近 7 天',
    last30Days: '近 30 天',
    last90Days: '近 90 天',
    totalChats: '总对话',
    resolved: '已解决',
    unresolved: '未解决',
    handoffCount: '转人工',
    avgRating: '平均评分',
    intentDist: '意图分布',
    ratingDist: '满意度分布',
    dailyTrend: '每日对话量趋势',
    noData: '暂无数据',
    noRatings: '暂无评价数据',
    title: '标题',
    intent: '意图',
    status: '状态',
    resolution: '解决',
    ratingLabel: '评分',
    time: '时间',
    action: '操作',
    view: '查看',
    searchPlaceholder: '搜索标题/ID...',
    intentFilter: '意图筛选',
    statusFilter: '状态',
    active: '进行中',
    handedOff: '已转人工',
    closed: '已关闭',
    refresh: '刷新',
    faqTitle: 'FAQ 知识库',
    editFaq: '✏️ 编辑 FAQ',
    addFaq: '➕ 添加新 FAQ',
    category: '分类',
    priority: '优先级',
    question: '问题',
    answer: '回答',
    keywords: '关键词（逗号分隔）',
    keywordHint: '关键词用于搜索匹配',
    update: '更新',
    addBtn: '添加',
    cancel: '取消',
    editAction: '编辑',
    deleteAction: '删除',
    confirmDelete: '确定删除此 FAQ？',
    fillRequired: '请填写完整信息',
    addSuccess: 'FAQ 添加成功',
    updateSuccess: 'FAQ 更新成功',
    addFailed: '添加失败',
    updateFailed: '更新失败',
    deleteSuccess: 'FAQ 已删除',
    deleteFailed: '删除失败',
    selectCategory: '选择或输入',
    priorityHint: '数字越大越靠前',
    questionPh: '常见问题',
    answerPh: '详细回答',
    times: (n: string) => `${n} 次`,
    people: (n: string) => `${n} 人`,
    resolvedText: '✅ 已解决',
    unresolvedText: '❌ 未解决',
  },
  en: {
    overview: 'Overview',
    conversations: 'Conversations',
    faqManage: 'FAQ Management',
    last7Days: 'Last 7 days',
    last30Days: 'Last 30 days',
    last90Days: 'Last 90 days',
    totalChats: 'Total Chats',
    resolved: 'Resolved',
    unresolved: 'Unresolved',
    handoffCount: 'Handoffs',
    avgRating: 'Avg Rating',
    intentDist: 'Intent Distribution',
    ratingDist: 'Satisfaction Distribution',
    dailyTrend: 'Daily Chat Trend',
    noData: 'No data yet',
    noRatings: 'No ratings yet',
    title: 'Title',
    intent: 'Intent',
    status: 'Status',
    resolution: 'Resolution',
    ratingLabel: 'Rating',
    time: 'Time',
    action: 'Actions',
    view: 'View',
    searchPlaceholder: 'Search title/ID...',
    intentFilter: 'Intent Filter',
    statusFilter: 'Status',
    active: 'Active',
    handedOff: 'Handed Off',
    closed: 'Closed',
    refresh: 'Refresh',
    faqTitle: 'FAQ Knowledge Base',
    editFaq: '✏️ Edit FAQ',
    addFaq: '➕ Add New FAQ',
    category: 'Category',
    priority: 'Priority',
    question: 'Question',
    answer: 'Answer',
    keywords: 'Keywords (comma separated)',
    keywordHint: 'Keywords for search matching',
    update: 'Update',
    addBtn: 'Add',
    cancel: 'Cancel',
    editAction: 'Edit',
    deleteAction: 'Delete',
    confirmDelete: 'Delete this FAQ?',
    fillRequired: 'Please fill in all fields',
    addSuccess: 'FAQ added successfully',
    updateSuccess: 'FAQ updated successfully',
    addFailed: 'Failed to add',
    updateFailed: 'Failed to update',
    deleteSuccess: 'FAQ deleted',
    deleteFailed: 'Failed to delete',
    selectCategory: 'Select or type',
    priorityHint: 'Higher number = higher rank',
    questionPh: 'Question',
    answerPh: 'Answer',
    times: (n: string) => `${n} chats`,
    people: (n: string) => `${n} users`,
    resolvedText: '✅ Resolved',
    unresolvedText: '❌ Unresolved',
  }
};

export function AdminPage({ locale = 'zh' }: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'conversations' | 'faq'>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsDays, setStatsDays] = useState(30);
  const [statsLoading, setStatsLoading] = useState(false);

  // 会话列表
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [sessionsTotal, setSessionsTotal] = useState(0);
  const [sessionsPage, setSessionsPage] = useState(1);
  const [sessionsPageSize] = useState(15);
  const [sessionsSearch, setSessionsSearch] = useState('');
  const [sessionsIntent, setSessionsIntent] = useState('');
  const [sessionsStatus, setSessionsStatus] = useState('');
  const [sessionsLoading, setSessionsLoading] = useState(false);

  // FAQ 管理
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [faqCategories, setFaqCategories] = useState<string[]>([]);
  const [faqLoading, setFaqLoading] = useState(false);
  const [editingFaq, setEditingFaq] = useState<Partial<FaqItem> | null>(null);
  const [newFaq, setNewFaq] = useState({ category: '', question: '', answer: '', keywords: '', priority: 0 });

  // 加载统计数据
  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const res = await fetch(`/api/admin/stats?days=${statsDays}`);
      const data = await res.json();
      setStats(data.stats);
    } catch (e) {
      console.error('Stats error:', e);
    }
    setStatsLoading(false);
  }, [statsDays]);

  // 加载会话列表
  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(sessionsPage),
        pageSize: String(sessionsPageSize),
      });
      if (sessionsSearch) params.set('search', sessionsSearch);
      if (sessionsIntent) params.set('intent', sessionsIntent);
      if (sessionsStatus) params.set('status', sessionsStatus);
      const res = await fetch(`/api/admin/sessions?${params}`);
      const data = await res.json();
      setSessions(data.sessions || []);
      setSessionsTotal(data.total || 0);
    } catch (e) {
      console.error('Sessions error:', e);
    }
    setSessionsLoading(false);
  }, [sessionsPage, sessionsPageSize, sessionsSearch, sessionsIntent, sessionsStatus]);

  // 加载 FAQ
  const loadFaqs = useCallback(async () => {
    setFaqLoading(true);
    try {
      const [faqRes, catRes] = await Promise.all([
        fetch('/api/faq'),
        fetch('/api/faq/categories')
      ]);
      const faqData = await faqRes.json();
      const catData = await catRes.json();
      setFaqs(faqData.faqs || []);
      setFaqCategories(catData.categories || []);
    } catch (e) {
      console.error('FAQ error:', e);
    }
    setFaqLoading(false);
  }, []);

  useEffect(() => {
    loadStats();
    loadSessions();
    if (activeTab === 'faq') loadFaqs();
  }, [activeTab]);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => { loadSessions(); }, [loadSessions]);

  // FAQ 操作
  const handleSaveFaq = async () => {
    if (!editingFaq?.id) {
      if (!newFaq.category || !newFaq.question || !newFaq.answer) {
        MessagePlugin.warning('请填写完整信息');
        return;
      }
      try {
        await fetch('/api/faq', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newFaq)
        });
        MessagePlugin.success('FAQ 添加成功');
        setNewFaq({ category: '', question: '', answer: '', keywords: '', priority: 0 });
        loadFaqs();
      } catch (e) { MessagePlugin.error('添加失败'); }
    } else {
      try {
        await fetch(`/api/faq/${editingFaq.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(editingFaq)
        });
        MessagePlugin.success('FAQ 更新成功');
        setEditingFaq(null);
        loadFaqs();
      } catch (e) { MessagePlugin.error('更新失败'); }
    }
  };

  const handleDeleteFaq = async (id: number) => {
    if (!confirm('确定删除此 FAQ？')) return;
    try {
      await fetch(`/api/faq/${id}`, { method: 'DELETE' });
      MessagePlugin.success('FAQ 已删除');
      loadFaqs();
    } catch (e) { MessagePlugin.error('删除失败'); }
  };

  // ========== 概览页面 ==========
  const renderOverview = () => (
    <div className="space-y-6">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 className="font-black" style={{ fontSize: '24px', color: 'var(--pop-black)' }}>📊 数据概览</h2>
        <Select
          value={statsDays}
          onChange={(v) => setStatsDays(v as number)}
          options={[
            { label: '近 7 天', value: 7 },
            { label: '近 30 天', value: 30 },
            { label: '近 90 天', value: 90 },
          ]}
          style={{ width: 120 }}
        />
      </div>

      {statsLoading ? <Loading /> : stats && (
        <>
          {/* 关键指标 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '16px' }}>
            {[
              { label: '总对话', value: stats.total_conversations, color: 'var(--pop-blue)', icon: '💬' },
              { label: '已解决', value: stats.resolved_count, color: 'var(--pop-green)', icon: '✅' },
              { label: '未解决', value: stats.unresolved_count, color: 'var(--pop-orange)', icon: '❌' },
              { label: '转人工', value: stats.handoff_count, color: 'var(--pop-pink)', icon: '📞' },
              { label: '平均评分', value: stats.avg_rating > 0 ? `${stats.avg_rating} ★` : '--', color: 'var(--pop-purple)', icon: '⭐' },
            ].map((item, i) => (
              <div key={i} className="pop-stat-card" style={{ borderColor: item.color }}>
                <div style={{ fontSize: '24px', marginBottom: '4px' }}>{item.icon}</div>
                <div className="pop-stat-value" style={{ color: item.color }}>{item.value}</div>
                <div className="pop-stat-label">{item.label}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {/* 意图分布 */}
            <div className="pop-card" style={{ padding: '20px' }}>
              <h3 style={{ fontWeight: 800, fontSize: '16px', marginBottom: '16px', color: 'var(--pop-black)' }}>
                🎯 意图分布
              </h3>
              {stats.intent_distribution.length === 0 ? (
                <div style={{ color: '#999', textAlign: 'center', padding: '20px' }}>暂无数据</div>
              ) : (
                <div className="space-y-3">
                  {stats.intent_distribution.map((item, i) => {
                    const config = INTENT_CONFIG[item.intent] || { color: '#999', icon: '📋', label: item.intent };
                    const maxCount = Math.max(...stats.intent_distribution.map(d => d.count));
                    const pct = maxCount > 0 ? (item.count / maxCount) * 100 : 0;
                    return (
                      <div key={i}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '13px', fontWeight: 600 }}>
                          <span>{config.icon} {item.intent || '未分类'}</span>
                          <span style={{ color: config.color }}>{item.count} 次</span>
                        </div>
                        <div style={{ height: '8px', backgroundColor: '#f0f0f0', borderRadius: '4px', border: '1px solid #ddd' }}>
                          <div style={{ 
                            height: '100%', backgroundColor: config.color, borderRadius: '3px',
                            width: `${Math.max(pct, 5)}%`,
                            transition: 'width 0.5s ease'
                          }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 评分分布 */}
            <div className="pop-card" style={{ padding: '20px' }}>
              <h3 style={{ fontWeight: 800, fontSize: '16px', marginBottom: '16px', color: 'var(--pop-black)' }}>
                ⭐ 满意度分布
              </h3>
              {stats.rating_distribution.length === 0 ? (
                <div style={{ color: '#999', textAlign: 'center', padding: '20px' }}>暂无评价数据</div>
              ) : (
                <div className="space-y-3">
                  {[5, 4, 3, 2, 1].map(star => {
                    const item = stats.rating_distribution.find(d => d.rating === star);
                    const count = item?.count || 0;
                    const maxCount = Math.max(...stats.rating_distribution.map(d => d.count), 1);
                    const pct = (count / maxCount) * 100;
                    const colors = ['#27AE60', '#1B9CFC', '#FFD23F', '#FF6B35', '#FF5DA2'];
                    return (
                      <div key={star}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '13px', fontWeight: 600 }}>
                          <span>{'★'.repeat(star)}{'☆'.repeat(5 - star)}</span>
                          <span>{count} 人</span>
                        </div>
                        <div style={{ height: '8px', backgroundColor: '#f0f0f0', borderRadius: '4px', border: '1px solid #ddd' }}>
                          <div style={{ 
                            height: '100%', backgroundColor: colors[star - 1], borderRadius: '3px',
                            width: `${Math.max(pct, 3)}%`,
                            transition: 'width 0.5s ease'
                          }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 每日对话趋势 */}
          <div className="pop-card" style={{ padding: '20px' }}>
            <h3 style={{ fontWeight: 800, fontSize: '16px', marginBottom: '16px', color: 'var(--pop-black)' }}>
              📈 每日对话量趋势
            </h3>
            {stats.daily_conversations.length === 0 ? (
              <div style={{ color: '#999', textAlign: 'center', padding: '20px' }}>暂无数据</div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '160px', padding: '0 8px' }}>
                {stats.daily_conversations.slice(-30).map((day, i) => {
                  const maxH = Math.max(...stats.daily_conversations.map(d => d.count), 1);
                  const h = (day.count / maxH) * 140;
                  return (
                    <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <span style={{ fontSize: '10px', color: '#999', marginBottom: '4px' }}>
                        {day.count > 0 ? day.count : ''}
                      </span>
                      <div style={{
                        width: '100%', maxWidth: '24px', height: `${Math.max(h, 2)}px`,
                        backgroundColor: day.count > 0 ? 'var(--pop-orange)' : '#eee',
                        border: '1px solid var(--pop-black)',
                        borderRadius: '4px 4px 0 0',
                        transition: 'height 0.3s ease'
                      }} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  // ========== 会话列表 ==========
  const renderConversations = () => {
    const columns = [
      { colKey: 'title', title: '标题', width: 200, ellipsis: true,
        cell: ({ row }: any) => (
          <span style={{ fontWeight: 600, cursor: 'pointer' }}>{row.title}</span>
        )
      },
      { colKey: 'intent', title: '意图', width: 100,
        cell: ({ row }: any) => {
          const config = INTENT_CONFIG[row.intent];
          return config ? (
            <span className="pop-tag" style={{ backgroundColor: config.bg, color: config.color, fontSize: '11px' }}>
              {config.icon} {config.label}
            </span>
          ) : <span style={{ color: '#999' }}>--</span>;
        }
      },
      { colKey: 'status', title: '状态', width: 90,
        cell: ({ row }: any) => {
          const statusMap: Record<string, { label: string; color: string; bg: string }> = {
            'active': { label: '进行中', color: '#1B9CFC', bg: '#DBEAFE' },
            'handoff': { label: '已转人工', color: '#FF5DA2', bg: '#FCE7F3' },
            'closed': { label: '已关闭', color: '#999', bg: '#F3F4F6' },
          };
          const s = statusMap[row.status] || statusMap['active'];
          return (
            <span className="pop-tag" style={{ backgroundColor: s.bg, color: s.color, fontSize: '11px' }}>
              {s.label}
            </span>
          );
        }
      },
      { colKey: 'resolution_status', title: '解决', width: 80,
        cell: ({ row }: any) => {
          if (row.resolution_status === 'resolved') return <span style={{ color: 'var(--pop-green)', fontWeight: 700 }}>✅ 已解决</span>;
          if (row.resolution_status === 'unresolved') return <span style={{ color: 'var(--pop-orange)', fontWeight: 700 }}>❌ 未解决</span>;
          return <span style={{ color: '#999' }}>--</span>;
        }
      },
      { colKey: 'rating', title: '评分', width: 70,
        cell: ({ row }: any) => row.rating > 0 ? <span style={{ fontWeight: 800, color: 'var(--pop-yellow)' }}>{'★'.repeat(row.rating)}</span> : '--'
      },
      { colKey: 'created_at', title: '时间', width: 150,
        cell: ({ row }: any) => (
          <span style={{ fontSize: '12px', color: '#999' }}>
            {new Date(row.created_at).toLocaleString('zh-CN')}
          </span>
        )
      },
      { colKey: 'actions', title: '操作', width: 80,
        cell: ({ row }: any) => (
          <Button size="small" variant="text" onClick={() => {
            window.open(`/chat/${row.id}`, '_blank');
          }}>
            查看
          </Button>
        )
      },
    ];

    return (
      <div className="space-y-4">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 className="font-black" style={{ fontSize: '24px', color: 'var(--pop-black)' }}>💬 对话记录</h2>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <Input
              placeholder="搜索标题/ID..."
              value={sessionsSearch}
              onChange={(v) => { setSessionsSearch(v as string); setSessionsPage(1); }}
              prefixIcon={<SearchIcon />}
              style={{ width: 180 }}
            />
            <Select
              value={sessionsIntent}
              onChange={(v) => { setSessionsIntent(v as string); setSessionsPage(1); }}
              placeholder="意图筛选"
              clearable
              options={[
                { label: '咨询', value: '咨询' },
                { label: '客服', value: '客服' },
                { label: '技术支持', value: '技术支持' },
              ]}
              style={{ width: 120 }}
            />
            <Select
              value={sessionsStatus}
              onChange={(v) => { setSessionsStatus(v as string); setSessionsPage(1); }}
              placeholder="状态"
              clearable
              options={[
                { label: '进行中', value: 'active' },
                { label: '已转人工', value: 'handoff' },
                { label: '已关闭', value: 'closed' },
              ]}
              style={{ width: 110 }}
            />
            <Button icon={<RefreshIcon />} onClick={loadSessions} variant="outline">刷新</Button>
          </div>
        </div>

        {sessionsLoading ? <Loading /> : (
          <div className="pop-card" style={{ overflow: 'hidden' }}>
            <Table
              data={sessions}
              columns={columns}
              rowKey="id"
              hover
              size="medium"
              bordered
            />
            <div style={{ padding: '16px', display: 'flex', justifyContent: 'flex-end' }}>
              <Pagination
                current={sessionsPage}
                total={sessionsTotal}
                pageSize={sessionsPageSize}
                onChange={(pageInfo) => setSessionsPage(pageInfo.current)}
                showJumper
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  // ========== FAQ 管理 ==========
  const renderFaqManagement = () => (
    <div className="space-y-4">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 className="font-black" style={{ fontSize: '24px', color: 'var(--pop-black)' }}>📚 FAQ 知识库</h2>
        <Button
          icon={<RefreshIcon />}
          onClick={loadFaqs}
          variant="outline"
          style={{ border: '3px solid var(--pop-black)', fontWeight: 700 }}
        >
          刷新
        </Button>
      </div>

      {/* 添加/编辑 FAQ */}
      <div className="pop-card" style={{ padding: '20px' }}>
        <h3 style={{ fontWeight: 800, fontSize: '16px', marginBottom: '16px', color: 'var(--pop-black)' }}>
          {editingFaq?.id ? '✏️ 编辑 FAQ' : '➕ 添加新 FAQ'}
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
          <div>
            <label style={{ fontWeight: 700, fontSize: '13px', display: 'block', marginBottom: '4px' }}>分类</label>
            <Select
              value={editingFaq?.category || newFaq.category}
              onChange={(v) => editingFaq?.id
                ? setEditingFaq({ ...editingFaq, category: v as string })
                : setNewFaq({ ...newFaq, category: v as string })
              }
              placeholder="选择或输入"
              filterable
              creatable
              options={faqCategories.map(c => ({ label: c, value: c }))}
            />
          </div>
          <div>
            <label style={{ fontWeight: 700, fontSize: '13px', display: 'block', marginBottom: '4px' }}>优先级</label>
            <Input
              type="number"
              value={String(editingFaq?.priority ?? newFaq.priority)}
              onChange={(v) => editingFaq?.id
                ? setEditingFaq({ ...editingFaq, priority: parseInt(v as string) || 0 })
                : setNewFaq({ ...newFaq, priority: parseInt(v as string) || 0 })
              }
              placeholder="数字越大越靠前"
            />
          </div>
        </div>
        <div style={{ marginBottom: '12px' }}>
          <label style={{ fontWeight: 700, fontSize: '13px', display: 'block', marginBottom: '4px' }}>问题</label>
          <Input
            value={editingFaq?.question || newFaq.question}
            onChange={(v) => editingFaq?.id
              ? setEditingFaq({ ...editingFaq, question: v as string })
              : setNewFaq({ ...newFaq, question: v as string })
            }
            placeholder="常见问题"
          />
        </div>
        <div style={{ marginBottom: '12px' }}>
          <label style={{ fontWeight: 700, fontSize: '13px', display: 'block', marginBottom: '4px' }}>回答</label>
          <Input
            value={editingFaq?.answer || newFaq.answer}
            onChange={(v) => editingFaq?.id
              ? setEditingFaq({ ...editingFaq, answer: v as string })
              : setNewFaq({ ...newFaq, answer: v as string })
            }
            placeholder="详细回答"
          />
        </div>
        <div style={{ marginBottom: '12px' }}>
          <label style={{ fontWeight: 700, fontSize: '13px', display: 'block', marginBottom: '4px' }}>关键词（逗号分隔）</label>
          <Input
            value={editingFaq?.keywords || newFaq.keywords}
            onChange={(v) => editingFaq?.id
              ? setEditingFaq({ ...editingFaq, keywords: v as string })
              : setNewFaq({ ...newFaq, keywords: v as string })
            }
            placeholder="关键词用于搜索匹配"
          />
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button
            onClick={handleSaveFaq}
            style={{
              backgroundColor: 'var(--pop-green)', color: 'white',
              border: '3px solid var(--pop-black)', boxShadow: '3px 3px 0 var(--pop-black)',
              fontWeight: 800, borderRadius: '8px'
            }}
          >
            {editingFaq?.id ? '更新' : '添加'}
          </Button>
          {editingFaq?.id && (
            <Button variant="outline" onClick={() => setEditingFaq(null)}
              style={{ border: '3px solid var(--pop-black)', fontWeight: 700 }}
            >
              取消
            </Button>
          )}
        </div>
      </div>

      {/* FAQ 列表 */}
      {faqLoading ? <Loading /> : (
        <div className="space-y-2">
          {faqs.map(faq => (
            <div key={faq.id} className="pop-card" style={{ padding: '12px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span className="pop-tag" style={{ backgroundColor: '#EDE9FE', color: 'var(--pop-purple)', fontSize: '11px' }}>
                      {faq.category}
                    </span>
                    <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--pop-black)' }}>
                      {faq.question}
                    </span>
                  </div>
                  <div style={{ fontSize: '13px', color: '#555', lineHeight: 1.5 }}>
                    {faq.answer}
                  </div>
                  {faq.keywords && (
                    <div style={{ marginTop: '6px', display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {faq.keywords.split(',').map((kw, i) => (
                        <span key={i} style={{
                          fontSize: '11px', backgroundColor: '#f5f5f5', padding: '1px 8px',
                          borderRadius: '4px', border: '1px solid #ddd', color: '#888'
                        }}>
                          {kw.trim()}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                  <Button size="small" variant="text" onClick={() => setEditingFaq(faq)}>编辑</Button>
                  <Button size="small" variant="text" theme="danger" onClick={() => handleDeleteFaq(faq.id)}>删除</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto p-6">
      {/* 标签切换 */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
        {[
          { key: 'overview', label: '数据概览', icon: '📊' },
          { key: 'conversations', label: '对话记录', icon: '💬' },
          { key: 'faq', label: 'FAQ 管理', icon: '📚' },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className="pop-btn"
            style={{
              padding: '8px 20px',
              backgroundColor: activeTab === tab.key ? 'var(--pop-yellow)' : 'white',
              color: 'var(--pop-black)',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      <div className="max-w-6xl">
        {activeTab === 'overview' && renderOverview()}
        {activeTab === 'conversations' && renderConversations()}
        {activeTab === 'faq' && renderFaqManagement()}
      </div>
    </div>
  );
}
