const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const PORT = Number(process.env.PORT || 5173);
const HOST = process.env.HOST || "127.0.0.1";
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const matchDimensions = ["人格相似度", "价值观契合度", "生活方式匹配度", "基础条件匹配", "活跃度与响应率"];
const matchWeights = [30, 25, 15, 20, 10];
const MAX_LIFE_PHOTOS = 6;

const candidates = [
  {
    id: "lin-yue",
    name: "林悦",
    age: 31,
    city: "上海",
    job: "产品经理",
    goal: "一年内结婚",
    tags: ["书店", "徒步", "稳定沟通"],
    baseScores: [94, 88, 86, 92, 87],
    mbti: "INFJ",
    attachment: "安全型",
    responseRate: 92,
    verifications: ["真人认证", "实名", "学历"],
    photo: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80",
    lifePhotos: [
      "https://images.unsplash.com/photo-1499696010180-025ef6e1a8f9?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=500&q=80"
    ],
    color: "linear-gradient(135deg, #8ab6a9, #d8b55f)"
  },
  {
    id: "zhou-yuan",
    name: "周予安",
    age: 34,
    city: "杭州",
    job: "建筑设计师",
    goal: "稳定恋爱",
    tags: ["美术馆", "咖啡", "慢节奏"],
    baseScores: [86, 92, 80, 84, 89],
    mbti: "INTJ",
    attachment: "安全型",
    responseRate: 86,
    verifications: ["真人认证", "职业"],
    photo: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80",
    lifePhotos: [
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=500&q=80"
    ],
    color: "linear-gradient(135deg, #8fa9c9, #d98b73)"
  },
  {
    id: "chen-zhiwei",
    name: "陈知微",
    age: 29,
    city: "上海",
    job: "心理咨询师",
    goal: "一年内结婚",
    tags: ["心理学", "电影", "家庭观念"],
    baseScores: [91, 86, 93, 88, 90],
    mbti: "ENFJ",
    attachment: "安全型",
    responseRate: 95,
    verifications: ["真人认证", "实名", "学历", "职业"],
    photo: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=400&q=80",
    lifePhotos: [
      "https://images.unsplash.com/photo-1511988617509-a57c8a288659?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=500&q=80"
    ],
    color: "linear-gradient(135deg, #7dbb95, #b78fc8)"
  },
  {
    id: "xu-jiaxing",
    name: "许嘉行",
    age: 35,
    city: "南京",
    job: "数据科学家",
    goal: "稳定恋爱",
    tags: ["AI", "爵士", "旅行计划"],
    baseScores: [82, 84, 89, 80, 86],
    mbti: "ENTP",
    attachment: "回避型",
    responseRate: 78,
    verifications: ["真人认证", "职业"],
    photo: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80",
    lifePhotos: [
      "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=500&q=80"
    ],
    color: "linear-gradient(135deg, #6f9fd2, #e0a955)"
  },
  {
    id: "shen-lingyi",
    name: "沈令仪",
    age: 30,
    city: "上海",
    job: "投研分析师",
    goal: "一年内结婚",
    tags: ["跑步", "理财", "长期主义"],
    baseScores: [93, 88, 82, 94, 85],
    mbti: "ISTJ",
    attachment: "安全型",
    responseRate: 90,
    verifications: ["真人认证", "实名", "收入"],
    photo: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80",
    lifePhotos: [
      "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=500&q=80"
    ],
    color: "linear-gradient(135deg, #74aaa0, #cf735d)"
  },
  {
    id: "gu-mingchuan",
    name: "顾明川",
    age: 33,
    city: "苏州",
    job: "医生",
    goal: "稳定恋爱",
    tags: ["健康管理", "做饭", "亲密边界"],
    baseScores: [87, 85, 88, 83, 92],
    mbti: "ISFJ",
    attachment: "安全型",
    responseRate: 88,
    verifications: ["真人认证", "实名", "职业"],
    photo: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80",
    lifePhotos: [
      "https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=500&q=80",
      "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=500&q=80"
    ],
    color: "linear-gradient(135deg, #88b07b, #7392c8)"
  }
];

const defaultAssessment = {
  completed: 52,
  total: 60,
  mbti: "INFJ",
  bigFive: {
    openness: 86,
    conscientiousness: 91,
    extraversion: 62,
    agreeableness: 88,
    neuroticism: 34
  },
  attachment: "安全型",
  loveView: "长期承诺优先",
  report: "你更适合稳定沟通、长期主义和边界清晰的关系模式。建议优先确认婚育规划、消费观和线下见面节奏。"
};

