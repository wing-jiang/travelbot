import initSqlJs, { Database as SqlJsDatabase, SqlJsStatic } from 'sql.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'chat.db');
const dataDir = path.dirname(dbPath);

// 确保 data 目录存在
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let db: SqlJsDatabase;
let SQL: SqlJsStatic;

// 保存数据库到文件
function saveDb() {
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  } catch (e) {
    console.error('[DB] Failed to save database:', e);
  }
}

// 初始化数据库
export async function initDb(): Promise<void> {
  SQL = await initSqlJs();

  // 尝试加载已有数据库
  if (fs.existsSync(dbPath)) {
    try {
      const fileBuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(fileBuffer);
      console.log('[DB] Loaded existing database');
    } catch (e) {
      console.log('[DB] Failed to load, creating new database');
      db = new SQL.Database();
    }
  } else {
    db = new SQL.Database();
    console.log('[DB] Created new database');
  }

  // 创建表
  db.run(`PRAGMA journal_mode = WAL`);

  db.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      model TEXT NOT NULL,
      sdk_session_id TEXT,
      intent TEXT DEFAULT '',
      intent_confidence REAL DEFAULT 0,
      status TEXT DEFAULT 'active',
      handoff_reason TEXT DEFAULT '',
      handoff_at TEXT DEFAULT '',
      rating INTEGER DEFAULT 0,
      rating_comment TEXT DEFAULT '',
      rated_at TEXT DEFAULT '',
      resolution_status TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
      content TEXT NOT NULL,
      model TEXT,
      created_at TEXT NOT NULL,
      tool_calls TEXT,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS faq (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      keywords TEXT DEFAULT '',
      priority INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT DEFAULT 'admin',
      created_at TEXT NOT NULL
    )
  `);

  // 索引
  db.run(`CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_sessions_intent ON sessions(intent)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_faq_category ON faq(category)`);

  // 数据库迁移：兼容旧表结构
  try {
    const tableInfo = db.exec("PRAGMA table_info(sessions)");
    if (tableInfo.length > 0) {
      const columns = tableInfo[0].values.map(row => row[1] as string);
      const neededCols = ['intent', 'intent_confidence', 'status', 'handoff_reason', 'handoff_at', 'rating', 'rating_comment', 'rated_at', 'resolution_status'];
      for (const col of neededCols) {
        if (!columns.includes(col)) {
          const typeMap: Record<string, string> = {
            'intent': "TEXT DEFAULT ''",
            'intent_confidence': 'REAL DEFAULT 0',
            'status': "TEXT DEFAULT 'active'",
            'handoff_reason': "TEXT DEFAULT ''",
            'handoff_at': "TEXT DEFAULT ''",
            'rating': 'INTEGER DEFAULT 0',
            'rating_comment': "TEXT DEFAULT ''",
            'rated_at': "TEXT DEFAULT ''",
            'resolution_status': "TEXT DEFAULT ''",
          };
          db.run(`ALTER TABLE sessions ADD COLUMN ${col} ${typeMap[col]}`);
          console.log(`[DB] Added ${col} column to sessions table`);
        }
      }
    }
  } catch (e) {
    // 忽略迁移错误
  }

  saveDb();

  // 初始化 FAQ 种子数据
  seedFaqIfEmpty();

  console.log('[DB] Database initialized successfully');
}

// ========== 类型定义 ==========
export interface DbSession {
  id: string;
  title: string;
  model: string;
  sdk_session_id: string | null;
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
}

export interface DbMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model: string | null;
  created_at: string;
  tool_calls: string | null;
}

export interface DbFaq {
  id: number;
  category: string;
  question: string;
  answer: string;
  keywords: string;
  priority: number;
  created_at: string;
  updated_at: string;
}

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

// ========== 辅助函数 ==========
function queryAll<T>(sql: string, params: any[] = []): T[] {
  const stmt = db.prepare(sql);
  if (params.length > 0) stmt.bind(params);
  const results: T[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return results;
}

function queryOne<T>(sql: string, params: any[] = []): T | undefined {
  const results = queryAll<T>(sql, params);
  return results.length > 0 ? results[0] : undefined;
}

function run(sql: string, params: any[] = []): void {
  db.run(sql, params);
  saveDb();
}

// ========== 会话操作 ==========
export function getAllSessions(): DbSession[] {
  return queryAll<DbSession>('SELECT * FROM sessions ORDER BY updated_at DESC');
}

export function getSession(id: string): DbSession | undefined {
  return queryOne<DbSession>('SELECT * FROM sessions WHERE id = ?', [id]);
}

export function createSession(session: DbSession): DbSession {
  // 如果已存在，直接返回
  const existing = getSession(session.id);
  if (existing) return existing;

  run(
    `INSERT INTO sessions (id, title, model, sdk_session_id, intent, intent_confidence,
      status, handoff_reason, handoff_at, rating, rating_comment, rated_at,
      resolution_status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      session.id, session.title, session.model, session.sdk_session_id,
      session.intent || '', session.intent_confidence || 0,
      session.status || 'active', session.handoff_reason || '', session.handoff_at || '',
      session.rating || 0, session.rating_comment || '', session.rated_at || '',
      session.resolution_status || '', session.created_at, session.updated_at
    ]
  );
  return session;
}

