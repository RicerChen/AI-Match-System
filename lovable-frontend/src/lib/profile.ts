// 缘聚 AI - 用户画像数据结构 & 校验 & 匹配算法
// 前后端共享的字段定义（前端目前用本地状态模拟，结构对齐后端接口）

export type Gender = "男" | "女" | "其他" | "不便透露";
export type Goal = "以结婚为目标" | "认真恋爱" | "先了解再说";

/** 私密实名资料 —— 仅用于认证/后台画像，不会出现在推荐卡片 */
export interface IdentityInfo {
  realName: string;        // 真实姓名（必填）
  age: number;             // 年龄（必填）
  gender: Gender;          // 性别（必填）
  occupation: string;      // 职业（必填）
}

/** 公开展示资料 —— 推荐卡片、对话、我的页使用 */
export interface DisplayInfo {
  nickname: string;        // 昵称（公开显示，可与真实姓名不同）
  signature: string;       // 个性签名（必填）
  avatar: string;          // 头像 URL / dataURL（必填）
  lifePhotos: string[];    // 生活照 1–6 张（必填至少 1 张）
}

/** 关系偏好 */
export interface Preferences {
  city: string;
  ageRange: string;        // 如 "26–32"
  goal: Goal;
}

/** 性格与价值观（影响 AI 画像 & 缘分值） */
export interface Assessment {
  mbti: string;            // 性格倾向
  attach: string;          // 依附类型
  lifestyle: string[];     // 生活方式
  values: string[];        // 价值观标签
}

/** 完整用户画像（提交问卷后保存到后端） */
export interface UserProfile {
  identity: IdentityInfo;
  display: DisplayInfo;
  preferences: Preferences;
  assessment: Assessment;
}

/* ---------- 校验 ---------- */

export type ProfileErrors = Partial<Record<
  | "realName" | "age" | "gender" | "occupation"
  | "nickname" | "signature" | "avatar" | "lifePhotos"
  | "city" | "ageRange" | "goal"
  | "mbti" | "attach" | "values",
  string
>>;

export function validateIdentity(v: Partial<IdentityInfo>): ProfileErrors {
  const e: ProfileErrors = {};
  if (!v.realName || v.realName.trim().length < 2) e.realName = "请输入真实姓名（≥2 字）";
  if (!v.age || v.age < 18 || v.age > 80) e.age = "年龄需在 18–80 之间";
  if (!v.gender) e.gender = "请选择性别";
  if (!v.occupation || v.occupation.trim().length < 2) e.occupation = "请填写职业";
  return e;
}

export function validateDisplay(v: Partial<DisplayInfo>): ProfileErrors {
  const e: ProfileErrors = {};
  if (!v.nickname || v.nickname.trim().length < 1) e.nickname = "请填写昵称";
  if (!v.signature || v.signature.trim().length < 4) e.signature = "签名至少 4 个字";
  if (!v.avatar) e.avatar = "请上传头像";
  const photos = v.lifePhotos ?? [];
  if (photos.length < 1) e.lifePhotos = "至少上传 1 张生活照";
  else if (photos.length > 6) e.lifePhotos = "最多 6 张生活照";
  return e;
}

export function validatePreferences(v: Partial<Preferences>): ProfileErrors {
  const e: ProfileErrors = {};
  if (!v.city) e.city = "请选择所在城市";
  if (!v.ageRange) e.ageRange = "请选择期望年龄范围";
  if (!v.goal) e.goal = "请选择关系目标";
  return e;
}

export function validateAssessment(v: Partial<Assessment>): ProfileErrors {
  const e: ProfileErrors = {};
  if (!v.mbti) e.mbti = "请选择性格倾向";
  if (!v.attach) e.attach = "请选择依附类型";
  if (!v.values || v.values.length < 3) e.values = "请至少选择 3 个价值观";
  return e;
}

/** 是否满足进入推荐页的最低门槛 */
export function canEnterDiscover(p: UserProfile | null): boolean {
  if (!p) return false;
  return (
    !!p.identity.realName &&
    !!p.identity.age &&
    !!p.identity.gender &&
    !!p.identity.occupation &&
    !!p.display.avatar &&
    (p.display.lifePhotos?.length ?? 0) >= 1
  );
}

/** 资料完整度 0–100 */
export function computeProfileCompletion(p: UserProfile | null): number {
  if (!p) return 0;
  const checks: boolean[] = [
    !!p.identity.realName,
    !!p.identity.age,
    !!p.identity.gender,
    !!p.identity.occupation,
    !!p.display.nickname,
    !!p.display.signature && p.display.signature.length >= 4,
    !!p.display.avatar,
    (p.display.lifePhotos?.length ?? 0) >= 1,
    (p.display.lifePhotos?.length ?? 0) >= 3,
    !!p.preferences.city,
    !!p.preferences.ageRange,
    !!p.preferences.goal,
    !!p.assessment.mbti,
    !!p.assessment.attach,
    (p.assessment.lifestyle?.length ?? 0) >= 1,
    (p.assessment.values?.length ?? 0) >= 3,
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

/** 推荐算法：基于年龄/性别/职业/城市/关系目标/价值观计算缘分值 */
export function matchScore(
  me: UserProfile,
  ta: { age: number; gender?: string; city: string; job: string; goal: string; values?: string[] }
): number {
  let s = 60;
  // 城市
  if (me.preferences.city && ta.city.includes(me.preferences.city)) s += 8;
  // 关系目标
  if (me.preferences.goal === ta.goal) s += 10;
  // 年龄范围
  const [lo, hi] = (me.preferences.ageRange.match(/\d+/g) ?? ["20", "40"]).map(Number);
  if (ta.age >= lo && ta.age <= hi) s += 8;
  // 价值观重合
  const overlap = (ta.values ?? []).filter((v) => me.assessment.values.includes(v)).length;
  s += Math.min(overlap * 4, 12);
  // 职业相关性（简易：同含「设计/工程/产品/教师/医生」等关键词加分）
  if (me.identity.occupation && ta.job) {
    const a = me.identity.occupation;
    const b = ta.job;
    if (a === b) s += 4;
  }
  return Math.min(99, Math.max(50, s));
}

/** 真实姓名脱敏：江屿 → 江*；张三丰 → 张*丰 */
export function maskRealName(name: string): string {
  if (!name) return "";
  if (name.length <= 1) return name;
  if (name.length === 2) return name[0] + "*";
  return name[0] + "*".repeat(name.length - 2) + name[name.length - 1];
}

/** 空白画像（用于编辑/初始化） */
export function emptyProfile(): UserProfile {
  return {
    identity: { realName: "", age: 0, gender: "不便透露", occupation: "" },
    display: { nickname: "", signature: "", avatar: "", lifePhotos: [] },
    preferences: { city: "", ageRange: "", goal: "认真恋爱" },
    assessment: { mbti: "", attach: "", lifestyle: [], values: [] },
  };
}