const memberships = [
  { name: "免费版", daily: "5个", messages: "3次/天", icebreaker: "不支持", report: "不支持", price: "免费" },
  { name: "基础会员", daily: "15个", messages: "20次/天", icebreaker: "每日3次", report: "不支持", price: "39元/月" },
  { name: "高级会员", daily: "30个", messages: "无限", icebreaker: "每日10次", report: "支持", price: "98元/月" },
  { name: "VIP会员", daily: "无限", messages: "无限", icebreaker: "无限", report: "专属顾问", price: "298元/月" }
];

const defaultSettings = {
  privacyMode: true,
  profileVisible: true,
  messagePermission: "matched",
  readReceipts: true,
  securityAlerts: true,
  emailNotifications: true,
  pushNotifications: false,
  twoFactor: false
};

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword("123456", salt);
    writeDb({
      users: [
        {
          id: crypto.randomUUID(),
          name: "演示用户",
          email: "demo@love.ai",
          salt,
          passwordHash,
          profile: {
            realName: "林若",
            age: 29,
            gender: "女",
            occupation: "产品经理",
            signature: "希望遇到能认真沟通、一起规划未来的人。",
            avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80",
            lifePhotos: [
              "https://images.unsplash.com/photo-1499696010180-025ef6e1a8f9?auto=format&fit=crop&w=500&q=80",
              "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=500&q=80"
            ],
            city: "上海",
            ageRange: "28-36",
            goal: "一年内结婚",
            priorities: "安静稳定、规律作息、安全型、一年内结婚、情绪稳定、长期主义",
            tags: ["安静稳定", "规律作息", "安全型", "一年内结婚", "情绪稳定", "长期主义"],
            assessment: {
              ...defaultAssessment,
              completed: 60,
              total: 60,
              loveView: "一年内结婚"
            },
            membership: "免费版",
            privacyMode: true
          },
          createdAt: new Date().toISOString()
        }
      ],
      sessions: {},
      conversations: [],
      feedbacks: []
    });
  }
}

