export type Candidate = {
  id: string;
  name: string;
  age: number;
  gender?: "男" | "女" | "其他";
  city: string;
  job: string;
  goal: string;
  score: number;
  verified: string[];
  avatar: string;
  photos: string[];
  bio: string;
  tags: string[];
  values?: string[];
  radar: { dim: string; me: number; ta: number }[];
  insights: string[];
};

const portrait = (seed: string) =>
  `https://i.pravatar.cc/400?img=${seed}`;
const photo = (seed: string) =>
  `https://picsum.photos/seed/${seed}/600/600`;

export const candidates: Candidate[] = [
  {
    id: "c1",
    name: "林晚晴",
    age: 28,
    city: "上海 · 徐汇",
    job: "产品设计师",
    goal: "认真恋爱 · 一年内",
    score: 92,
    verified: ["实名", "学历", "活体"],
    avatar: portrait("47"),
    photos: [photo("girl1"), photo("girl2"), photo("girl3")],
    bio: "喜欢周末逛美术馆，养了一只英短叫年糕。希望对方真诚、有生活节奏。",
    tags: ["INFJ", "安全型依附", "热爱阅读", "轻度运动"],
    values: ["真诚", "成长", "家庭", "稳定"],
    radar: [
      { dim: "价值观", me: 88, ta: 92 },
      { dim: "生活节奏", me: 80, ta: 85 },
      { dim: "情绪稳定", me: 85, ta: 90 },
      { dim: "未来规划", me: 78, ta: 88 },
      { dim: "兴趣重叠", me: 90, ta: 86 },
      { dim: "沟通风格", me: 82, ta: 91 },
    ],
    insights: [
      "你们在「价值观」与「情绪稳定」上高度契合，长期关系基础稳固。",
      "她偏向计划型，你偏自由型，可在「周末安排」上提前沟通。",
      "共同兴趣：阅读、咖啡、城市漫步。",
    ],
  },
  {
    id: "c2",
    name: "苏陌",
    age: 30,
    city: "杭州 · 西湖",
    job: "中学语文教师",
    goal: "以结婚为目标",
    score: 88,
    verified: ["实名", "职业", "学历"],
    avatar: portrait("32"),
    photos: [photo("g2a"), photo("g2b"), photo("g2c")],
    bio: "温和但有主见，喜欢徒步与手冲咖啡。希望找到能一起慢慢生活的人。",
    tags: ["ENFP", "安全型", "热爱自然", "家庭观重"],
    values: ["真诚", "家庭", "稳定", "浪漫"],
    radar: [
      { dim: "价值观", me: 88, ta: 85 },
      { dim: "生活节奏", me: 80, ta: 78 },
      { dim: "情绪稳定", me: 85, ta: 88 },
      { dim: "未来规划", me: 78, ta: 92 },
      { dim: "兴趣重叠", me: 90, ta: 80 },
      { dim: "沟通风格", me: 82, ta: 86 },
    ],
    insights: [
      "未来规划高度一致：3 年内组建家庭。",
      "建议从「徒步」「咖啡」开启对话。",
    ],
  },
  {
    id: "c3",
    name: "周予安",
    age: 27,
    city: "深圳 · 南山",
    job: "新媒体运营",
    goal: "认真恋爱",
    score: 84,
    verified: ["实名", "活体"],
    avatar: portrait("45"),
    photos: [photo("g3a"), photo("g3b"), photo("g3c")],
    bio: "ENFP，喜欢看演出和小众电影。希望对方有趣、不内耗。",
    tags: ["ENFP", "焦虑—安全混合", "演出爱好者"],
    values: ["趣味", "成长", "自由", "浪漫"],
    radar: [
      { dim: "价值观", me: 88, ta: 80 },
      { dim: "生活节奏", me: 80, ta: 88 },
      { dim: "情绪稳定", me: 85, ta: 76 },
      { dim: "未来规划", me: 78, ta: 72 },
      { dim: "兴趣重叠", me: 90, ta: 90 },
      { dim: "沟通风格", me: 82, ta: 85 },
    ],
    insights: [
      "兴趣重合度极高，但她在「情绪稳定」维度略低，需要更多回应。",
    ],
  },
];

export const icebreakers = [
  "看到你也喜欢手冲咖啡，最近在喝什么豆子？",
  "周末一般怎么安排？我在找一起逛展览的搭子～",
  "看你养了猫，能不能投喂一张猫照？",
  "你提到喜欢徒步，最难忘的一次是在哪里？",
];

export const sampleChat = [
  { from: "ta", text: "你好呀～看你也喜欢看展，最近有推荐的吗？", time: "10:24" },
  { from: "me", text: "最近油罐艺术中心那个不错，你周末有空吗？", time: "10:26" },
  { from: "ta", text: "刚好周六有空！", time: "10:27" },
];