export function updateSession(id: string, updates: Partial<DbSession>): boolean {
  const fields: string[] = [];
  const values: any[] = [];

  const allowedFields = ['title', 'model', 'sdk_session_id', 'intent', 'intent_confidence',
    'status', 'handoff_reason', 'handoff_at', 'rating', 'rating_comment', 'rated_at',
    'resolution_status'];

  for (const field of allowedFields) {
    if ((updates as any)[field] !== undefined) {
      fields.push(`${field} = ?`);
      values.push((updates as any)[field]);
    }
  }

  if (fields.length === 0) return false;

  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);

  run(`UPDATE sessions SET ${fields.join(', ')} WHERE id = ?`, values);
  return true;
}

export function deleteSession(id: string): boolean {
  // sql.js doesn't have changes() easily, so we check first
  const existed = getSession(id);
  if (!existed) return false;
  run('DELETE FROM sessions WHERE id = ?', [id]);
  return true;
}

// ========== 消息操作 ==========
export function getMessagesBySession(sessionId: string): DbMessage[] {
  return queryAll<DbMessage>('SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC', [sessionId]);
}

export function createMessage(message: DbMessage): DbMessage {
  run(
    `INSERT INTO messages (id, session_id, role, content, model, created_at, tool_calls)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [message.id, message.session_id, message.role, message.content, message.model, message.created_at, message.tool_calls]
  );
  run('UPDATE sessions SET updated_at = ? WHERE id = ?', [new Date().toISOString(), message.session_id]);
  return message;
}

export function updateMessage(id: string, updates: Partial<Pick<DbMessage, 'content' | 'tool_calls'>>): boolean {
  const fields: string[] = [];
  const values: any[] = [];

  if (updates.content !== undefined) { fields.push('content = ?'); values.push(updates.content); }
  if (updates.tool_calls !== undefined) { fields.push('tool_calls = ?'); values.push(updates.tool_calls); }

  if (fields.length === 0) return false;
  values.push(id);

  run(`UPDATE messages SET ${fields.join(', ')} WHERE id = ?`, values);
  return true;
}

export function createMessages(messages: DbMessage[]): void {
  const stmt = db.prepare(
    `INSERT INTO messages (id, session_id, role, content, model, created_at, tool_calls)
    VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  for (const msg of messages) {
    stmt.run([msg.id, msg.session_id, msg.role, msg.content, msg.model, msg.created_at, msg.tool_calls]);
  }
  stmt.free();
  saveDb();
}

// ========== FAQ 知识库操作 ==========
export function getAllFaq(): DbFaq[] {
  return queryAll<DbFaq>('SELECT * FROM faq ORDER BY priority DESC, id ASC');
}

export function searchFaq(query: string, limit: number = 5): DbFaq[] {
  const terms = query.toLowerCase().split(/\s+/).filter(t => t.length > 0);
  if (terms.length === 0) return [];

  const conditions = terms.map(() =>
    '(LOWER(question) LIKE ? OR LOWER(answer) LIKE ? OR LOWER(keywords) LIKE ?)'
  );
  const params: string[] = [];
  for (const term of terms) {
    params.push(`%${term}%`, `%${term}%`, `%${term}%`);
  }

  const sql = `SELECT * FROM faq WHERE ${conditions.join(' AND ')} ORDER BY priority DESC LIMIT ?`;
  params.push(String(limit));

  return queryAll<DbFaq>(sql, params);
}

export function getFaqByCategory(category: string): DbFaq[] {
  return queryAll<DbFaq>('SELECT * FROM faq WHERE category = ? ORDER BY priority DESC', [category]);
}

export function createFaq(faq: Omit<DbFaq, 'id'>): DbFaq {
  run(
    `INSERT INTO faq (category, question, answer, keywords, priority, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [faq.category, faq.question, faq.answer, faq.keywords, faq.priority, faq.created_at, faq.updated_at]
  );
  // Get last inserted id
  const result = queryOne<any>('SELECT last_insert_rowid() as id');
  return { ...faq, id: result?.id || 0 };
}

export function updateFaq(id: number, updates: Partial<DbFaq>): boolean {
  const fields: string[] = [];
  const values: any[] = [];

  const allowedFields = ['category', 'question', 'answer', 'keywords', 'priority'];
  for (const field of allowedFields) {
    if ((updates as any)[field] !== undefined) {
      fields.push(`${field} = ?`);
      values.push((updates as any)[field]);
    }
  }

  if (fields.length === 0) return false;
  fields.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);

  const existed = queryOne<DbFaq>('SELECT * FROM faq WHERE id = ?', [id]);
  if (!existed) return false;

  run(`UPDATE faq SET ${fields.join(', ')} WHERE id = ?`, values);
  return true;
}

export function deleteFaq(id: number): boolean {
  const existed = queryOne<DbFaq>('SELECT * FROM faq WHERE id = ?', [id]);
  if (!existed) return false;
  run('DELETE FROM faq WHERE id = ?', [id]);
  return true;
}

export function getFaqCategories(): string[] {
  const rows = queryAll<{ category: string }>('SELECT DISTINCT category FROM faq ORDER BY category');
  return rows.map(r => r.category);
}

// ========== 管理后台统计 ==========
export function getAdminStats(days: number = 30): AdminStats {
  const now = new Date();
  const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

  const totalCount = queryOne<any>('SELECT COUNT(*) as count FROM sessions WHERE created_at >= ?', [since])?.count || 0;
  const resolvedCount = queryOne<any>("SELECT COUNT(*) as count FROM sessions WHERE resolution_status = 'resolved' AND created_at >= ?", [since])?.count || 0;
  const unresolvedCount = queryOne<any>("SELECT COUNT(*) as count FROM sessions WHERE resolution_status = 'unresolved' AND created_at >= ?", [since])?.count || 0;
  const handoffCount = queryOne<any>("SELECT COUNT(*) as count FROM sessions WHERE handoff_reason != '' AND created_at >= ?", [since])?.count || 0;
  const avgRating = queryOne<any>('SELECT AVG(rating) as avg FROM sessions WHERE rating > 0 AND created_at >= ?', [since])?.avg || 0;

  const rating_distribution = queryAll<{ rating: number; count: number }>(
    'SELECT rating, COUNT(*) as count FROM sessions WHERE rating > 0 AND created_at >= ? GROUP BY rating ORDER BY rating',
    [since]
  );

  const intent_distribution = queryAll<{ intent: string; count: number }>(
    "SELECT intent, COUNT(*) as count FROM sessions WHERE intent != '' AND created_at >= ? GROUP BY intent ORDER BY count DESC",
    [since]
  );

  const daily_conversations = queryAll<{ date: string; count: number }>(
    'SELECT DATE(created_at) as date, COUNT(*) as count FROM sessions WHERE created_at >= ? GROUP BY DATE(created_at) ORDER BY date',
    [since]
  );

  const satisfaction_trend = queryAll<{ date: string; avg_rating: number }>(
    'SELECT DATE(created_at) as date, AVG(rating) as avg_rating FROM sessions WHERE rating > 0 AND created_at >= ? GROUP BY DATE(created_at) ORDER BY date',
    [since]
  );

  return {
    total_conversations: totalCount,
    resolved_count: resolvedCount,
    unresolved_count: unresolvedCount,
    handoff_count: handoffCount,
    avg_rating: Math.round(avgRating * 10) / 10,
    rating_distribution,
    intent_distribution,
    daily_conversations,
    satisfaction_trend
  };
}

export function getAdminSessions(options: {
  page?: number; pageSize?: number; status?: string; intent?: string;
  rating?: number; search?: string; dateFrom?: string; dateTo?: string;
} = {}): { sessions: DbSession[]; total: number } {
  const { page = 1, pageSize = 20, status, intent, rating, search, dateFrom, dateTo } = options;

  const conditions: string[] = [];
  const params: any[] = [];

  if (status) { conditions.push('status = ?'); params.push(status); }
  if (intent) { conditions.push('intent = ?'); params.push(intent); }
  if (rating !== undefined && rating > 0) { conditions.push('rating = ?'); params.push(rating); }
  if (search) { conditions.push('(title LIKE ? OR id LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
  if (dateFrom) { conditions.push('created_at >= ?'); params.push(dateFrom); }
  if (dateTo) { conditions.push('created_at <= ?'); params.push(dateTo); }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const total = queryOne<any>(`SELECT COUNT(*) as count FROM sessions ${whereClause}`, params)?.count || 0;

  const offset = (page - 1) * pageSize;
  const sessions = queryAll<DbSession>(
    `SELECT * FROM sessions ${whereClause} ORDER BY updated_at DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return { sessions, total };
}

// ========== 管理员操作 ==========
export function verifyAdmin(username: string, password: string): boolean {
  if (username === 'admin' && password === 'admin123') return true;
  const row = queryOne<{ password_hash: string }>('SELECT password_hash FROM admin_users WHERE username = ?', [username]);
  return row?.password_hash === password;
}

// ========== 种子数据 ==========
function seedFaqIfEmpty(): void {
  const count = queryOne<any>('SELECT COUNT(*) as count FROM faq')?.count || 0;
  if (count > 0) return;

  const now = new Date().toISOString();
  const faqs = [
    // 济宁文旅咨询
    ['济宁文旅咨询', '三孔门票多少钱？', '三孔（孔庙、孔府、孔林）门票：\n- **联票**：140元/人\n- **孔庙**：80元\n- **孔府**：60元\n- **孔林**：40元\n\n**优惠政策**：\n- 60岁以上老人免费\n- 学生半价\n- 1.4米以下儿童免费\n\n建议提前在"曲阜三孔"官方公众号预约。', '三孔,门票,价格,孔庙,孔府,孔林,多少钱', 10],
    ['济宁文旅咨询', '尼山圣境门票和开放时间？', '**尼山圣境**（孔子诞生地）：\n- 门票：120元/人（含金声玉振演出）\n- 开放时间：9:00-17:00（旺季至18:00）\n- 地址：曲阜市尼山镇\n\n**推荐体验**：\n1. 72米高孔子铜像\n2. 《金声玉振》大型演艺\n3. 大学堂（儒学文化体验）', '尼山,圣境,门票,开放时间,孔子', 10],
    ['济宁文旅咨询', '微山湖怎么玩？', '**微山湖国家湿地公园**：\n- 门票：60元（含船票套餐120元）\n- 特色：北方最大淡水湖，荷花胜地\n- **推荐玩法**：\n  1. 乘船游湖，赏荷花（7-8月最佳）\n  2. 微山岛铁道游击队纪念园\n  3. 品微山湖四鼻鲤鱼、咸鸭蛋\n\n交通：济宁市区驾车约1小时。', '微山湖,湿地,荷花,船票,游玩', 9],
    ['济宁文旅咨询', '水泊梁山景区攻略？', '**水泊梁山风景区**（4A）：\n- 门票：75元\n- 开放时间：8:00-17:00\n- 地址：梁山县越山南路\n\n**必看景点**：\n1. 断金亭—忠义堂—黑风亭\n2. 《水浒传》文化体验\n3. 聚义厅、演武场\n\n建议游玩时间：3-4小时。', '梁山,水泊,水浒,门票,攻略', 8],
    ['济宁文旅咨询', '济宁有哪些推荐路线？', '**济宁文旅精品路线**：\n\n1. **儒学朝圣线**（2-3天）：\n   三孔 → 尼山圣境 → 孟府孟庙\n\n2. **运河文化线**（2天）：\n   济宁运河博物馆 → 南阳古镇 → 微山湖\n\n3. **水浒英雄线**（1-2天）：\n   水泊梁山 → 腊山国家森林公园\n\n4. **山水生态线**（2天）：\n   峄山 → 泉林泉群 → 微山湖', '路线,推荐,攻略,行程,旅游', 9],
    ['济宁文旅咨询', '济宁特色美食有哪些？', '**济宁特色美食**：\n- **孔府菜**：诗礼银杏、孔府酥锅、一品锅\n- **甏肉干饭**：济宁标志性小吃\n- **微山湖四鼻鲤鱼**：湖鲜代表\n- **糁汤**：传统早餐饮品\n- **玉堂酱菜**：百年老字号\n\n推荐去处：\n- 万达美食街\n- 古槐夜市\n- 微山湖鱼馆', '美食,小吃,特色,吃什么,孔府菜,甏肉', 7],
    ['济宁文旅咨询', '济宁节庆活动有哪些？', '**济宁年度节庆**：\n\n- **国际孔子文化节**（9月28日）：祭孔大典，全球瞩目\n- **尼山世界文明论坛**（偶数年9月）：世界文明对话\n- **微山湖荷花节**（7-8月）：赏荷、龙舟\n- **梁山武林大会**（4月）：水浒武术文化\n- **曲阜春晚**：非遗民俗展演', '节庆,活动,节日,孔子文化节,荷花', 6],

    // 济宁档案查询
    ['济宁档案查询', '孔府档案怎么查询？', '**孔府档案**查询途径：\n\n孔府档案是中国现存最完整的贵族家族档案，共30多万件。\n\n1. **曲阜孔子博物馆**：现场查阅（需预约）\n2. **中国第一历史档案馆**：部分数字化\n3. **曲阜师范大学图书馆**：学术研究\n4. 本系统档案检索（在线查询）\n\n可按年代、类别检索。', '孔府档案,查询,文献,资料', 10],
    ['济宁档案查询', '运河文化档案在哪查？', '**济宁运河文化档案**：\n\n济宁是京杭大运河重要枢纽，"运河之都"。\n\n1. **济宁运河文化博物馆**（免费开放）\n2. **济宁市档案馆**：运河工程档案\n3. **中国大运河博物馆**（扬州）\n4. 本系统档案板块\n\n可查：运河河道图、钞关档案、漕运记录等。', '运河,档案,文化,查询,漕运', 9],
    ['济宁档案查询', '济宁非遗项目有哪些？', '**济宁国家级非遗**（部分）：\n\n1. **祭孔大典**：曲阜祭孔乐舞\n2. **曲阜楷木雕刻**：传统技艺\n3. **嘉祥鲁锦**：民间织造\n4. **微山湖端鼓腔**：渔家民歌\n5. **梁山武术**：传统体育\n6. **兖州花棍舞**：民间舞蹈\n\n省级非遗60余项，市级300余项。', '非遗,文化,传统,技艺,祭孔,武术', 8],
    ['济宁档案查询', '济宁文物信息怎么查？', '**济宁文物查询**：\n\n济宁拥有全国重点文保单位39处。\n\n1. **济宁市文物局**官网\n2. **曲阜孔子博物馆**藏品数据库\n3. **山东省文物数字博物馆**\n4. 本系统档案检索\n\n可查：\n- 三孔（世界文化遗产）\n- 大运河（世界文化遗产）\n- 贾柏遗址、邾国故城等', '文物,查询,信息,博物馆,遗产', 7],

    // 济宁售后客服
    ['济宁售后客服', '订单在哪里查看？', '登录后在"我的订单"页面查看所有济宁文旅订单，支持按时间、状态筛选。可查看景区门票、酒店、线路等订单详情。', '订单,查看,查询,记录', 10],
    ['济宁售后客服', '如何退款退票？', '**济宁景区退款政策**：\n\n1. 出行前7天以上：全额退款\n2. 出行前3-7天：退款80%\n3. 出行前1-3天：退款50%\n4. 出行前24小时内：不支持退款\n\n在"我的订单"中申请退款，1-3个工作日原路退回。特殊原因请联系人工客服。', '退款,退票,取消,返还', 9],
    ['济宁售后客服', '怎么投诉？', '**济宁文旅投诉渠道**：\n\n1. 在线投诉：当前对话框转人工\n2. 电话投诉：0537-12345（济宁政务服务热线）\n3. 全国旅游热线：12301\n4. 济宁市文化和旅游局官网\n\n我们会在3个工作日内回复处理结果。', '投诉,意见,不满,举报,电话', 8],
    ['济宁售后客服', '发票怎么开？', '在"我的订单"中找到已完成订单，点击"申请发票"，填写抬头和税号。电子发票24小时内发送至邮箱。如需纸质发票请联系人工客服。', '发票,开票,抬头,税号', 7],
  ];

  const stmt = db.prepare(
    `INSERT INTO faq (category, question, answer, keywords, priority, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  for (const faq of faqs) {
    stmt.run([...faq, now, now]);
  }
  stmt.free();
  saveDb();
  console.log(`[DB] Seeded ${faqs.length} FAQ entries`);
}

export function clearAllData(): void {
  db.run('DELETE FROM messages');
  db.run('DELETE FROM sessions');
  saveDb();
}
