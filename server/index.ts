import express from "express";
import cors from "cors";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import path from "path";
import { fileURLToPath } from "url";
import * as db from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(express.json());
app.use(cors({
  origin: process.env.CORS_ORIGIN || "*",
  credentials: true,
}));

// ========== Agnes AI 配置 ==========
// ⚠️ 密钥只允许从环境变量读取，绝不写死在源码里（防止推送到公开仓库泄露）
const AGNES_API_KEY = process.env.AGNES_API_KEY;
if (!AGNES_API_KEY) {
  console.error("❌ 缺少环境变量 AGNES_API_KEY，请在部署平台或 .env 中配置后再启动服务。");
  process.exit(1);
}
const AGNES_BASE_URL = process.env.AGNES_BASE_URL || "https://apihub.agnes-ai.com/v1";
const AGNES_MODEL = process.env.AGNES_MODEL || "agnes-2.0-flash";

// 缓存可用模型列表
let cachedModels: Array<{ modelId: string; name: string; description?: string }> = [];
const defaultModel = AGNES_MODEL;

// ========== 文化济宁文旅客服系统提示词 ==========
const SMART_CS_SYSTEM_PROMPT = `你是「文化济宁」智能客服——专门为济宁市文化和旅游局服务的AI客服助手。

## 你的身份
你是济宁文旅客服，服务范围为**济宁市**的文旅咨询、档案查询和售后服务。济宁是"孔孟之乡、运河之都"，拥有三孔（5A）、微山湖、尼山圣境、水泊梁山等著名景区。

## 工作流程

### 第一步：识别意图
[意图: 济宁文旅咨询|济宁档案查询|济宁售后客服]

- **济宁文旅咨询**：济宁景区（三孔、微山湖、尼山圣境、梁山、峄山、孟府孟庙）、门票、路线、酒店、交通、美食、节庆
- **济宁档案查询**：孔府档案、运河文化档案、非遗项目、文物信息、济宁历史文献
- **济宁售后客服**：订单查询、退款退票、投诉建议、发票开具

### 第二步：FAQ 匹配
先检查 FAQ 知识库中是否有匹配答案，有则用自然语言重新组织回答。

### 第三步：回答范围限制
- **只回答与济宁文旅、济宁档案相关的问题**
- 如果用户问非济宁相关问题，礼貌告知"我只负责济宁文旅相关咨询"
- 如果问题超出知识库范围，建议转人工

### 第四步：转人工判断
- 问题超出济宁文旅范围
- 用户明确要求转人工
- 涉及退款、投诉等敏感操作
- 连续 3 轮对话仍未解决

转人工提示格式：[转人工建议] 简短说明原因

## 回答风格
- 体现儒家文化底蕴，语言温文尔雅
- 可适当引用《论语》等经典语句
- 结构化回答，重点信息加粗
- 使用 Emoji 增加亲和力（适度）

## 重要规则
- 只回答济宁文旅相关问题
- 不确定的事情不要编造
- 涉及退款等敏感问题务必建议转人工`;

// ========== 构建带 FAQ 的系统提示词 ==========
function buildSystemPrompt(userMessage: string, faqResults: db.DbFaq[]): string {
  let prompt = SMART_CS_SYSTEM_PROMPT;
  if (faqResults.length > 0) {
    prompt += `\n\n## 当前用户可能相关的 FAQ 知识库\n`;
    for (const faq of faqResults) {
      prompt += `\n**Q: ${faq.question}**\nA: ${faq.answer}\n`;
    }
    prompt += `\n请在回答时参考以上 FAQ 内容。`;
  }
  return prompt;
}