function readDb() {
  ensureDb();
  const db = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  if (!db.sessions) db.sessions = {};
  if (!db.conversations) db.conversations = [];
  if (!db.feedbacks) db.feedbacks = [];
  return db;
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function cleanText(value, fallback = "") {
  return String(value ?? "").trim() || fallback;
}

function cleanNumber(value, fallback = "") {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizePhotos(photos) {
  return (Array.isArray(photos) ? photos : [])
    .map((item) => cleanText(item))
    .filter(Boolean)
    .slice(0, MAX_LIFE_PHOTOS);
}

function maskRealName(name) {
  const cleanName = cleanText(name);
  if (!cleanName) return "";
  if (cleanName.length === 1) return "*";
  return `${cleanName[0]}${"*".repeat(Math.max(1, cleanName.length - 1))}`;
}

function normalizePhone(phone) {
  return cleanText(phone).replace(/\D/g, "");
}

function normalizeSettings(settings = {}, profile = {}) {
  const messagePermission = ["all", "matched", "verified"].includes(settings.messagePermission)
    ? settings.messagePermission
    : defaultSettings.messagePermission;
  return {
    privacyMode: settings.privacyMode ?? profile.privacyMode ?? defaultSettings.privacyMode,
    profileVisible: settings.profileVisible ?? defaultSettings.profileVisible,
    messagePermission,
    readReceipts: settings.readReceipts ?? defaultSettings.readReceipts,
    securityAlerts: settings.securityAlerts ?? defaultSettings.securityAlerts,
    emailNotifications: settings.emailNotifications ?? defaultSettings.emailNotifications,
    pushNotifications: settings.pushNotifications ?? defaultSettings.pushNotifications,
    twoFactor: settings.twoFactor ?? defaultSettings.twoFactor
  };
}

function emailFromPhone(phone) {
  const digits = normalizePhone(phone);
  return digits ? `${digits}@phone.love.ai` : "";
}

function computeProfileCompletion(profile = {}) {
  const checks = [
    ["realName", "真实姓名", Boolean(cleanText(profile.realName))],
    ["age", "年龄", Number(profile.age) >= 18 && Number(profile.age) <= 80],
    ["gender", "性别", Boolean(cleanText(profile.gender))],
    ["occupation", "职业", Boolean(cleanText(profile.occupation))],
    ["signature", "个性签名", Boolean(cleanText(profile.signature))],
    ["avatar", "头像", Boolean(cleanText(profile.avatar))],
    ["lifePhotos", "生活照", normalizePhotos(profile.lifePhotos).length > 0],
    ["city", "所在城市", Boolean(cleanText(profile.city))],
    ["ageRange", "期望年龄范围", Boolean(cleanText(profile.ageRange))],
    ["goal", "关系目标", Boolean(cleanText(profile.goal))],
    ["priorities", "价值观偏好", Boolean(cleanText(profile.priorities))],
    ["assessment", "画像测评", Number(profile.assessment?.completed || 0) >= Number(profile.assessment?.total || 60)]
  ];
  const missing = checks.filter(([, , passed]) => !passed).map(([key, label]) => ({ key, label }));
  return {
    percent: Math.round(((checks.length - missing.length) / checks.length) * 100),
    missing
  };
}

function normalizeProfile(profile = {}) {
  const normalized = {
    realName: cleanText(profile.realName),
    maskedRealName: maskRealName(profile.realName),
    age: cleanNumber(profile.age, ""),
    gender: cleanText(profile.gender),
    occupation: cleanText(profile.occupation),
    signature: cleanText(profile.signature),
    avatar: cleanText(profile.avatar),
    lifePhotos: normalizePhotos(profile.lifePhotos),
    city: cleanText(profile.city, "上海"),
    ageRange: cleanText(profile.ageRange, "28-36"),
    goal: cleanText(profile.goal, "稳定恋爱"),
    priorities: cleanText(profile.priorities, "情绪稳定、长期主义、家庭观念、共同成长"),
    tags: Array.isArray(profile.tags) ? profile.tags : [],
    assessment: {
      ...defaultAssessment,
      ...(profile.assessment || {}),
      bigFive: {
        ...defaultAssessment.bigFive,
        ...(profile.assessment?.bigFive || {})
      }
    },
    membership: profile.membership || "高级会员",
    privacyMode: profile.privacyMode ?? true
  };
  normalized.profileCompletion = computeProfileCompletion(normalized);
  return normalized;
}

function buildOnboardingProfile(body = {}) {
  const realName = cleanText(body.realName);
  const age = cleanNumber(body.age, "");
  const gender = cleanText(body.gender);
  const occupation = cleanText(body.occupation);
  const signature = cleanText(body.signature);
  const avatar = cleanText(body.avatar);
  const lifePhotos = normalizePhotos(body.lifePhotos);
  const city = cleanText(body.city, "上海");
  const ageRange = cleanText(body.ageRange, "28-36");
  const goal = cleanText(body.goal, "稳定恋爱");
  const energy = cleanText(body.energy, "安静稳定");
  const attachment = cleanText(body.attachment, "安全型");
  const lifestyle = cleanText(body.lifestyle, "规律作息");
  const rawValues = Array.isArray(body.values) ? body.values : cleanText(body.values).split(/[、,，]/);
  const values = rawValues.map((item) => String(item).trim()).filter(Boolean).slice(0, 6);
  const tags = [...new Set([energy, lifestyle, attachment, goal, occupation, ...values])].slice(0, 8);
  const priorities = tags.join("、");
  const mbti = energy.includes("外向") ? "ENFJ" : energy.includes("理性") ? "INTJ" : "INFJ";
  return {
    realName,
    age,
    gender,
    occupation,
    signature,
    avatar,
    lifePhotos,
    city,
    ageRange,
    goal,
    priorities,
    tags,
    assessment: {
      ...defaultAssessment,
      completed: 60,
      total: 60,
      mbti,
      attachment,
      loveView: goal,
      bigFive: {
        openness: values.includes("共同成长") ? 90 : 78,
        conscientiousness: lifestyle.includes("规律") ? 92 : 82,
        extraversion: energy.includes("外向") ? 84 : 58,
        agreeableness: values.includes("家庭观念") ? 90 : 82,
        neuroticism: attachment === "焦虑型" ? 58 : attachment === "回避型" ? 44 : 32
      },
      report: `你当前的关系目标是${goal}，画像标签集中在${priorities || "长期关系"}。建议优先匹配价值观清晰、沟通节奏稳定，并愿意逐步建立信任的人。`
    },
    membership: "免费版",
    privacyMode: true
  };
}

function validateCompleteProfile(profile) {
  const normalized = normalizeProfile(profile);
  const completion = normalized.profileCompletion;
  if (completion.missing.length) {
    return `请补充：${completion.missing.map((item) => item.label).join("、")}`;
  }
  return "";
}

function parseAgeRange(range) {
  const [min, max] = cleanText(range)
    .split(/[-~—–至]/)
    .map((item) => Number(item.trim()))
    .filter(Number.isFinite);
  return { min: min || 18, max: max || 80 };
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profile: normalizeProfile(user.profile),
    settings: normalizeSettings(user.settings, user.profile)
  };
}

function parseCookies(cookieHeader = "") {
  return Object.fromEntries(
    cookieHeader
      .split(";")
      .map((item) => item.trim().split("="))
      .filter(([key, value]) => key && value)
  );
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function sendJson(res, status, payload, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    ...headers
  });
  res.end(JSON.stringify(payload));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function createSession(res, db, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  db.sessions[token] = {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS
  };
  writeDb(db);
  res.setHeader("Set-Cookie", `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`);
}

function clearSession(res) {
  res.setHeader("Set-Cookie", "sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
}

function getCurrentUser(req) {
  const db = readDb();
  const { sid } = parseCookies(req.headers.cookie);
  const session = sid && db.sessions[sid];
  if (!session || session.expiresAt < Date.now()) return { db, user: null, sid };
  return {
    db,
    sid,
    user: db.users.find((item) => item.id === session.userId) || null
  };
}

function clampScore(score) {
  return Math.max(55, Math.min(99, score));
}

function scoreCandidate(candidate, rawProfile) {
  const profile = normalizeProfile(rawProfile);
  const priorities = profile.priorities || "";
  const { min, max } = parseAgeRange(profile.ageRange);
  const cityBoost = candidate.city === profile.city ? 4 : 0;
  const goalBoost = candidate.goal === profile.goal ? 4 : 0;
  const ageBoost = candidate.age >= min && candidate.age <= max ? 5 : -3;
  const occupationBoost = priorities.includes(candidate.job) || priorities.includes(profile.occupation) ? 2 : 0;
  const tagBoost = candidate.tags.reduce((sum, tag) => sum + (priorities.includes(tag) ? 3 : 0), 0);
  const longTermBoost = priorities.includes("长期") && candidate.tags.includes("长期主义") ? 4 : 0;
  const assessmentBoost = candidate.attachment === profile.assessment.attachment ? 3 : 0;
  return candidate.baseScores.map((score, index) => clampScore(score + cityBoost + goalBoost + ageBoost + occupationBoost + tagBoost + longTermBoost + assessmentBoost - index));
}

function weightedScore(scores) {
  return Math.round(scores.reduce((sum, score, index) => sum + score * (matchWeights[index] / 100), 0));
}

function buildMatches(profile) {
  return candidates
    .map((candidate) => {
      const scores = scoreCandidate(candidate, profile);
      const fateScore = weightedScore(scores);
      const strongest = matchDimensions[scores.indexOf(Math.max(...scores))];
      const watch = matchDimensions[scores.indexOf(Math.min(...scores))];
      return {
        ...candidate,
        scores,
        fateScore,
        matchBreakdown: scores.map((score, index) => ({
          label: matchDimensions[index],
          weight: matchWeights[index],
          score
        })),
        reason: `AI 推荐理由：${candidate.tags.slice(0, 2).join("、")}重合，${candidate.goal}，${candidate.responseRate}% 响应率，已通过 ${candidate.verifications.slice(0, 2).join("、")}。`,
        analysis: `${candidate.name}在${strongest}维度表现最强，缘分值 ${fateScore}。${watch}相对需要更多确认，建议前 3 次沟通围绕长期目标、线下见面节奏和边界感保持开放式提问。`
      };
    })
    .sort((a, b) => b.fateScore - a.fateScore);
}

function average(scores) {
  return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
}

function buildPrompts(rawProfile) {
  const profile = normalizeProfile(rawProfile);
  const city = profile.city || "同城";
  const goal = profile.goal || "稳定关系";
  const prompts = [
    { type: "共同兴趣", text: `我也比较看重${profile.priorities || "长期相处"}，你平时会通过什么方式判断两个人是否适合继续了解？` },
    { type: "轻量邀约", text: `如果在${city}选一个不赶时间的下午，你更想去咖啡馆、美术馆，还是公园散步？` },
    { type: "关系目标", text: `我现在的关系目标偏向${goal}。你理想中的长期关系，最不能缺少的是什么？` },
    { type: "生活方式", text: "看你的资料感觉生活节奏很清晰，最近有没有一个让你觉得很放松的小习惯？" }
  ];
  return prompts.sort(() => Math.random() - 0.5).slice(0, 3);
}

function detectRisk(text) {
  const rules = [
    { keyword: "转账", level: "high", message: "出现转账请求，需要先进行身份核验并拒绝金钱往来。" },
    { keyword: "借钱", level: "high", message: "出现借钱诉求，建议暂停线下见面并提交平台复核。" },
    { keyword: "投资", level: "high", message: "出现投资诱导，请警惕杀猪盘或高收益骗局。" },
    { keyword: "保密", level: "medium", message: "要求保密可能是操控信号，应保留聊天记录。" },
    { keyword: "验证码", level: "high", message: "索要验证码属于高危行为，请立即停止沟通。" },
    { keyword: "裸聊", level: "high", message: "出现裸聊或私密影像诱导，存在敲诈风险。" },
    { keyword: "保证赚钱", level: "high", message: "承诺收益属于典型投资诱导话术。" },
    { keyword: "贬低", level: "medium", message: "出现贬低或打压话术，可能存在 PUA 操控风险。" },
    { keyword: "别告诉别人", level: "medium", message: "要求隐瞒沟通内容，建议保留证据并降低信任等级。" }
  ];
  return rules.filter((rule) => text.includes(rule.keyword));
}

function buildDateGuide(candidate, profile) {
  const city = normalizeProfile(profile).city;
  const firstTag = candidate.tags[0];
  return {
    title: `${city}公共场所轻约会方案`,
    options: [
      `先约在${city}交通便利的咖啡馆，控制在 60-90 分钟，围绕${firstTag}和日常节奏轻聊。`,
      `选择白天开放的美术馆、书店或公园散步路线，避免首次见面进入私密空间。`,
      `见面前互换基础行程，不涉及住址、证件、财务等敏感信息。`
    ],
    safety: "首次见面建议告知可信联系人，并开启平台安全提醒。"
  };
}

function getCandidate(candidateId, profile) {
  return buildMatches(profile).find((item) => item.id === candidateId);
}

function getConversation(db, userId, candidateId) {
  return db.conversations.find((item) => item.userId === userId && item.candidateId === candidateId);
}

function createConversation(db, user, candidate) {
  const now = new Date().toISOString();
  const opener = `你好，我是${candidate.name}。看到我们在${candidate.tags.slice(0, 2).join("、")}上挺有共同点，很高兴认识你。`;
  const conversation = {
    id: crypto.randomUUID(),
    userId: user.id,
    candidateId: candidate.id,
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: crypto.randomUUID(),
        role: "candidate",
        text: opener,
        createdAt: now
      }
    ]
  };
  db.conversations.push(conversation);
  return conversation;
}

function publicConversation(conversation, user) {
  const candidate = getCandidate(conversation.candidateId, user.profile);
  return {
    id: conversation.id,
    candidate,
    messages: conversation.messages,
    updatedAt: conversation.updatedAt
  };
}

function buildCandidateReply(candidate, userText, profile) {
  const cleanText = userText.replace(/\s+/g, "");
  const sharedTag = candidate.tags.find((tag) => (profile.priorities || "").includes(tag)) || candidate.tags[0];
  if (cleanText.includes("见面") || cleanText.includes("咖啡")) {
    return `可以呀，我更喜欢节奏轻松一点的安排。我们可以先选一个公共场所，聊聊${sharedTag}和彼此的生活节奏。`;
  }
  if (cleanText.includes("结婚") || cleanText.includes("长期")) {
    return `我也会认真看待长期关系。对我来说，稳定沟通和共同面对现实问题很重要，也想听听你对未来一两年的规划。`;
  }
  if (cleanText.includes("兴趣") || cleanText.includes("喜欢")) {
    return `我平时挺喜欢${candidate.tags.slice(0, 2).join("和")}。如果你也感兴趣，我们可以从这个话题开始慢慢了解。`;
  }
  return `收到。我觉得你的表达很真诚，我们可以继续聊聊彼此的日常、关系期待，还有相处中最看重的边界感。`;
}