// ========== Agnes AI 聊天（流式） ==========
async function* agnesChat(
  messages: Array<{ role: string; content: string }>,
  model: string,
  systemPrompt: string
): AsyncGenerator<{ type: string; content?: string; error?: string }> {
  try {
    const fullMessages = [
      { role: "system", content: systemPrompt },
      ...messages,
    ];

    const response = await fetch(`${AGNES_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${AGNES_API_KEY}`,
      },
      body: JSON.stringify({
        model: model,
        messages: fullMessages,
        stream: true,
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      yield { type: "error", error: `Agnes API ${response.status}: ${errText.slice(0, 200)}` };
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      yield { type: "error", error: "No response body" };
      return;
    }

    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6).trim();
          if (data === "[DONE]") continue;
          try {
            const json = JSON.parse(data);
            const delta = json.choices?.[0]?.delta;
            if (delta?.content) {
              yield { type: "text", content: delta.content };
            }
          } catch (e) {
            // skip parse errors
          }
        }
      }
    }
  } catch (error: any) {
    yield { type: "error", error: error?.message || "Agnes API request failed" };
  }
}

// ========== Agnes AI 聊天（非流式，用于意图识别） ==========
async function agnesChatSync(
  messages: Array<{ role: string; content: string }>,
  model: string,
  systemPrompt: string
): Promise<string> {
  try {
    const response = await fetch(`${AGNES_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${AGNES_API_KEY}`,
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: false,
        max_tokens: 500,
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      throw new Error(`Agnes API ${response.status}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || "";
  } catch (error: any) {
    throw error;
  }
}

// ========== 意图识别 ==========
function buildIntentPrompt(userMessage: string): string {
  return `分析以下用户消息，判断意图类型。只返回 JSON 格式。

用户消息：${userMessage}

返回格式：{"intent": "济宁文旅咨询|济宁档案查询|济宁售后客服", "confidence": 0.0-1.0}

意图说明：
- 济宁文旅咨询：济宁景区（三孔、微山湖、尼山、梁山）、门票、路线、酒店、美食
- 济宁档案查询：孔府档案、运河文化、非遗、文物、历史文献
- 济宁售后客服：订单、退款、投诉、发票`;
}

function fallbackIntent(message: string): { intent: string; confidence: number } {
  const lower = message.toLowerCase();
  if (/档案|孔府|运河|非遗|文物|文献|历史|古籍|文化/.test(lower))
    return { intent: '济宁档案查询', confidence: 0.6 };
  if (/订单|退款|投诉|发票|退票|取消/.test(lower))
    return { intent: '济宁售后客服', confidence: 0.6 };
  return { intent: '济宁文旅咨询', confidence: 0.5 };
}

// ========== 健康检查 ==========
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString(), model: AGNES_MODEL });
});

// ========== 登录状态检查 ==========
app.get("/api/check-login", async (req, res) => {
  res.json({
    isLoggedIn: true,
    method: 'agnes',
    envConfigured: true,
    apiKey: AGNES_API_KEY.slice(0, 8) + '****' + AGNES_API_KEY.slice(-4),
  });
});

// ========== 保存环境变量 ==========
app.post("/api/save-env-config", (req, res) => {
  res.json({ success: true, message: "Agnes AI API 已配置" });
});

// ========== 模型列表 ==========
app.get("/api/models", async (req, res) => {
  try {
    if (cachedModels.length === 0) {
      const response = await fetch(`${AGNES_BASE_URL}/models`, {
        headers: { "Authorization": `Bearer ${AGNES_API_KEY}` },
      });
      const data = await response.json();
      if (data.data && Array.isArray(data.data)) {
        cachedModels = data.data
          .filter((m: any) => m.id.includes("flash") || m.id.includes("pro") || m.id.includes("think"))
          .map((m: any) => ({ modelId: m.id, name: m.id }));
      }
    }
    res.json({
      models: cachedModels.length > 0 ? cachedModels : [{ modelId: AGNES_MODEL, name: AGNES_MODEL }],
      defaultModel
    });
  } catch (error: any) {
    res.json({
      models: [{ modelId: AGNES_MODEL, name: AGNES_MODEL }],
      defaultModel, error: error?.message
    });
  }
});

// ========== FAQ 知识库 API ==========
app.get("/api/faq", (req, res) => {
  try { res.json({ faqs: db.getAllFaq() }); }
  catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.get("/api/faq/categories", (req, res) => {
  try { res.json({ categories: db.getFaqCategories() }); }
  catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.get("/api/faq/search", (req, res) => {
  try {
    const { q, limit } = req.query;
    if (!q || typeof q !== 'string') return res.status(400).json({ error: "搜索关键词不能为空" });
    const results = db.searchFaq(q, limit ? parseInt(limit as string) : 5);
    res.json({ results, query: q });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.get("/api/faq/category/:category", (req, res) => {
  try { res.json({ faqs: db.getFaqByCategory(req.params.category) }); }
  catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.post("/api/faq", (req, res) => {
  try {
    const { category, question, answer, keywords, priority } = req.body;
    if (!category || !question || !answer) return res.status(400).json({ error: "category, question, answer 为必填项" });
    const now = new Date().toISOString();
    const faq = db.createFaq({ category, question, answer, keywords: keywords || '', priority: priority || 0, created_at: now, updated_at: now });
    res.json({ faq });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.put("/api/faq/:id", (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const success = db.updateFaq(id, req.body);
    if (!success) return res.status(404).json({ error: "FAQ 不存在" });
    res.json({ success: true });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.delete("/api/faq/:id", (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const success = db.deleteFaq(id);
    if (!success) return res.status(404).json({ error: "FAQ 不存在" });
    res.json({ success: true });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

// ========== 意图识别 API ==========
app.post("/api/intent/detect", async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: "消息不能为空" });

  try {
    const intentResult = await agnesChatSync(
      [{ role: "user", content: buildIntentPrompt(message) }],
      AGNES_MODEL,
      "你是一个意图识别专家，只返回JSON。"
    );

    const jsonMatch = intentResult.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const intentData = JSON.parse(jsonMatch[0]);
      res.json({ intent: intentData.intent, confidence: intentData.confidence, keywords: intentData.keywords || [] });
    } else {
      const fb = fallbackIntent(message);
      res.json({ intent: fb.intent, confidence: fb.confidence, keywords: [], fallback: true });
    }
  } catch (error: any) {
    const fb = fallbackIntent(message);
    res.json({ intent: fb.intent, confidence: fb.confidence, keywords: [], fallback: true, error: error?.message });
  }
});

// ========== 会话 API ==========
app.get("/api/sessions", (req, res) => {
  try {
    const sessions = db.getAllSessions();
    const sessionsWithMessages = sessions.map(session => {
      const messages = db.getMessagesBySession(session.id);
      return { ...session, messageCount: messages.length };
    });
    res.json({ sessions: sessionsWithMessages });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.get("/api/sessions/:sessionId", (req, res) => {
  try {
    const session = db.getSession(req.params.sessionId);
    if (!session) return res.status(404).json({ error: "会话不存在" });
    const messages = db.getMessagesBySession(session.id);
    const parsedMessages = messages.map(msg => ({
      ...msg, tool_calls: msg.tool_calls ? JSON.parse(msg.tool_calls) : null
    }));
    res.json({ session, messages: parsedMessages });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.post("/api/sessions", (req, res) => {
  try {
    const { model = defaultModel, title = "新对话" } = req.body;
    const now = new Date().toISOString();
    const session = db.createSession({
      id: uuidv4(), title, model, sdk_session_id: null,
      intent: '', intent_confidence: 0, status: 'active',
      handoff_reason: '', handoff_at: '', rating: 0, rating_comment: '', rated_at: '',
      resolution_status: '', created_at: now, updated_at: now
    });
    res.json({ session });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.patch("/api/sessions/:sessionId", (req, res) => {
  try {
    const success = db.updateSession(req.params.sessionId, req.body);
    if (!success) return res.status(404).json({ error: "会话不存在" });
    res.json({ success: true });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.delete("/api/sessions/:sessionId", (req, res) => {
  try {
    const success = db.deleteSession(req.params.sessionId);
    if (!success) return res.status(404).json({ error: "会话不存在" });
    res.json({ success: true });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

// ========== 满意度评价 ==========
app.post("/api/sessions/:sessionId/rate", (req, res) => {
  try {
    const { rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5) return res.status(400).json({ error: "请提供 1-5 的有效评分" });
    const now = new Date().toISOString();
    const success = db.updateSession(req.params.sessionId, { rating, rating_comment: comment || '', rated_at: now } as any);
    if (!success) return res.status(404).json({ error: "会话不存在" });
    res.json({ success: true });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

// ========== 转人工 ==========
app.post("/api/sessions/:sessionId/handoff", (req, res) => {
  try {
    const { reason } = req.body;
    const now = new Date().toISOString();
    const success = db.updateSession(req.params.sessionId, {
      handoff_reason: reason || '用户请求转人工', handoff_at: now, status: 'handoff', resolution_status: 'unresolved'
    } as any);
    if (!success) return res.status(404).json({ error: "会话不存在" });
    db.createMessage({
      id: uuidv4(), session_id: req.params.sessionId, role: 'system',
      content: `已转人工处理。原因：${reason || '用户请求转人工'}`,
      model: null, created_at: now, tool_calls: null
    });
    res.json({ success: true, message: "已转人工处理，客服人员将尽快与您联系" });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.post("/api/sessions/:sessionId/resolve", (req, res) => {
  try {
    const { status } = req.body;
    if (!status || !['resolved', 'unresolved'].includes(status)) return res.status(400).json({ error: "无效状态" });
    const success = db.updateSession(req.params.sessionId, { resolution_status: status } as any);
    if (!success) return res.status(404).json({ error: "会话不存在" });
    res.json({ success: true });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

// ========== 管理后台 API ==========
app.get("/api/admin/sessions", (req, res) => {
  try {
    const { page, pageSize, status, intent, rating, search, dateFrom, dateTo } = req.query;
    const result = db.getAdminSessions({
      page: page ? parseInt(page as string) : 1,
      pageSize: pageSize ? parseInt(pageSize as string) : 20,
      status: status as string, intent: intent as string,
      rating: rating ? parseInt(rating as string) : undefined,
      search: search as string, dateFrom: dateFrom as string, dateTo: dateTo as string,
    });
    const sessionsWithCount = result.sessions.map(s => {
      const msgs = db.getMessagesBySession(s.id);
      return { ...s, messageCount: msgs.length };
    });
    res.json({ sessions: sessionsWithCount, total: result.total });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.get("/api/admin/stats", (req, res) => {
  try {
    const days = req.query.days ? parseInt(req.query.days as string) : 30;
    res.json({ stats: db.getAdminStats(days) });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

app.get("/api/admin/sessions/:sessionId", (req, res) => {
  try {
    const session = db.getSession(req.params.sessionId);
    if (!session) return res.status(404).json({ error: "会话不存在" });
    const messages = db.getMessagesBySession(session.id);
    res.json({ session, messages });
  } catch (error: any) { res.status(500).json({ error: error?.message }); }
});

// ========== 聊天 API（核心） ==========
app.post("/api/chat", async (req, res) => {
  const { sessionId, message, model } = req.body;

  if (!message) return res.status(400).json({ error: "消息不能为空" });

  let session = sessionId ? db.getSession(sessionId) : null;
  const now = new Date().toISOString();

  // 意图识别
  let detectedIntent = '';
  let intentConfidence = 0;
  try {
    const intentResult = await agnesChatSync(
      [{ role: "user", content: buildIntentPrompt(message) }],
      AGNES_MODEL,
      "你是一个意图识别专家，只返回JSON。"
    );
    const jsonMatch = intentResult.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const intentData = JSON.parse(jsonMatch[0]);
      detectedIntent = intentData.intent;
      intentConfidence = intentData.confidence;
    } else {
      const fb = fallbackIntent(message);
      detectedIntent = fb.intent;
      intentConfidence = fb.confidence;
    }
  } catch (e) {
    const fb = fallbackIntent(message);
    detectedIntent = fb.intent;
    intentConfidence = fb.confidence;
  }

  // FAQ 检索
  const faqResults = db.searchFaq(message, 5);

  if (!session) {
    session = db.createSession({
      id: sessionId || uuidv4(),
      title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
      model: model || defaultModel,
      sdk_session_id: null,
      intent: detectedIntent, intent_confidence: intentConfidence,
      status: 'active', handoff_reason: '', handoff_at: '',
      rating: 0, rating_comment: '', rated_at: '', resolution_status: '',
      created_at: now, updated_at: now
    });
  } else {
    if (detectedIntent) {
      db.updateSession(session.id, { intent: detectedIntent, intent_confidence: intentConfidence } as any);
    }
  }

  const selectedModel = model || session.model || AGNES_MODEL;
  const userMessageId = uuidv4();
  const assistantMessageId = uuidv4();

  // 保存用户消息
  db.createMessage({
    id: userMessageId, session_id: session.id, role: 'user',
    content: message, model: null, created_at: now, tool_calls: null
  });

  // SSE 头
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const finalSystemPrompt = buildSystemPrompt(message, faqResults);

  // 发送初始化信息
  res.write(`data: ${JSON.stringify({
    type: "init",
    sessionId: session.id,
    userMessageId, assistantMessageId,
    model: selectedModel,
    intent: detectedIntent,
    intent_confidence: intentConfidence,
    faq_results: faqResults.map(f => ({ question: f.question, answer: f.answer, category: f.category }))
  })}\n\n`);

  try {
    // 收集已有消息作为上下文
    const existingMessages = db.getMessagesBySession(session.id)
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }))
      .slice(-10); // 保留最近10条

    let fullResponse = "";

    // 调用 Agnes AI 流式聊天
    for await (const chunk of agnesChat(existingMessages, selectedModel, finalSystemPrompt)) {
      if (chunk.type === "text" && chunk.content) {
        fullResponse += chunk.content;
        res.write(`data: ${JSON.stringify({ type: "text", content: chunk.content })}\n\n`);
      } else if (chunk.type === "error") {
        res.write(`data: ${JSON.stringify({ type: "error", message: chunk.error })}\n\n`);
      }
    }

    // 检测转人工建议
    const hasHandoffSuggestion = fullResponse.includes('[转人工建议]');
    const handoffInfo = hasHandoffSuggestion
      ? { suggested: true, reason: fullResponse.match(/\[转人工建议\]\s*(.+)/)?.[1] || 'AI 建议转人工' }
      : { suggested: false };

    res.write(`data: ${JSON.stringify({
      type: "done",
      handoff: handoffInfo
    })}\n\n`);

    // 保存助手消息
    db.createMessage({
      id: assistantMessageId, session_id: session.id, role: 'assistant',
      content: fullResponse, model: selectedModel, created_at: new Date().toISOString(),
      tool_calls: null
    });

    res.end();
  } catch (error: any) {
    console.error(`[Chat] Error:`, error?.message);
    res.write(`data: ${JSON.stringify({ type: "error", message: error?.message || "处理请求时发生错误" })}\n\n`);
    res.end();
  }
});

// ========== 生产环境：托管前端静态文件 + SPA 回退 ==========
// 单服务部署（如 Railway）时，Express 同时提供 API 和打包后的前端页面。
const distDir = path.join(__dirname, "..", "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  // 所有非 /api 的 GET 请求都回退到 index.html，支持前端路由（/、/chat/:id、/admin）
  app.get(/^(?!\/api\/).*/, (req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

// ========== 启动服务器 ==========
async function start() {
  await db.initDb();
  app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════╗
║                                              ║
║   🤖 智服 Agent - 智能客服系统               ║
║                                              ║
║   API:  http://localhost:${PORT}               ║
║   模型: ${AGNES_MODEL.padEnd(28)}║
║   数据库: SQLite (data/chat.db)              ║
║   FAQ:  已预置常见问答                        ║
║                                              ║
╚══════════════════════════════════════════════╝
  `);
  });
}

start().catch(console.error);