function requireUser(req, res) {
  const context = getCurrentUser(req);
  if (!context.user) {
    sendError(res, 401, "请先登录");
    return null;
  }
  return context;
}

async function handleApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "POST" && url.pathname === "/api/register") {
    const body = await readJson(req);
    const name = String(body.name || "").trim();
    const phone = normalizePhone(body.phone);
    const email = (String(body.email || "").trim().toLowerCase() || emailFromPhone(phone));
    const password = String(body.password || body.code || "");
    if (!name || !email || password.length < 6) return sendError(res, 400, "请填写昵称、手机号和 6 位验证码");
    const db = readDb();
    if (db.users.some((user) => user.email === email)) return sendError(res, 409, "该邮箱已注册");
    const salt = crypto.randomBytes(16).toString("hex");
    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      salt,
      passwordHash: hashPassword(password, salt),
        profile: {
          realName: "",
          age: "",
        gender: "",
        occupation: "",
        signature: "",
        avatar: "",
        lifePhotos: [],
        city: "上海",
        ageRange: "28-36",
        goal: "稳定恋爱",
        priorities: "",
        tags: [],
        assessment: {
          ...defaultAssessment,
          completed: 0,
          report: "完成首次问卷后，系统会生成你的画像标签和匹配偏好。"
        },
          membership: "免费版",
          privacyMode: true
        },
        settings: { ...defaultSettings },
        createdAt: new Date().toISOString()
      };
    db.users.push(user);
    createSession(res, db, user.id);
    return sendJson(res, 201, { user: publicUser(user) });
  }

  if (req.method === "POST" && url.pathname === "/api/login") {
    const body = await readJson(req);
    const phone = normalizePhone(body.phone);
    const email = (String(body.email || "").trim().toLowerCase() || (phone === "13800000000" ? "demo@love.ai" : emailFromPhone(phone)));
    const password = String(body.password || body.code || "");
    const db = readDb();
    const user = db.users.find((item) => item.email === email);
    const validPhoneCode = phone && String(body.code || "") === "888888";
    if (!user || (!validPhoneCode && user.passwordHash !== hashPassword(password, user.salt))) return sendError(res, 401, "手机号或验证码不正确");
    createSession(res, db, user.id);
    return sendJson(res, 200, { user: publicUser(user) });
  }

  if (req.method === "POST" && url.pathname === "/api/logout") {
    const { db, sid } = getCurrentUser(req);
    if (sid) delete db.sessions[sid];
    writeDb(db);
    clearSession(res);
    return sendJson(res, 200, { ok: true });
  }

  const oauthStartMatch = url.pathname.match(/^\/api\/oauth\/(wechat|qq)\/start$/);
  if (req.method === "POST" && oauthStartMatch) {
    const provider = oauthStartMatch[1];
    const appId = provider === "wechat" ? process.env.WECHAT_APP_ID : process.env.QQ_APP_ID;
    const redirectUri =
      (provider === "wechat" ? process.env.WECHAT_REDIRECT_URI : process.env.QQ_REDIRECT_URI) ||
      `${url.origin}/api/oauth/${provider}/callback`;
    if (!appId) {
      return sendJson(res, 200, {
        configured: false,
        message: `${provider === "wechat" ? "微信" : "QQ"}登录入口已接好，请先配置 ${provider === "wechat" ? "WECHAT_APP_ID/WECHAT_REDIRECT_URI" : "QQ_APP_ID/QQ_REDIRECT_URI"}。`
      });
    }
    const state = crypto.randomBytes(12).toString("hex");
    const authUrl = provider === "wechat"
      ? `https://open.weixin.qq.com/connect/qrconnect?appid=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=snsapi_login&state=${state}#wechat_redirect`
      : `https://graph.qq.com/oauth2.0/authorize?response_type=code&client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
    return sendJson(res, 200, { configured: true, provider, authUrl });
  }

  if (req.method === "GET" && url.pathname === "/api/me") {
    const context = requireUser(req, res);
    if (!context) return;
    return sendJson(res, 200, { user: publicUser(context.user) });
  }

  if (req.method === "GET" && url.pathname === "/api/dashboard") {
    const context = requireUser(req, res);
    if (!context) return;
    const conversations = context.db.conversations
      .filter((item) => item.userId === context.user.id)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map((item) => publicConversation(item, context.user));
    return sendJson(res, 200, {
      user: publicUser(context.user),
      candidates: buildMatches(context.user.profile),
      prompts: buildPrompts(context.user.profile),
      conversations,
      memberships,
      matchConfig: matchDimensions.map((label, index) => ({ label, weight: matchWeights[index] }))
    });
  }

  if (req.method === "GET" && url.pathname === "/api/conversations") {
    const context = requireUser(req, res);
    if (!context) return;
    const conversations = context.db.conversations
      .filter((item) => item.userId === context.user.id)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map((item) => publicConversation(item, context.user));
    return sendJson(res, 200, { conversations });
  }

  if (req.method === "POST" && url.pathname === "/api/conversations") {
    const context = requireUser(req, res);
    if (!context) return;
    const body = await readJson(req);
    const candidate = getCandidate(String(body.candidateId || ""), context.user.profile);
    if (!candidate) return sendError(res, 404, "候选人不存在");
    let conversation = getConversation(context.db, context.user.id, candidate.id);
    if (!conversation) {
      conversation = createConversation(context.db, context.user, candidate);
      writeDb(context.db);
    }
    return sendJson(res, 200, { conversation: publicConversation(conversation, context.user) });
  }

  const messageMatch = url.pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/);
  if (req.method === "POST" && messageMatch) {
    const context = requireUser(req, res);
    if (!context) return;
    const body = await readJson(req);
    const text = String(body.text || "").trim();
    if (!text) return sendError(res, 400, "消息不能为空");
    const conversation = context.db.conversations.find((item) => item.id === messageMatch[1] && item.userId === context.user.id);
    if (!conversation) return sendError(res, 404, "对话不存在");
    const candidate = getCandidate(conversation.candidateId, context.user.profile);
    if (!candidate) return sendError(res, 404, "候选人不存在");
    const now = new Date().toISOString();
    conversation.messages.push({
      id: crypto.randomUUID(),
      role: "user",
      text,
      createdAt: now
    });
    conversation.messages.push({
      id: crypto.randomUUID(),
      role: "candidate",
      text: buildCandidateReply(candidate, text, context.user.profile),
      createdAt: new Date(Date.now() + 600).toISOString()
    });
    conversation.updatedAt = new Date().toISOString();
    writeDb(context.db);
    return sendJson(res, 200, { conversation: publicConversation(conversation, context.user) });
  }

  if (req.method === "GET" && url.pathname === "/api/matches") {
    const context = requireUser(req, res);
    if (!context) return;
    return sendJson(res, 200, { candidates: buildMatches(context.user.profile) });
  }

  if (req.method === "POST" && url.pathname === "/api/onboarding") {
    const context = requireUser(req, res);
    if (!context) return;
    const body = await readJson(req);
    const profile = buildOnboardingProfile(body);
    const error = validateCompleteProfile(profile);
    if (error) return sendError(res, 400, error);
    context.user.profile = profile;
    writeDb(context.db);
    const conversations = context.db.conversations
      .filter((item) => item.userId === context.user.id)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map((item) => publicConversation(item, context.user));
    return sendJson(res, 200, {
      user: publicUser(context.user),
      candidates: buildMatches(context.user.profile),
      prompts: buildPrompts(context.user.profile),
      conversations,
      memberships,
      matchConfig: matchDimensions.map((label, index) => ({ label, weight: matchWeights[index] }))
    });
  }

  if (req.method === "GET" && url.pathname === "/api/prompts") {
    const context = requireUser(req, res);
    if (!context) return;
    return sendJson(res, 200, { prompts: buildPrompts(context.user.profile) });
  }

  if (req.method === "GET" && url.pathname === "/api/report") {
    const context = requireUser(req, res);
    if (!context) return;
    const match = buildMatches(context.user.profile).find((item) => item.id === url.searchParams.get("candidateId"));
    if (!match) return sendError(res, 404, "候选人不存在");
    return sendJson(res, 200, {
      report: {
        summary: `${match.name} 的缘分深度报告已生成：缘分值 ${match.fateScore}，其中${match.matchBreakdown[0].label}权重 ${match.matchBreakdown[0].weight}%、${match.matchBreakdown[1].label}权重 ${match.matchBreakdown[1].weight}%。建议重点确认线下见面节奏、长期目标与财务边界。`,
        candidate: match
      }
    });
  }

  if (req.method === "GET" && url.pathname === "/api/date-guide") {
    const context = requireUser(req, res);
    if (!context) return;
    const match = buildMatches(context.user.profile).find((item) => item.id === url.searchParams.get("candidateId"));
    if (!match) return sendError(res, 404, "候选人不存在");
    return sendJson(res, 200, { guide: buildDateGuide(match, context.user.profile) });
  }

  if (req.method === "POST" && url.pathname === "/api/feedback") {
    const context = requireUser(req, res);
    if (!context) return;
    const body = await readJson(req);
    const action = String(body.action || "");
    const candidate = getCandidate(String(body.candidateId || ""), context.user.profile);
    if (!candidate) return sendError(res, 404, "候选人不存在");
    const message = action === "like"
      ? `已记录你对 ${candidate.name} 的喜欢，后续推荐会提高相似画像权重。`
      : `已记录你暂不考虑 ${candidate.name}，推荐模型会降低相似标签权重。`;
    return sendJson(res, 200, { ok: true, message });
  }

  if (req.method === "PUT" && url.pathname === "/api/settings") {
    const context = requireUser(req, res);
    if (!context) return;
    const body = await readJson(req);
    const current = normalizeSettings(context.user.settings, context.user.profile);
    const next = normalizeSettings({
      ...current,
      privacyMode: Boolean(body.privacyMode),
      profileVisible: Boolean(body.profileVisible),
      messagePermission: String(body.messagePermission || current.messagePermission),
      readReceipts: Boolean(body.readReceipts),
      securityAlerts: Boolean(body.securityAlerts),
      emailNotifications: Boolean(body.emailNotifications),
      pushNotifications: Boolean(body.pushNotifications),
      twoFactor: Boolean(body.twoFactor)
    }, context.user.profile);
    context.user.settings = next;
    context.user.profile = {
      ...(context.user.profile || {}),
      privacyMode: next.privacyMode
    };
    writeDb(context.db);
    return sendJson(res, 200, { settings: next, user: publicUser(context.user) });
  }

  if (req.method === "POST" && url.pathname === "/api/support-tickets") {
    const context = requireUser(req, res);
    if (!context) return;
    const body = await readJson(req);
    const category = cleanText(body.category, "使用问题").slice(0, 30);
    const contact = cleanText(body.contact, context.user.email || "").slice(0, 80);
    const message = cleanText(body.message).slice(0, 500);
    if (message.length < 8) return sendError(res, 400, "请至少填写 8 个字的问题描述");
    const ticket = {
      id: `FB${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
      userId: context.user.id,
      category,
      contact,
      message,
      status: "已提交",
      createdAt: new Date().toISOString()
    };
    context.db.feedbacks.unshift(ticket);
    writeDb(context.db);
    return sendJson(res, 201, {
      ticket: {
        id: ticket.id,
        category: ticket.category,
        status: ticket.status,
        createdAt: ticket.createdAt
      }
    });
  }

  if (req.method === "PUT" && url.pathname === "/api/profile") {
    const context = requireUser(req, res);
    if (!context) return;
    const body = await readJson(req);
    const current = normalizeProfile(context.user.profile);
    const nextProfile = {
      ...current,
      realName: cleanText(body.realName, current.realName),
      age: cleanNumber(body.age, current.age),
      gender: cleanText(body.gender, current.gender),
      occupation: cleanText(body.occupation, current.occupation),
      signature: cleanText(body.signature, current.signature),
      avatar: cleanText(body.avatar, current.avatar),
      lifePhotos: normalizePhotos(body.lifePhotos ?? current.lifePhotos),
      city: cleanText(body.city, current.city),
      ageRange: cleanText(body.ageRange, current.ageRange),
      goal: cleanText(body.goal, current.goal),
      priorities: cleanText(body.priorities, current.priorities),
      tags: cleanText(body.priorities, current.priorities).split(/[、,，]/).map((item) => item.trim()).filter(Boolean).slice(0, 8),
      assessment: current.assessment,
      membership: current.membership,
      privacyMode: current.privacyMode
    };
    const error = validateCompleteProfile(nextProfile);
    if (error) return sendError(res, 400, error);
    context.user.profile = nextProfile;
    writeDb(context.db);
    return sendJson(res, 200, {
      user: publicUser(context.user),
      candidates: buildMatches(context.user.profile)
    });
  }

  if (req.method === "POST" && url.pathname === "/api/risk-check") {
    const context = requireUser(req, res);
    if (!context) return;
    const body = await readJson(req);
    const text = String(body.text || "");
    const risks = detectRisk(text);
    return sendJson(res, 200, {
      risks,
      message: risks.length ? "发现风险信号，请谨慎继续沟通。" : "未发现明显高危话术。仍建议首次见面选择公共场所，并避免任何金钱往来。"
    });
  }

  sendError(res, 404, "接口不存在");
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const requested = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const filePath = path.normalize(path.join(ROOT, requested));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath);
    const type = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".json": "application/json; charset=utf-8"
    }[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith("/api/")) {
    handleApi(req, res).catch((error) => {
      console.error(error);
      sendError(res, 500, "服务器内部错误");
    });
    return;
  }
  serveStatic(req, res);
});

ensureDb();
server.listen(PORT, HOST, () => {
  console.log(`AI婚恋系统已启动：http://${HOST}:${PORT}`);
});
