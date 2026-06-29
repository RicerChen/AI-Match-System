import { useEffect, useMemo, useState, useRef } from "react";
import {
  Heart, X, Sparkles, MessageCircle, Shield, User2, Compass, BarChart3,
  BadgeCheck, Camera, Send, ChevronLeft, Settings, LogOut, Crown,
  MapPin, Briefcase, Target, ImagePlus, Search, Bot, AlertTriangle,
  CheckCircle2, ShieldCheck, Lock, ScanFace, GraduationCap, Wallet, FileCheck,
  Trash2, Pencil, IdCard, UserCircle2, Bell, Eye, EyeOff, Headphones, Mail,
  Smartphone, KeyRound, Database, FileText, SlidersHorizontal,
} from "lucide-react";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { candidates, icebreakers, sampleChat, type Candidate } from "@/lib/mock-data";
import {
  type UserProfile, type Gender, type Goal,
  validateIdentity, validateDisplay, validatePreferences, validateAssessment,
  canEnterDiscover, computeProfileCompletion, matchScore, maskRealName, emptyProfile,
} from "@/lib/profile";
import { cn } from "@/lib/utils";

type Screen = "auth" | "onboarding" | "main";
type Tab = "discover" | "assess" | "chat" | "safety" | "me";
type ChatMessage = { from: "ta" | "me"; text: string; time: string };
type Conversation = { id: string; candidate: Candidate; messages: ChatMessage[]; updatedAt?: string };
type MessagePermission = "all" | "matched" | "verified";
type AccountSettings = {
  privacyMode: boolean;
  profileVisible: boolean;
  messagePermission: MessagePermission;
  readReceipts: boolean;
  securityAlerts: boolean;
  emailNotifications: boolean;
  pushNotifications: boolean;
  twoFactor: boolean;
};
type DashboardData = {
  user?: { name?: string; profile?: Record<string, any>; settings?: Partial<AccountSettings> };
  candidates?: Record<string, any>[];
  conversations?: Record<string, any>[];
};

const DEFAULT_ACCOUNT_SETTINGS: AccountSettings = {
  privacyMode: true,
  profileVisible: true,
  messagePermission: "matched",
  readReceipts: true,
  securityAlerts: true,
  emailNotifications: true,
  pushNotifications: false,
  twoFactor: false,
};

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "请求失败");
  return data as T;
}

function mapGoal(goal?: string): Goal {
  if (goal?.includes("结婚")) return "以结婚为目标";
  if (goal?.includes("先")) return "先了解再说";
  return "认真恋爱";
}

function splitTags(value?: string | string[]): string[] {
  if (Array.isArray(value)) return value.filter(Boolean);
  return String(value ?? "")
    .split(/[、,，\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function profileFromServer(user?: DashboardData["user"]): UserProfile | null {
  const profile = user?.profile;
  if (!profile) return null;
  const tags = splitTags((profile.tags as string[]) || (profile.priorities as string));
  return {
    identity: {
      realName: String(profile.realName ?? ""),
      age: Number(profile.age) || 0,
      gender: (profile.gender as Gender) || "不便透露",
      occupation: String(profile.occupation ?? ""),
    },
    display: {
      nickname: String(user?.name || profile.nickname || "缘聚用户"),
      signature: String(profile.signature ?? ""),
      avatar: String(profile.avatar ?? ""),
      lifePhotos: Array.isArray(profile.lifePhotos) ? profile.lifePhotos.filter(Boolean) : [],
    },
    preferences: {
      city: String(profile.city ?? ""),
      ageRange: String(profile.ageRange ?? ""),
      goal: mapGoal(String(profile.goal ?? "")),
    },
    assessment: {
      mbti: String((profile.assessment as any)?.mbti ?? ""),
      attach: String((profile.assessment as any)?.attachment ?? (profile.assessment as any)?.attach ?? ""),
      lifestyle: tags.slice(0, 3),
      values: tags.slice(0, 6),
    },
  };
}

function settingsFromServer(user?: DashboardData["user"]): AccountSettings {
  const settings = user?.settings ?? {};
  const permission = settings.messagePermission;
  return {
    ...DEFAULT_ACCOUNT_SETTINGS,
    ...settings,
    messagePermission: permission === "all" || permission === "verified" || permission === "matched"
      ? permission
      : DEFAULT_ACCOUNT_SETTINGS.messagePermission,
  };
}

function profileToServer(profile: UserProfile) {
  return {
    realName: profile.identity.realName,
    age: profile.identity.age,
    gender: profile.identity.gender,
    occupation: profile.identity.occupation,
    signature: profile.display.signature,
    avatar: profile.display.avatar,
    lifePhotos: profile.display.lifePhotos,
    city: profile.preferences.city,
    ageRange: profile.preferences.ageRange.replace("–", "-"),
    goal: profile.preferences.goal,
    energy: profile.assessment.mbti,
    attachment: profile.assessment.attach,
    lifestyle: profile.assessment.lifestyle[0] || "",
    values: profile.assessment.values,
  };
}

function candidateFromServer(item: Record<string, any>): Candidate {
  const breakdown = Array.isArray(item.matchBreakdown) ? item.matchBreakdown : [];
  const photos = Array.isArray(item.lifePhotos) && item.lifePhotos.length ? item.lifePhotos : [item.photo || item.avatar].filter(Boolean);
  return {
    id: String(item.id),
    name: String(item.name ?? "缘聚用户"),
    age: Number(item.age) || 0,
    gender: item.gender,
    city: String(item.city ?? ""),
    job: String(item.job ?? ""),
    goal: String(item.goal ?? ""),
    score: Number(item.fateScore ?? item.score ?? 80),
    verified: Array.isArray(item.verifications) ? item.verifications : (Array.isArray(item.verified) ? item.verified : ["实名"]),
    avatar: String(item.photo ?? item.avatar ?? photos[0] ?? ""),
    photos: photos.length ? photos.map(String) : [],
    bio: String(item.reason ?? item.bio ?? "资料真实完整，适合继续了解。"),
    tags: Array.isArray(item.tags) ? item.tags : [],
    values: Array.isArray(item.values) ? item.values : (Array.isArray(item.tags) ? item.tags : []),
    radar: breakdown.length
      ? breakdown.map((r: any) => ({ dim: String(r.label), me: Math.max(55, Number(r.score) - 4), ta: Number(r.score) || 80 }))
      : [
          { dim: "价值观", me: 86, ta: 90 },
          { dim: "生活节奏", me: 82, ta: 84 },
          { dim: "未来规划", me: 80, ta: 88 },
        ],
    insights: [item.analysis, item.reason].filter(Boolean).map(String),
  };
}

function conversationFromServer(item: Record<string, any>): Conversation {
  return {
    id: String(item.id),
    candidate: candidateFromServer(item.candidate ?? {}),
    updatedAt: String(item.updatedAt ?? ""),
    messages: (Array.isArray(item.messages) ? item.messages : []).map((message: any) => ({
      from: message.role === "user" ? "me" : "ta",
      text: String(message.text ?? ""),
      time: message.createdAt ? new Date(message.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }) : "现在",
    })),
  };
}

export default function YuanjuApp() {
  const [screen, setScreen] = useState<Screen>("auth");
  const [tab, setTab] = useState<Tab>("discover");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AccountSettings>(DEFAULT_ACCOUNT_SETTINGS);
  const [candidateList, setCandidateList] = useState<Candidate[]>(candidates);
  const [conversationList, setConversationList] = useState<Conversation[]>([]);
  const [report, setReport] = useState<Candidate | null>(null);
  const [chatWith, setChatWith] = useState<Candidate | null>(null);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);

  const applyDashboard = (data: DashboardData) => {
    const nextProfile = profileFromServer(data.user);
    const nextSettings = settingsFromServer(data.user);
    const nextCandidates = (data.candidates ?? []).map(candidateFromServer);
    const nextConversations = (data.conversations ?? []).map(conversationFromServer);
    if (nextProfile) setProfile(nextProfile);
    setSettings(nextSettings);
    if (nextCandidates.length) setCandidateList(nextCandidates);
    setConversationList(nextConversations);
    setScreen(nextProfile && canEnterDiscover(nextProfile) ? "main" : "onboarding");
  };

  useEffect(() => {
    api<DashboardData>("/api/dashboard")
      .then(applyDashboard)
      .catch(() => setScreen("auth"))
      .finally(() => setLoading(false));
  }, []);

  const startChat = async (candidate: Candidate) => {
    setChatWith(candidate);
    setTab("chat");
    try {
      const data = await api<{ conversation: Record<string, any> }>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ candidateId: candidate.id }),
      });
      const conversation = conversationFromServer(data.conversation);
      setActiveConversation(conversation);
      setConversationList((list) => [conversation, ...list.filter((item) => item.id !== conversation.id)]);
    } catch {
      setActiveConversation(null);
    }
  };

  const finishOnboarding = async (nextProfile: UserProfile) => {
    const data = await api<DashboardData>("/api/onboarding", {
      method: "POST",
      body: JSON.stringify(profileToServer(nextProfile)),
    });
    applyDashboard(data);
    setTab("discover");
  };

  if (loading) {
    return (
      <div className="grid h-full w-full place-items-center bg-gradient-warm px-8 text-center">
        <div>
          <Heart className="mx-auto h-10 w-10 text-coral" fill="currentColor" />
          <div className="mt-3 text-sm font-medium text-foreground">正在载入缘聚 AI</div>
        </div>
      </div>
    );
  }

  if (screen === "auth") return <AuthScreen onDone={applyDashboard} />;
  if (screen === "onboarding")
    return (
      <Onboarding
        initial={profile}
        onDone={finishOnboarding}
      />
    );

  const eligible = canEnterDiscover(profile);

  return (
    <div className="flex h-full w-full flex-col bg-background">
      <div className="h-11 shrink-0" />
      <div className="relative flex-1 overflow-hidden">
        {report ? (
          <MatchReport c={report} onBack={() => setReport(null)} onChat={() => { startChat(report); setReport(null); }} />
        ) : chatWith && tab === "chat" ? (
          <ChatRoom
            c={chatWith}
            conversation={activeConversation}
            onBack={() => { setChatWith(null); setActiveConversation(null); }}
            onConversationChange={(conversation) => {
              setActiveConversation(conversation);
              setConversationList((list) => [conversation, ...list.filter((item) => item.id !== conversation.id)]);
            }}
          />
        ) : (
          <>
            {tab === "discover" && (
              eligible
                ? <DiscoverTab profile={profile!} candidates={candidateList} onOpen={setReport} onChat={startChat} />
                : <CompleteProfileGate onGo={() => setScreen("onboarding")} />
            )}
            {tab === "assess" && <AssessTab />}
            {tab === "chat" && <ChatListTab candidates={candidateList} conversations={conversationList} onOpen={startChat} />}
            {tab === "safety" && <SafetyTab />}
            {tab === "me" && (
              <MeTab
                profile={profile}
                settings={settings}
                onEdit={() => setScreen("onboarding")}
                onSettingsChange={setSettings}
                onLogout={async () => {
                  await api("/api/logout", { method: "POST" }).catch(() => null);
                  setProfile(null);
                  setScreen("auth");
                }}
              />
            )}
          </>
        )}
      </div>
      {!report && !(chatWith && tab === "chat") && (
        <BottomTabs tab={tab} setTab={(t) => { setTab(t); setChatWith(null); }} />
      )}
    </div>
  );
}

/* =================== AUTH =================== */
function AuthScreen({ onDone }: { onDone: (data: DashboardData) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [method, setMethod] = useState<"phone" | "email">("phone");
  const [phone, setPhone] = useState("138 0000 0000");
  const [email, setEmail] = useState("demo@love.ai");
  const [code, setCode] = useState("888888");
  const [password, setPassword] = useState("123456");
  const [name, setName] = useState("新用户");
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    try {
      if (mode === "register") {
        await api("/api/register", {
          method: "POST",
          body: JSON.stringify({
            name,
            phone: method === "phone" ? phone : "",
            email: method === "email" ? email : "",
            code,
            password,
          }),
        });
      } else {
        await api("/api/login", {
          method: "POST",
          body: JSON.stringify({
            phone: method === "phone" ? phone : "",
            email: method === "email" ? email : "",
            code,
            password,
          }),
        });
      }
      const dashboard = await api<DashboardData>("/api/dashboard");
      onDone(dashboard);
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败，请稍后重试");
    }
  };

  const socialLogin = async (provider: "wechat" | "qq") => {
    setError("");
    try {
      const data = await api<{ authUrl?: string; message?: string }>(`/api/oauth/${provider}/start`, { method: "POST" });
      if (data.authUrl) window.location.href = data.authUrl;
      else setError(data.message || "第三方登录暂未配置");
    } catch (err) {
      setError(err instanceof Error ? err.message : "第三方登录暂未配置");
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-gradient-warm px-6 pt-16">
      <div className="flex flex-col items-center gap-3 pt-6">
        <div className="grid h-20 w-20 place-items-center rounded-3xl bg-gradient-brand shadow-soft">
          <Heart className="h-10 w-10 text-primary-foreground" fill="currentColor" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">缘聚 AI</h1>
        <p className="text-sm text-muted-foreground">用 AI 找到值得托付的人</p>
      </div>

      <div className="mt-10 rounded-3xl bg-surface p-5 shadow-card">
        <div className="flex rounded-full bg-muted p-1">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "flex-1 rounded-full py-2 text-sm font-medium transition-all",
                mode === m ? "bg-surface text-foreground shadow-soft" : "text-muted-foreground"
              )}
            >
              {m === "login" ? "登录" : "注册"}
            </button>
          ))}
        </div>

        <div className="mt-5 space-y-3">
          <div className="flex rounded-xl bg-muted p-1">
            {(["phone", "email"] as const).map((item) => (
              <button
                key={item}
                onClick={() => setMethod(item)}
                className={cn(
                  "flex-1 rounded-lg py-2 text-xs font-medium transition-all",
                  method === item ? "bg-surface text-foreground shadow-soft" : "text-muted-foreground"
                )}
              >
                {item === "phone" ? "手机验证码" : "邮箱密码"}
              </button>
            ))}
          </div>

          {mode === "register" && (
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">昵称</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-xl" />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-muted-foreground">
              {method === "phone" ? "手机号" : "邮箱"}
            </label>
            <Input
              value={method === "phone" ? phone : email}
              onChange={(e) => method === "phone" ? setPhone(e.target.value) : setEmail(e.target.value)}
              className="h-12 rounded-xl"
              placeholder={method === "phone" ? "请输入手机号" : "请输入邮箱"}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">
              {method === "phone" ? "验证码" : "密码"}
            </label>
            <div className="flex gap-2">
              <Input
                placeholder={method === "phone" ? "6 位验证码" : "至少 6 位密码"}
                type={method === "phone" ? "text" : "password"}
                value={method === "phone" ? code : password}
                onChange={(e) => method === "phone" ? setCode(e.target.value) : setPassword(e.target.value)}
                className="h-12 rounded-xl"
              />
              {method === "phone" && <Button variant="outline" className="h-12 shrink-0 rounded-xl">获取</Button>}
            </div>
          </div>

          {error && <div className="rounded-xl bg-coral/12 p-3 text-xs leading-relaxed text-coral">{error}</div>}

          <Button onClick={submit} className="mt-2 h-12 w-full rounded-xl bg-gradient-brand text-base font-medium shadow-soft">
            {mode === "login" ? "登录" : "注册并完善画像"}
          </Button>

          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[11px] text-muted-foreground">或使用第三方登录</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => socialLogin("wechat")} className="h-11 rounded-xl">
              <MessageCircle className="mr-2 h-4 w-4 text-jade" />微信
            </Button>
            <Button variant="outline" onClick={() => socialLogin("qq")} className="h-11 rounded-xl">
              <UserCircle2 className="mr-2 h-4 w-4 text-coral" />QQ
            </Button>
          </div>
        </div>

        <div className="mt-4 rounded-xl bg-gold/20 p-3 text-xs text-foreground/80">
          <div className="font-medium text-foreground">演示账号</div>
          <div className="mt-0.5 text-muted-foreground">手机：138 0000 0000 / 888888</div>
          <div className="mt-0.5 text-muted-foreground">邮箱：demo@love.ai / 123456</div>
        </div>
      </div>

      <p className="mt-auto pb-8 pt-6 text-center text-[11px] leading-relaxed text-muted-foreground">
        注册即代表同意《用户协议》和《隐私政策》<br />
        缘聚 AI 不会向任何第三方共享你的个人信息
      </p>
    </div>
  );
}

/* =================== ONBOARDING (4 steps) =================== */

const STEP_LABELS = ["实名资料", "展示资料", "关系偏好", "性格价值观"] as const;

function Onboarding({
  initial, onDone,
}: { initial: UserProfile | null; onDone: (p: UserProfile) => void }) {
  const [step, setStep] = useState(0);
  const [p, setP] = useState<UserProfile>(initial ?? emptyProfile());
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateStep = (s: number) => {
    const e =
      s === 0 ? validateIdentity(p.identity) :
      s === 1 ? validateDisplay(p.display) :
      s === 2 ? validatePreferences(p.preferences) :
      validateAssessment(p.assessment);
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (!validateStep(step)) return;
    if (step === STEP_LABELS.length - 1) onDone(p);
    else setStep(step + 1);
  };

  return (
    <div className="flex h-full w-full flex-col bg-background">
      {/* 进度 */}
      <div className="shrink-0 px-5 pt-14">
        <div className="flex items-center gap-3">
          <button
            onClick={() => step > 0 ? setStep(step - 1) : null}
            className="grid h-9 w-9 place-items-center rounded-full bg-muted disabled:opacity-40"
            disabled={step === 0}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex-1">
            <Progress value={((step + 1) / STEP_LABELS.length) * 100} className="h-1.5" />
          </div>
          <span className="text-xs text-muted-foreground">{step + 1}/{STEP_LABELS.length}</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="rounded-full bg-coral/15 px-2.5 py-1 text-[11px] font-medium text-coral">
            第 {step + 1} 步
          </span>
          <h2 className="text-lg font-semibold">{STEP_LABELS[step]}</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {step === 0 && "实名资料仅用于身份核验，不会公开展示"}
          {step === 1 && "头像、签名、生活照将展示在你的推荐卡片"}
          {step === 2 && "帮助我们筛选更契合的候选人"}
          {step === 3 && "AI 将基于此生成你的画像与缘分值"}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-4 pt-4">
        {step === 0 && (
          <StepIdentity
            v={p.identity}
            errors={errors}
            onChange={(identity) => setP({ ...p, identity })}
          />
        )}
        {step === 1 && (
          <StepDisplay
            v={p.display}
            fallbackNickname={p.identity.realName}
            errors={errors}
            onChange={(display) => setP({ ...p, display })}
          />
        )}
        {step === 2 && (
          <StepPreferences
            v={p.preferences}
            errors={errors}
            onChange={(preferences) => setP({ ...p, preferences })}
          />
        )}
        {step === 3 && (
          <StepAssessment
            v={p.assessment}
            errors={errors}
            onChange={(assessment) => setP({ ...p, assessment })}
          />
        )}
      </div>

      <div className="shrink-0 border-t border-border bg-surface/95 px-5 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur">
        <Button
          onClick={next}
          className="h-12 w-full rounded-xl bg-gradient-brand text-base shadow-soft"
        >
          {step === STEP_LABELS.length - 1 ? "生成我的画像 · 进入推荐" : "下一步"}
        </Button>
      </div>
    </div>
  );
}

/* ---- Step components ---- */

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="mb-1.5 block text-xs font-medium text-foreground/80">
      {children}{required && <span className="ml-0.5 text-coral">*</span>}
    </label>
  );
}
function ErrorText({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="mt-1 text-[11px] text-coral">{msg}</p>;
}
function ChipGroup<T extends string>({
  options, value, multi, onChange,
}: { options: readonly T[] | T[]; value: T | T[] | undefined; multi?: boolean; onChange: (v: any) => void }) {
  const selected = (o: T) => multi ? (value as T[] | undefined)?.includes(o) : value === o;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = selected(o);
        return (
          <button
            key={o}
            onClick={() => {
              if (multi) {
                const set = new Set<T>((value as T[]) ?? []);
                set.has(o) ? set.delete(o) : set.add(o);
                onChange(Array.from(set));
              } else onChange(o);
            }}
            className={cn(
              "rounded-full border px-3.5 py-2 text-sm transition-all",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-soft"
                : "border-border bg-surface text-foreground"
            )}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

function StepIdentity({
  v, errors, onChange,
}: { v: UserProfile["identity"]; errors: Record<string, string>; onChange: (v: UserProfile["identity"]) => void }) {
  const genders: Gender[] = ["男", "女", "其他", "不便透露"];
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2 rounded-xl bg-jade/10 p-3 text-[11px] leading-relaxed text-jade">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>本页信息仅用于实名认证与后台画像，绝不在推荐卡片或对话中公开</span>
      </div>

      <div>
        <FieldLabel required>真实姓名</FieldLabel>
        <Input
          value={v.realName}
          onChange={(e) => onChange({ ...v, realName: e.target.value })}
          placeholder="请输入身份证姓名"
          className="h-12 rounded-xl"
          maxLength={20}
        />
        <ErrorText msg={errors.realName} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <FieldLabel required>年龄</FieldLabel>
          <Input
            type="number"
            inputMode="numeric"
            value={v.age || ""}
            onChange={(e) => onChange({ ...v, age: Number(e.target.value) || 0 })}
            placeholder="如 28"
            className="h-12 rounded-xl"
          />
          <ErrorText msg={errors.age} />
        </div>
        <div>
          <FieldLabel required>职业</FieldLabel>
          <Input
            value={v.occupation}
            onChange={(e) => onChange({ ...v, occupation: e.target.value })}
            placeholder="如 产品经理"
            className="h-12 rounded-xl"
            maxLength={30}
          />
          <ErrorText msg={errors.occupation} />
        </div>
      </div>

      <div>
        <FieldLabel required>性别</FieldLabel>
        <ChipGroup
          options={genders}
          value={v.gender}
          onChange={(g) => onChange({ ...v, gender: g })}
        />
        <ErrorText msg={errors.gender} />
      </div>
    </div>
  );
}

function StepDisplay({
  v, fallbackNickname, errors, onChange,
}: {
  v: UserProfile["display"]; fallbackNickname: string;
  errors: Record<string, string>; onChange: (v: UserProfile["display"]) => void;
}) {
  const avatarInput = useRef<HTMLInputElement>(null);
  const photosInput = useRef<HTMLInputElement>(null);

  const readAs = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
    });

  const onAvatar = async (f?: File | null) => {
    if (!f) return;
    onChange({ ...v, avatar: await readAs(f) });
  };
  const onPhotos = async (files: FileList | null) => {
    if (!files) return;
    const remain = 6 - v.lifePhotos.length;
    const arr = Array.from(files).slice(0, Math.max(remain, 0));
    const urls = await Promise.all(arr.map(readAs));
    onChange({ ...v, lifePhotos: [...v.lifePhotos, ...urls].slice(0, 6) });
  };

  return (
    <div className="space-y-5">
      {/* 头像 */}
      <div>
        <FieldLabel required>头像</FieldLabel>
        <div className="flex items-center gap-4 rounded-2xl bg-surface p-4 shadow-soft">
          <button
            onClick={() => avatarInput.current?.click()}
            className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-muted"
          >
            {v.avatar ? (
              <img src={v.avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              <UserCircle2 className="h-10 w-10 text-muted-foreground" />
            )}
            <span className="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full bg-gradient-brand text-primary-foreground shadow-soft">
              <Camera className="h-3.5 w-3.5" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium">上传清晰正脸照</div>
            <div className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
              将作为推荐卡片主图与对话头像
            </div>
            <Button
              size="sm" variant="outline" className="mt-2 h-8 rounded-full"
              onClick={() => avatarInput.current?.click()}
            >
              {v.avatar ? "重新上传" : "选择图片"}
            </Button>
          </div>
          <input
            ref={avatarInput} type="file" accept="image/*" className="hidden"
            onChange={(e) => onAvatar(e.target.files?.[0])}
          />
        </div>
        <ErrorText msg={errors.avatar} />
      </div>

      {/* 昵称 + 签名 */}
      <div>
        <FieldLabel required>昵称（公开显示）</FieldLabel>
        <Input
          value={v.nickname}
          onChange={(e) => onChange({ ...v, nickname: e.target.value })}
          placeholder={fallbackNickname ? `如 ${fallbackNickname.slice(0,1)}同学` : "起一个有趣的昵称"}
          className="h-12 rounded-xl"
          maxLength={16}
        />
        <ErrorText msg={errors.nickname} />
      </div>

      <div>
        <FieldLabel required>个性签名</FieldLabel>
        <Textarea
          value={v.signature}
          onChange={(e) => onChange({ ...v, signature: e.target.value })}
          rows={3}
          maxLength={60}
          placeholder="一句话介绍你的生活态度，会出现在推荐卡片"
          className="rounded-xl"
        />
        <div className="mt-1 flex items-center justify-between">
          <ErrorText msg={errors.signature} />
          <span className="ml-auto text-[10px] text-muted-foreground">{v.signature.length}/60</span>
        </div>
      </div>

      {/* 生活照 */}
      <div>
        <FieldLabel required>生活照（1–6 张）</FieldLabel>
        <div className="grid grid-cols-3 gap-2">
          {v.lifePhotos.map((src, i) => (
            <div key={i} className="relative aspect-square overflow-hidden rounded-xl bg-muted">
              <img src={src} className="h-full w-full object-cover" alt="" />
              <button
                onClick={() => onChange({ ...v, lifePhotos: v.lifePhotos.filter((_, j) => j !== i) })}
                className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/55 text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {v.lifePhotos.length < 6 && (
            <button
              onClick={() => photosInput.current?.click()}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-muted/40 text-muted-foreground"
            >
              <ImagePlus className="h-5 w-5" />
              <span className="text-[10px]">添加</span>
            </button>
          )}
        </div>
        <input
          ref={photosInput} type="file" accept="image/*" multiple className="hidden"
          onChange={(e) => onPhotos(e.target.files)}
        />
        <ErrorText msg={errors.lifePhotos} />
      </div>
    </div>
  );
}

function StepPreferences({
  v, errors, onChange,
}: { v: UserProfile["preferences"]; errors: Record<string, string>; onChange: (v: UserProfile["preferences"]) => void }) {
  const cities = ["北京", "上海", "广州", "深圳", "杭州", "成都", "其他"];
  const ranges = ["22–26", "26–30", "30–35", "35–40", "随缘"];
  const goals: Goal[] = ["以结婚为目标", "认真恋爱", "先了解再说"];
  return (
    <div className="space-y-5">
      <div>
        <FieldLabel required>所在城市</FieldLabel>
        <ChipGroup options={cities} value={v.city} onChange={(c) => onChange({ ...v, city: c })} />
        <ErrorText msg={errors.city} />
      </div>
      <div>
        <FieldLabel required>期望年龄范围</FieldLabel>
        <ChipGroup options={ranges} value={v.ageRange} onChange={(a) => onChange({ ...v, ageRange: a })} />
        <ErrorText msg={errors.ageRange} />
      </div>
      <div>
        <FieldLabel required>关系目标</FieldLabel>
        <ChipGroup options={goals} value={v.goal} onChange={(g) => onChange({ ...v, goal: g })} />
        <ErrorText msg={errors.goal} />
      </div>
    </div>
  );
}

function StepAssessment({
  v, errors, onChange,
}: { v: UserProfile["assessment"]; errors: Record<string, string>; onChange: (v: UserProfile["assessment"]) => void }) {
  const mbtis = ["内向 · 偏 I", "外向 · 偏 E", "平衡型"];
  const attaches = ["安全型", "焦虑型", "回避型", "不太确定"];
  const lifestyles = ["规律早起", "夜猫子", "热爱运动", "宅家系", "爱旅行", "美食家"];
  const values = ["真诚", "成长", "家庭", "事业", "自由", "趣味", "稳定", "浪漫"];
  return (
    <div className="space-y-5">
      <div>
        <FieldLabel required>性格倾向</FieldLabel>
        <ChipGroup options={mbtis} value={v.mbti} onChange={(m) => onChange({ ...v, mbti: m })} />
        <ErrorText msg={errors.mbti} />
      </div>
      <div>
        <FieldLabel required>依附类型</FieldLabel>
        <ChipGroup options={attaches} value={v.attach} onChange={(a) => onChange({ ...v, attach: a })} />
        <ErrorText msg={errors.attach} />
      </div>
      <div>
        <FieldLabel>生活方式（可多选）</FieldLabel>
        <ChipGroup options={lifestyles} value={v.lifestyle} multi onChange={(l) => onChange({ ...v, lifestyle: l })} />
      </div>
      <div>
        <FieldLabel required>价值观（至少 3 个）</FieldLabel>
        <ChipGroup options={values} value={v.values} multi onChange={(l) => onChange({ ...v, values: l })} />
        <ErrorText msg={errors.values} />
      </div>
    </div>
  );
}

/* =================== GATE =================== */
function CompleteProfileGate({ onGo }: { onGo: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-warm shadow-soft">
        <IdCard className="h-8 w-8 text-coral" />
      </div>
      <h2 className="mt-4 text-lg font-bold">完善资料后即可解锁推荐</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        请先完成实名资料、头像与至少 1 张生活照<br />
        缘聚 AI 将基于完整画像为你匹配高契合的人
      </p>
      <Button onClick={onGo} className="mt-6 h-11 rounded-full bg-gradient-brand px-8 shadow-soft">
        去完善资料
      </Button>
    </div>
  );
}

/* =================== BOTTOM TABS =================== */
const TABS: { key: Tab; label: string; icon: any }[] = [
  { key: "discover", label: "推荐", icon: Compass },
  { key: "assess", label: "测评", icon: BarChart3 },
  { key: "chat", label: "对话", icon: MessageCircle },
  { key: "safety", label: "安全", icon: Shield },
  { key: "me", label: "我的", icon: User2 },
];

function BottomTabs({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  return (
    <nav className="z-30 shrink-0 border-t border-border bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5">
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button key={key} onClick={() => setTab(key)} className="flex flex-col items-center gap-1 py-2.5">
              <Icon className={cn("h-5 w-5 transition-colors", active ? "text-primary" : "text-muted-foreground")} strokeWidth={active ? 2.4 : 2} />
              <span className={cn("text-[11px]", active ? "font-medium text-primary" : "text-muted-foreground")}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/* =================== DISCOVER =================== */
function DiscoverTab({
  profile, candidates, onOpen, onChat,
}: { profile: UserProfile; candidates: Candidate[]; onOpen: (c: Candidate) => void; onChat: (c: Candidate) => void }) {
  const ranked = useMemo(
    () =>
      candidates
        .map((c) => ({
          ...c,
          score: c.score || matchScore(profile, {
            age: c.age, city: c.city, job: c.job, goal: c.goal, values: c.values,
          }),
        }))
        .sort((a, b) => b.score - a.score),
    [profile]
  );

  return (
    <div className="h-full overflow-y-auto pb-4">
      <header className="flex items-center justify-between px-5 pb-2 pt-3">
        <div>
          <div className="text-xs text-muted-foreground">今日为你推荐</div>
          <h1 className="text-xl font-bold">{ranked.length} 位高契合度的 TA</h1>
        </div>
        <button className="grid h-10 w-10 place-items-center rounded-full bg-muted">
          <Search className="h-5 w-5" />
        </button>
      </header>

      <div className="mt-2 space-y-4 px-5">
        {ranked.map((c) => (
          <CandidateCard key={c.id} c={c} onOpen={() => onOpen(c)} onChat={() => onChat(c)} />
        ))}
      </div>
    </div>
  );
}

function CandidateCard({ c, onOpen, onChat }: { c: Candidate; onOpen: () => void; onChat: () => void }) {
  return (
    <article className="overflow-hidden rounded-3xl bg-surface shadow-card">
      <div className="relative h-48 w-full">
        <img src={c.photos[0]} alt={c.name} className="h-full w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 text-white">
              <div className="flex items-center gap-2">
                {/* 公开使用昵称（候选人侧 c.name 视为昵称） */}
                <h3 className="truncate text-lg font-bold">{c.name}</h3>
                <span className="shrink-0 text-sm opacity-90">{c.age}岁</span>
                {c.verified.includes("实名") && (
                  <BadgeCheck className="h-4 w-4 shrink-0 text-gold" fill="currentColor" />
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs opacity-90">
                <MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{c.city}</span>
                <span className="opacity-60">·</span>
                <Briefcase className="h-3 w-3 shrink-0" /><span className="truncate">{c.job}</span>
              </div>
            </div>
            <div className="shrink-0 rounded-2xl bg-white/95 px-3 py-1.5 text-center shadow-soft">
              <div className="text-[10px] text-muted-foreground">缘分值</div>
              <div className="text-xl font-bold leading-none text-coral">{c.score}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 pb-4 pt-3">
        <div className="flex items-center gap-1.5 text-xs">
          <Target className="h-3.5 w-3.5 shrink-0 text-jade" />
          <span className="truncate text-foreground">{c.goal}</span>
          <span className="ml-auto flex shrink-0 gap-1">
            {c.verified.map((v) => (
              <span key={v} className="rounded-full bg-jade/15 px-1.5 py-0.5 text-[10px] text-jade">
                ✓{v}
              </span>
            ))}
          </span>
        </div>

        {/* 个性签名 */}
        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-foreground/80">{c.bio}</p>

        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {c.photos.slice(0, 3).map((p, i) => (
            <img key={i} src={p} alt="" className="aspect-square w-full rounded-lg object-cover" />
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
            <X className="h-5 w-5" />
          </button>
          <Button onClick={onOpen} variant="outline" className="h-11 flex-1 rounded-full">
            <Sparkles className="mr-1 h-4 w-4 text-gold" />缘分报告
          </Button>
          <Button onClick={onChat} className="h-11 flex-1 rounded-full bg-gradient-brand">
            <Heart className="mr-1 h-4 w-4" fill="currentColor" />连接
          </Button>
        </div>
      </div>
    </article>
  );
}

/* =================== MATCH REPORT =================== */
function MatchReport({ c, onBack, onChat }: { c: Candidate; onBack: () => void; onChat: () => void }) {
  const data = useMemo(() => c.radar.map((r) => ({ subject: r.dim, 我: r.me, TA: r.ta })), [c]);
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <header className="z-20 flex shrink-0 items-center gap-3 bg-surface/95 px-4 py-3 backdrop-blur">
        <button onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full bg-muted">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold">{c.name} · 缘分报告</h1>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto pb-5">
        <section className="px-5 pt-3">
          <div className="flex items-center gap-3 rounded-2xl bg-gradient-warm p-4 shadow-soft">
            <Avatar className="h-14 w-14 ring-2 ring-surface">
              <AvatarImage src={c.avatar} />
              <AvatarFallback>{c.name[0]}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-semibold">{c.name}</span>
                <span className="text-xs text-muted-foreground">{c.age}岁 · {c.city.split(" ")[0]}</span>
              </div>
              <div className="mt-0.5 truncate text-xs text-muted-foreground">{c.job} · {c.goal}</div>
            </div>
            <div className="shrink-0 rounded-xl bg-surface px-3 py-1.5 text-center shadow-soft">
              <div className="text-[10px] text-muted-foreground">缘分值</div>
              <div className="text-lg font-bold text-coral">{c.score}</div>
            </div>
          </div>
        </section>

        <section className="mt-4 px-5">
          <h2 className="mb-2 text-sm font-semibold">兼容性雷达</h2>
          <div className="rounded-2xl bg-surface p-3 shadow-soft">
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={data} outerRadius="68%" margin={{ top: 8, right: 28, bottom: 8, left: 28 }}>
                  <PolarGrid stroke="oklch(0.88 0.02 60)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: "oklch(0.35 0.03 30)" }} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar name="TA" dataKey="TA" stroke="oklch(0.72 0.17 30)" fill="oklch(0.72 0.17 30)" fillOpacity={0.35} />
                  <Radar name="我" dataKey="我" stroke="oklch(0.68 0.11 160)" fill="oklch(0.68 0.11 160)" fillOpacity={0.25} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-1 flex items-center justify-center gap-4 text-xs">
              <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-jade" />我</span>
              <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-coral" />TA</span>
            </div>
          </div>
        </section>

        <section className="mt-4 px-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <Bot className="h-4 w-4 text-coral" />AI 解读
          </h2>
          <div className="space-y-2 rounded-2xl bg-surface p-4 shadow-soft">
            {c.insights.map((s, i) => (
              <div key={i} className="flex gap-2 text-sm leading-relaxed text-foreground/85">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                <p>{s}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-4 px-5">
          <h2 className="mb-2 text-sm font-semibold">匹配维度</h2>
          <div className="space-y-3 rounded-2xl bg-surface p-4 shadow-soft">
            {c.radar.map((r) => {
              const avg = Math.round((r.me + r.ta) / 2);
              return (
                <div key={r.dim}>
                  <div className="flex justify-between text-xs">
                    <span>{r.dim}</span>
                    <span className="font-medium text-coral">{avg}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-gradient-brand" style={{ width: `${avg}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mt-4 px-5">
          <h2 className="mb-2 text-sm font-semibold">生活照</h2>
          <div className="grid grid-cols-3 gap-1.5">
            {c.photos.map((p, i) => (
              <img key={i} src={p} alt="" className="aspect-square w-full rounded-xl object-cover" />
            ))}
          </div>
        </section>
      </main>

      <div className="z-30 shrink-0 border-t border-border bg-surface/95 px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur">
        <Button onClick={onChat} className="h-12 w-full rounded-full bg-gradient-brand text-base shadow-soft">
          <MessageCircle className="mr-2 h-5 w-5" />开启对话
        </Button>
      </div>
    </div>
  );
}

/* =================== ASSESS =================== */
type BigFiveKey = "openness" | "conscientiousness" | "extraversion" | "agreeableness" | "neuroticism";
type BigFiveItem = { id: string; trait: BigFiveKey; text: string; reverse?: boolean };

const BIG_FIVE_META: Record<BigFiveKey, {
  label: string;
  color: string;
  high: string;
  mid: string;
  low: string;
  relation: string;
}> = {
  openness: {
    label: "开放性",
    color: "bg-coral",
    high: "想象力强，愿意尝试新体验，适合一起探索新鲜生活方式。",
    mid: "在新鲜感和稳定感之间较平衡，能接受变化，也重视现实安排。",
    low: "更偏务实和稳定，熟悉的节奏会让你更安心。",
    relation: "约会中可安排展览、旅行、阅读等探索型话题，但也要保留确定性。",
  },
  conscientiousness: {
    label: "尽责性",
    color: "bg-gold",
    high: "计划感和责任感强，重视承诺、边界和长期规划。",
    mid: "能完成重要事项，但也需要一定弹性空间。",
    low: "更随性，可能不喜欢被严格计划束缚，适合轻松推进关系。",
    relation: "适合提前讨论见面节奏、财务观和未来安排，减少临时变化造成的不安。",
  },
  extraversion: {
    label: "外向性",
    color: "bg-jade",
    high: "社交能量足，表达直接，关系推进会更主动。",
    mid: "社交和独处都需要，熟悉后会更自然表达。",
    low: "更安静内敛，需要慢热和安全感，不代表缺少兴趣。",
    relation: "沟通时给彼此留出回应时间，线下约会可从低压力场景开始。",
  },
  agreeableness: {
    label: "宜人性",
    color: "bg-primary",
    high: "共情和合作倾向强，愿意照顾对方感受。",
    mid: "能体谅他人，也能坚持个人边界。",
    low: "更强调独立判断和直接表达，冲突中需要注意语气。",
    relation: "亲密关系中要把真实需求说清楚，避免过度迁就或过度防御。",
  },
  neuroticism: {
    label: "情绪敏感度",
    color: "bg-muted-foreground",
    high: "对压力和不确定更敏感，关系中需要稳定回应和明确安全感。",
    mid: "情绪反应适中，通常能在压力中恢复平衡。",
    low: "情绪稳定度较高，遇到冲突时更容易保持冷静。",
    relation: "建议匹配沟通稳定、边界清楚的人，重要议题不要用冷处理。",
  },
};

const BIG_FIVE_ITEMS: BigFiveItem[] = [
  { id: "o1", trait: "openness", text: "我喜欢接触新观点、新体验或不一样的生活方式。" },
  { id: "c1", trait: "conscientiousness", text: "我通常会提前计划，并按时完成重要事情。" },
  { id: "e1", trait: "extraversion", text: "和别人交流会让我感到有能量。" },
  { id: "a1", trait: "agreeableness", text: "我会主动体谅别人的感受。" },
  { id: "n1", trait: "neuroticism", text: "遇到不确定的事情时，我容易紧张或担心。" },
  { id: "o2", trait: "openness", text: "我欣赏艺术、想象力或有创意的表达。" },
  { id: "c2", trait: "conscientiousness", text: "我会认真对待承诺，不喜欢随便失约。" },
  { id: "e2", trait: "extraversion", text: "我愿意主动开启谈话，推动关系继续了解。" },
  { id: "a2", trait: "agreeableness", text: "我愿意花时间帮助重要的人。" },
  { id: "n2", trait: "neuroticism", text: "我的情绪有时会因为小事起伏明显。" },
  { id: "o3", trait: "openness", text: "我更喜欢熟悉、固定、可预期的安排。", reverse: true },
  { id: "c3", trait: "conscientiousness", text: "我常常拖延到最后一刻才处理事情。", reverse: true },
  { id: "e3", trait: "extraversion", text: "在陌生人面前，我通常比较安静。", reverse: true },
  { id: "a3", trait: "agreeableness", text: "我容易先挑剔别人，而不是理解对方。", reverse: true },
  { id: "n3", trait: "neuroticism", text: "面对压力时，我通常能很快冷静下来。", reverse: true },
  { id: "o4", trait: "openness", text: "我愿意思考抽象问题，比如价值观、人生选择或关系模式。" },
  { id: "c4", trait: "conscientiousness", text: "我的生活环境和日程通常比较有条理。" },
  { id: "e4", trait: "extraversion", text: "我不太喜欢成为关注焦点。", reverse: true },
  { id: "a4", trait: "agreeableness", text: "我能让身边的人感到放松和被尊重。" },
  { id: "n4", trait: "neuroticism", text: "我很少因为小事反复烦恼。", reverse: true },
];

const SCORE_LABELS = ["很不像我", "比较不像", "一般", "比较像", "很像"];

function AssessTab() {
  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem("yuanju-big-five-answers") || "{}");
    } catch {
      return {};
    }
  });
  const [savedAt, setSavedAt] = useState(() => localStorage.getItem("yuanju-big-five-saved-at") || "");
  const [showQuestions, setShowQuestions] = useState(() => !localStorage.getItem("yuanju-big-five-saved-at"));

  useEffect(() => {
    localStorage.setItem("yuanju-big-five-answers", JSON.stringify(answers));
  }, [answers]);

  const answered = Object.keys(answers).length;
  const results = (Object.keys(BIG_FIVE_META) as BigFiveKey[]).map((trait) => {
    const items = BIG_FIVE_ITEMS.filter((item) => item.trait === trait);
    const total = items.reduce((sum, item) => {
      const raw = answers[item.id] ?? 3;
      return sum + (item.reverse ? 6 - raw : raw);
    }, 0);
    const average = total / items.length;
    const percent = Math.round(((average - 1) / 4) * 100);
    const band = percent >= 70 ? "high" : percent >= 45 ? "mid" : "low";
    return { trait, ...BIG_FIVE_META[trait], percent, band };
  });
  const complete = answered === BIG_FIVE_ITEMS.length;
  const topTraits = results
    .filter((result) => result.trait !== "neuroticism")
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 2);

  const resetTest = () => {
    setAnswers({});
    setSavedAt("");
    setShowQuestions(true);
    localStorage.removeItem("yuanju-big-five-saved-at");
    localStorage.removeItem("yuanju-big-five-answers");
  };

  const saveResult = () => {
    if (!complete) return;
    const nextSavedAt = new Date().toISOString();
    localStorage.setItem("yuanju-big-five-saved-at", nextSavedAt);
    localStorage.setItem("yuanju-big-five-answers", JSON.stringify(answers));
    setSavedAt(nextSavedAt);
    setShowQuestions(false);
  };

  if (!showQuestions) {
    return (
      <div className="h-full overflow-y-auto px-5 pb-6 pt-3">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">人格测评</h1>
            <p className="mt-1 text-sm text-muted-foreground">基于 IPIP 大五人格开放量表改编</p>
          </div>
          <div className="shrink-0 rounded-2xl bg-surface px-3 py-2 text-center shadow-soft">
            <div className="text-[10px] text-muted-foreground">状态</div>
            <div className="text-sm font-bold text-coral">{savedAt ? "已保存" : "未开始"}</div>
          </div>
        </header>

        <section className="mt-4 rounded-3xl bg-gradient-brand p-5 text-primary-foreground shadow-card">
          <div className="flex items-center gap-2 text-xs opacity-90">
            <Sparkles className="h-4 w-4" /> Big Five / OCEAN
          </div>
          <div className="mt-2 text-2xl font-bold leading-tight">
            {savedAt ? `${topTraits.map((item) => item.label).join(" + ")}型` : "开始一次真实人格测评"}
          </div>
          <p className="mt-2 text-sm leading-relaxed opacity-90">
            {savedAt
              ? `结果已保存。你的突出维度是${topTraits.map((item) => item.label).join("、")}。`
              : "完成 20 道题后，系统会生成五维人格结果和婚恋关系建议。"}
          </p>
        </section>

        {savedAt && (
          <section className="mt-5 rounded-3xl bg-surface p-5 shadow-soft">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">已保存结果</h2>
              <span className="text-[11px] text-muted-foreground">
                {new Date(savedAt).toLocaleDateString("zh-CN")}
              </span>
            </div>
            <div className="mt-3 space-y-4">
              {results.map((result) => (
                <div key={result.trait}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{result.label}</span>
                    <span className="font-semibold text-coral">{result.percent}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", result.color)} style={{ width: `${result.percent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mt-5 rounded-3xl bg-gradient-warm p-5 shadow-card">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Bot className="h-4 w-4 text-coral" />关系画像解读
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-foreground/85">
            {savedAt
              ? `推荐系统会优先关注与你在 ${topTraits.map((item) => item.label).join("、")} 上契合的对象。`
              : "测评保存后，这里会显示你的关系画像摘要和推荐侧重点。"}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button onClick={() => setShowQuestions(true)} className="h-11 rounded-full bg-gradient-brand">
              {savedAt ? "查看题目" : "开始测试"}
            </Button>
            <Button onClick={resetTest} variant="outline" className="h-11 rounded-full">
              重新测试
            </Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto px-5 pb-6 pt-3">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">人格测评</h1>
          <p className="mt-1 text-sm text-muted-foreground">基于 IPIP 大五人格开放量表改编</p>
        </div>
        <div className="shrink-0 rounded-2xl bg-surface px-3 py-2 text-center shadow-soft">
          <div className="text-[10px] text-muted-foreground">进度</div>
          <div className="text-sm font-bold text-coral">{answered}/{BIG_FIVE_ITEMS.length}</div>
        </div>
      </header>

      <section className="mt-4 rounded-3xl bg-gradient-brand p-5 text-primary-foreground shadow-card">
        <div className="flex items-center gap-2 text-xs opacity-90">
          <Sparkles className="h-4 w-4" /> Big Five / OCEAN
        </div>
        <div className="mt-2 text-2xl font-bold leading-tight">
          {complete ? `${topTraits.map((item) => item.label).join(" + ")}型` : "完成题目后生成画像"}
        </div>
        <p className="mt-2 text-sm leading-relaxed opacity-90">
          {complete
            ? `你的突出维度是${topTraits.map((item) => item.label).join("、")}。系统会结合这些结果优化推荐和沟通建议。`
            : "请按当下真实状态作答，结果会展示五个连续维度，而不是把你固定成单一类型。"}
        </p>
      </section>

      <section className="mt-5 space-y-3">
        {BIG_FIVE_ITEMS.map((item, index) => (
          <article key={item.id} className="rounded-2xl bg-surface p-4 shadow-soft">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-relaxed text-foreground">{item.text}</p>
                <div className="mt-3 grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((score) => {
                    const active = answers[item.id] === score;
                    return (
                      <button
                        key={score}
                        onClick={() => setAnswers((current) => ({ ...current, [item.id]: score }))}
                        className={cn(
                          "flex h-12 flex-col items-center justify-center rounded-xl border text-[10px] transition-all",
                          active
                            ? "border-primary bg-primary text-primary-foreground shadow-soft"
                            : "border-border bg-background text-muted-foreground"
                        )}
                      >
                        <span className="text-sm font-semibold leading-none">{score}</span>
                        <span className="mt-0.5 leading-none">{SCORE_LABELS[score - 1]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </article>
        ))}
      </section>

      <section className="mt-5 rounded-3xl bg-surface p-5 shadow-soft">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">测评结果</h2>
          <div className="flex gap-2">
            {complete && (
              <Button size="sm" className="h-8 rounded-full bg-gradient-brand text-[11px]" onClick={saveResult}>
                保存结果
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-full text-[11px]"
              onClick={resetTest}
            >
              重新测
            </Button>
          </div>
        </div>
        {!complete && (
          <div className="mt-3 rounded-2xl bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
            还差 {BIG_FIVE_ITEMS.length - answered} 题。完成后将生成五维人格结果、关系建议和匹配侧重点。
          </div>
        )}
        <div className="mt-3 space-y-4">
          {results.map((result) => (
            <div key={result.trait}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">{result.label}</span>
                <span className="font-semibold text-coral">{complete ? result.percent : "--"}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full transition-all", result.color)}
                  style={{ width: complete ? `${result.percent}%` : "0%" }}
                />
              </div>
              {complete && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                  {result[result.band]} {result.relation}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {complete && (
        <section className="mt-5 rounded-3xl bg-gradient-warm p-5 shadow-card">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold">
            <Bot className="h-4 w-4 text-coral" />关系画像解读
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-foreground/85">
            你更适合与沟通节奏清晰、价值观可讨论、愿意逐步建立信任的人发展关系。
            推荐系统会优先关注与你在 {topTraits.map((item) => item.label).join("、")} 上契合的对象。
          </p>
        </section>
      )}
    </div>
  );
}

/* =================== CHAT =================== */
function ChatListTab({
  candidates,
  conversations,
  onOpen,
}: { candidates: Candidate[]; conversations: Conversation[]; onOpen: (c: Candidate) => void }) {
  const rows = conversations.length
    ? conversations.map((conversation) => ({
        candidate: conversation.candidate,
        preview: conversation.messages.at(-1)?.text || "点击继续对话",
        time: conversation.updatedAt ? "最近" : "刚刚",
        unread: false,
      }))
    : candidates.map((candidate, index) => ({
        candidate,
        preview: ["你好呀～看你也喜欢看展", "周末去徒步吗？", "AI 建议：从兴趣开启对话"][index] || "点击开启对话",
        time: ["刚刚", "10分钟前", "昨天"][index] || "最近",
        unread: index === 0,
      }));

  return (
    <div className="h-full overflow-y-auto px-5 pb-6 pt-3">
      <h1 className="text-xl font-bold">对话</h1>
      <p className="mt-1 text-sm text-muted-foreground">AI 会帮你破冰、识别风险</p>

      <div className="mt-4 space-y-2">
        {rows.map(({ candidate: c, preview, time, unread }) => (
          <button
            key={c.id}
            onClick={() => onOpen(c)}
            className="flex w-full items-center gap-3 rounded-2xl bg-surface p-3 text-left shadow-soft"
          >
            <Avatar className="h-12 w-12 shrink-0">
              <AvatarImage src={c.avatar} />
              <AvatarFallback>{c.name[0]}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <span className="truncate font-medium">{c.name}</span>
                <span className="shrink-0 text-[10px] text-muted-foreground">
                  {time}
                </span>
              </div>
              <div className="mt-0.5 truncate text-xs text-muted-foreground">
                {preview}
              </div>
            </div>
            {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-coral" />}
          </button>
        ))}
      </div>
    </div>
  );
}

function ChatRoom({
  c,
  conversation,
  onBack,
  onConversationChange,
}: {
  c: Candidate;
  conversation: Conversation | null;
  onBack: () => void;
  onConversationChange: (conversation: Conversation) => void;
}) {
  const [msgs, setMsgs] = useState<ChatMessage[]>(conversation?.messages?.length ? conversation.messages : sampleChat);
  const [text, setText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  useEffect(() => {
    setMsgs(conversation?.messages?.length ? conversation.messages : sampleChat);
    setIsTyping(false);
  }, [conversation?.id]);

  const waitForTyping = (content: string) =>
    new Promise((resolve) => window.setTimeout(resolve, Math.min(2200, 900 + content.length * 35)));

  const send = async (t: string) => {
    const clean = t.trim();
    if (!clean || isTyping) return;
    const optimistic: ChatMessage = { from: "me", text: t, time: "现在" };
    setMsgs((m) => [...m, optimistic]);
    setText("");
    setIsTyping(true);
    if (!conversation?.id) {
      await waitForTyping(clean);
      setMsgs((m) => [...m, { from: "ta", text: "我看到了，我们可以慢慢聊聊彼此的生活节奏。", time: "现在" }]);
      setIsTyping(false);
      return;
    }
    try {
      const data = await api<{ conversation: Record<string, any> }>(`/api/conversations/${conversation.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ text: clean }),
      });
      const next = conversationFromServer(data.conversation);
      await waitForTyping(clean);
      setMsgs(next.messages);
      onConversationChange(next);
    } catch {
      await waitForTyping(clean);
      setMsgs((m) => [...m, { from: "ta", text: "消息已暂存在本地，稍后会自动重试。", time: "现在" }]);
    } finally {
      setIsTyping(false);
    }
  };
  return (
    <div className="flex h-full w-full flex-col bg-background">
      <header className="z-20 flex items-center gap-3 border-b border-border bg-surface px-3 py-2.5">
        <button onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full bg-muted">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <Avatar className="h-9 w-9">
          <AvatarImage src={c.avatar} />
          <AvatarFallback>{c.name[0]}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{c.name}</div>
          <div className="text-[10px] text-jade">在线 · 缘分值 {c.score}</div>
        </div>
        <ShieldCheck className="h-5 w-5 text-jade" />
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="mx-auto mb-3 w-fit rounded-full bg-muted px-3 py-1 text-[10px] text-muted-foreground">
          缘聚 AI 已为你们启用安全对话保护
        </div>
        {msgs.map((m, i) => (
          <div key={i} className={cn("mb-2.5 flex", m.from === "me" ? "justify-end" : "justify-start")}>
            {m.from === "ta" && (
              <Avatar className="mr-2 h-7 w-7 shrink-0">
                <AvatarImage src={c.avatar} />
              </Avatar>
            )}
            <div className={cn(
              "max-w-[72%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-soft",
              m.from === "me"
                ? "rounded-br-md bg-gradient-brand text-primary-foreground"
                : "rounded-bl-md bg-surface text-foreground"
            )}>
              {m.text}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="mb-2.5 flex justify-start">
            <Avatar className="mr-2 h-7 w-7 shrink-0">
              <AvatarImage src={c.avatar} />
              <AvatarFallback>{c.name[0]}</AvatarFallback>
            </Avatar>
            <div className="rounded-2xl rounded-bl-md bg-surface px-3.5 py-2 text-sm leading-relaxed text-muted-foreground shadow-soft">
              <div className="flex items-center gap-2">
                <span>对方正在输入中</span>
                <span className="flex items-center gap-1">
                  {[0, 1, 2].map((dot) => (
                    <i
                      key={dot}
                      className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60"
                      style={{ animationDelay: `${dot * 120}ms` }}
                    />
                  ))}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-border bg-surface/95 px-3 pt-2 backdrop-blur">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-gold" />AI 破冰建议
        </div>
        <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-2">
          {icebreakers.map((s, i) => (
            <button
              key={i}
              onClick={() => send(s)}
              className="shrink-0 max-w-[260px] rounded-2xl border border-border bg-background px-3 py-2 text-left text-xs leading-relaxed text-foreground/80"
            >
              {s}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 py-2 pb-[calc(env(safe-area-inset-bottom)+8px)]">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send(text)}
            placeholder={isTyping ? "等对方回复后再继续…" : "发条消息…"}
            className="h-11 flex-1 rounded-full bg-muted"
            disabled={isTyping}
          />
          <button
            onClick={() => send(text)}
            disabled={isTyping || !text.trim()}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-brand text-primary-foreground shadow-soft disabled:opacity-50"
          >
            <Send className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* =================== SAFETY =================== */
function SafetyTab() {
  const [text, setText] = useState("我们今天投资点项目吧，稳赚不赔");
  const [riskMessage, setRiskMessage] = useState("");
  const risky = /投资|稳赚|加我微信|借钱|转账|加我QQ/.test(text) || riskMessage.includes("风险");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      api<{ message: string }>("/api/risk-check", {
        method: "POST",
        body: JSON.stringify({ text }),
      })
        .then((data) => setRiskMessage(data.message))
        .catch(() => setRiskMessage(""));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [text]);

  const verifs = [
    { k: "实名认证", done: true, icon: FileCheck },
    { k: "活体认证", done: true, icon: ScanFace },
    { k: "学历认证", done: true, icon: GraduationCap },
    { k: "职业认证", done: false, icon: Briefcase },
    { k: "收入认证", done: false, icon: Wallet },
  ];

  return (
    <div className="h-full overflow-y-auto px-5 pb-6 pt-3">
      <h1 className="text-xl font-bold">安全中心</h1>
      <p className="mt-1 text-sm text-muted-foreground">认证越多，缘分匹配优先级越高</p>

      <div className="mt-4 rounded-3xl bg-gradient-warm p-5 shadow-card">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-surface shadow-soft">
            <ShieldCheck className="h-6 w-6 text-jade" />
          </div>
          <div>
            <div className="text-sm text-muted-foreground">安全等级</div>
            <div className="text-xl font-bold">高 · 已完成 3/5 项</div>
          </div>
        </div>
        <Progress value={60} className="mt-3 h-2" />
      </div>

      <section className="mt-5">
        <h2 className="mb-2 text-sm font-semibold">认证中心</h2>
        <div className="space-y-2">
          {verifs.map(({ k, done, icon: Icon }) => (
            <div key={k} className="flex items-center gap-3 rounded-2xl bg-surface p-3.5 shadow-soft">
              <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                done ? "bg-jade/15 text-jade" : "bg-muted text-muted-foreground")}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{k}</div>
                <div className="text-[11px] text-muted-foreground">
                  {done ? "已通过审核" : "去完成可获得专属徽章"}
                </div>
              </div>
              {done ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-jade" />
              ) : (
                <Button size="sm" variant="outline" className="shrink-0 rounded-full">去认证</Button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-5 rounded-3xl bg-surface p-5 shadow-soft">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <AlertTriangle className="h-4 w-4 text-coral" />风险话术检测
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">粘贴对方话术，AI 实时识别诈骗 / PUA / 推销</p>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className="mt-3 rounded-xl bg-muted" />
        <div className={cn(
          "mt-3 flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed",
          risky ? "bg-coral/12 text-coral" : "bg-jade/12 text-jade"
        )}>
          {risky ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <div>
            {risky
              ? (riskMessage || "检测到「投资 / 稳赚」高风险话术，建议立即停止资金往来，必要时举报。")
              : (riskMessage || "未检测到风险关键词，请继续保持理性沟通。")}
          </div>
        </div>
      </section>

      <section className="mt-5 flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-soft">
        <Lock className="h-5 w-5 text-foreground/70" />
        <div className="flex-1 text-xs leading-relaxed text-muted-foreground">
          缘聚 AI 全程加密保护你的隐私，照片与通话不会泄露给第三方
        </div>
      </section>
    </div>
  );
}

/* =================== ME =================== */
type MePanel = "home" | "settings" | "privacy" | "feedback" | "certification";

function PanelHeader({ title, subtitle, onBack }: { title: string; subtitle?: string; onBack: () => void }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur">
      <button onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full bg-muted">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold">{title}</h1>
        {subtitle && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{subtitle}</p>}
      </div>
    </header>
  );
}

function ToggleControl({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors",
        checked ? "bg-primary" : "bg-muted"
      )}
    >
      <span
        className={cn(
          "absolute top-1 h-5 w-5 rounded-full bg-surface shadow-soft transition-transform",
          checked ? "translate-x-6" : "translate-x-1"
        )}
      />
    </button>
  );
}

function SettingRow({
  icon: Icon, title, desc, children,
}: { icon: any; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-border px-4 py-3.5 last:border-b-0">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted text-foreground/70">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{title}</div>
        {desc && <div className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

function MeSettingsPanel({
  settings, saving, onBack, onSave,
}: { settings: AccountSettings; saving: boolean; onBack: () => void; onSave: (settings: AccountSettings) => void }) {
  const [cleared, setCleared] = useState(false);
  const update = (patch: Partial<AccountSettings>) => onSave({ ...settings, ...patch });
  return (
    <div className="h-full overflow-y-auto bg-background pb-6">
      <PanelHeader title="设置" subtitle={saving ? "正在保存..." : "账号、通知与本地数据"} onBack={onBack} />
      <section className="mx-5 mt-5 overflow-hidden rounded-2xl bg-surface shadow-soft">
        <SettingRow icon={Bell} title="安全提醒" desc="异常登录、举报结果和风控提醒">
          <ToggleControl checked={settings.securityAlerts} onChange={(v) => update({ securityAlerts: v })} />
        </SettingRow>
        <SettingRow icon={Mail} title="邮箱通知" desc="重要消息和客服工单进度同步到邮箱">
          <ToggleControl checked={settings.emailNotifications} onChange={(v) => update({ emailNotifications: v })} />
        </SettingRow>
        <SettingRow icon={Smartphone} title="手机推送" desc="新消息和推荐更新的 App 推送开关">
          <ToggleControl checked={settings.pushNotifications} onChange={(v) => update({ pushNotifications: v })} />
        </SettingRow>
      </section>

      <section className="mx-5 mt-5 overflow-hidden rounded-2xl bg-surface shadow-soft">
        <SettingRow icon={KeyRound} title="二次验证" desc="登录时增加验证码校验，保护账号安全">
          <ToggleControl checked={settings.twoFactor} onChange={(v) => update({ twoFactor: v })} />
        </SettingRow>
        <SettingRow icon={Database} title="本地测评缓存" desc={cleared ? "已清除本机保存的测评缓存" : "清除本机浏览器里的测评临时答案"}>
          <Button
            variant="outline"
            size="sm"
            className="h-8 rounded-full text-[11px]"
            onClick={() => {
              localStorage.removeItem("yuanju-big-five-answers");
              localStorage.removeItem("yuanju-big-five-saved-at");
              setCleared(true);
            }}
          >
            清除
          </Button>
        </SettingRow>
      </section>

      <section className="mx-5 mt-5 rounded-2xl bg-gradient-warm p-4 text-xs leading-relaxed text-foreground/75 shadow-soft">
        设置会保存到后端账号数据中；本地缓存只影响当前浏览器，不会删除服务器资料。
      </section>
    </div>
  );
}

function PrivacySecurityPanel({
  settings, saving, onBack, onSave,
}: { settings: AccountSettings; saving: boolean; onBack: () => void; onSave: (settings: AccountSettings) => void }) {
  const update = (patch: Partial<AccountSettings>) => onSave({ ...settings, ...patch });
  const permissions: { key: MessagePermission; label: string; desc: string }[] = [
    { key: "matched", label: "仅匹配对象", desc: "默认推荐，先建立互相匹配再聊天" },
    { key: "verified", label: "仅认证用户", desc: "只允许完成真人或实名认证的人联系你" },
    { key: "all", label: "所有用户", desc: "曝光更高，但需要更主动筛选" },
  ];
  return (
    <div className="h-full overflow-y-auto bg-background pb-6">
      <PanelHeader title="隐私与安全" subtitle={saving ? "正在保存..." : "控制资料可见范围和沟通边界"} onBack={onBack} />
      <section className="mx-5 mt-5 overflow-hidden rounded-2xl bg-surface shadow-soft">
        <SettingRow icon={EyeOff} title="隐私保护模式" desc="真实姓名、联系方式和精确位置默认不对外展示">
          <ToggleControl checked={settings.privacyMode} onChange={(v) => update({ privacyMode: v })} />
        </SettingRow>
        <SettingRow icon={Eye} title="资料可被推荐" desc="关闭后暂停进入他人推荐列表，但不影响你主动浏览">
          <ToggleControl checked={settings.profileVisible} onChange={(v) => update({ profileVisible: v })} />
        </SettingRow>
        <SettingRow icon={MessageCircle} title="已读回执" desc="控制对方是否能看到你已读消息">
          <ToggleControl checked={settings.readReceipts} onChange={(v) => update({ readReceipts: v })} />
        </SettingRow>
      </section>

      <section className="mx-5 mt-5 rounded-2xl bg-surface p-4 shadow-soft">
        <h2 className="text-sm font-semibold">谁可以联系我</h2>
        <div className="mt-3 space-y-2">
          {permissions.map((item) => {
            const active = settings.messagePermission === item.key;
            return (
              <button
                key={item.key}
                onClick={() => update({ messagePermission: item.key })}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors",
                  active ? "border-primary bg-primary/10" : "border-border bg-background"
                )}
              >
                <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border", active ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                  {active && <CheckCircle2 className="h-3.5 w-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{item.label}</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">{item.desc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mx-5 mt-5 rounded-2xl bg-jade/10 p-4 text-xs leading-relaxed text-foreground/75">
        <div className="flex items-center gap-2 font-medium text-jade">
          <ShieldCheck className="h-4 w-4" />安全策略已启用
        </div>
        <p className="mt-2">平台会自动拦截索要转账、诱导加外部联系方式、辱骂骚扰等高风险内容。</p>
      </section>
    </div>
  );
}

function SupportFeedbackPanel({ onBack }: { onBack: () => void }) {
  const [category, setCategory] = useState("使用问题");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const categories = ["使用问题", "账号与登录", "隐私安全", "匹配推荐", "举报投诉"];

  const submit = async () => {
    setStatus("");
    setSubmitting(true);
    try {
      const data = await api<{ ticket: { id: string } }>("/api/support-tickets", {
        method: "POST",
        body: JSON.stringify({ category, contact, message }),
      });
      setStatus(`已提交，工单编号：${data.ticket.id}`);
      setMessage("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "提交失败，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-background pb-6">
      <PanelHeader title="客服与反馈" subtitle="提交问题会生成后端工单" onBack={onBack} />
      <section className="mx-5 mt-5 rounded-2xl bg-surface p-4 shadow-soft">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Headphones className="h-4 w-4 text-coral" />问题类型
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((item) => (
            <button
              key={item}
              onClick={() => setCategory(item)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs",
                category === item ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"
              )}
            >
              {item}
            </button>
          ))}
        </div>
        <label className="mt-4 block text-xs text-muted-foreground">联系方式（选填）</label>
        <Input
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="邮箱 / 手机号，便于客服回复"
          className="mt-1 h-11 rounded-xl"
        />
        <label className="mt-4 block text-xs text-muted-foreground">问题描述</label>
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          maxLength={500}
          placeholder="请描述遇到的问题、页面位置、希望我们如何处理"
          className="mt-1 rounded-xl"
        />
        <div className="mt-2 text-right text-[10px] text-muted-foreground">{message.length}/500</div>
        {status && (
          <div className={cn(
            "mt-3 rounded-xl p-3 text-xs",
            status.startsWith("已提交") ? "bg-jade/12 text-jade" : "bg-coral/12 text-coral"
          )}>
            {status}
          </div>
        )}
        <Button onClick={submit} disabled={submitting} className="mt-4 h-11 w-full rounded-full bg-gradient-brand">
          {submitting ? "提交中..." : "提交反馈"}
        </Button>
      </section>

      <section className="mx-5 mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-gradient-warm p-4 shadow-soft">
          <Mail className="h-5 w-5 text-coral" />
          <div className="mt-2 text-sm font-semibold">响应时间</div>
          <div className="mt-1 text-[11px] leading-relaxed text-muted-foreground">普通问题 24 小时内处理，安全问题优先处理。</div>
        </div>
        <div className="rounded-2xl bg-surface p-4 shadow-soft">
          <Shield className="h-5 w-5 text-jade" />
          <div className="mt-2 text-sm font-semibold">隐私保护</div>
          <div className="mt-1 text-[11px] leading-relaxed text-muted-foreground">反馈内容只用于客服处理和产品改进。</div>
        </div>
      </section>
    </div>
  );
}

function CertificationPanel({ onBack, onEdit }: { onBack: () => void; onEdit: () => void }) {
  const items = [
    { label: "实名认证", done: true, icon: IdCard },
    { label: "真人头像", done: true, icon: ScanFace },
    { label: "生活照完善", done: true, icon: ImagePlus },
    { label: "职业认证", done: false, icon: Briefcase },
  ];
  return (
    <div className="h-full overflow-y-auto bg-background pb-6">
      <PanelHeader title="我的认证" subtitle="认证越完整，推荐权重越高" onBack={onBack} />
      <section className="mx-5 mt-5 space-y-2">
        {items.map(({ label, done, icon: Icon }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl bg-surface p-3.5 shadow-soft">
            <div className={cn("grid h-10 w-10 place-items-center rounded-xl", done ? "bg-jade/15 text-jade" : "bg-muted text-muted-foreground")}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">{label}</div>
              <div className="text-[11px] text-muted-foreground">{done ? "已通过审核" : "可在资料编辑中补充证明"}</div>
            </div>
            {done ? <CheckCircle2 className="h-5 w-5 text-jade" /> : <Button onClick={onEdit} size="sm" variant="outline" className="rounded-full">去补充</Button>}
          </div>
        ))}
      </section>
      <section className="mx-5 mt-5 rounded-2xl bg-gradient-warm p-4 text-xs leading-relaxed text-foreground/75 shadow-soft">
        后续可接入身份证 OCR、活体检测、学历学信网和职业材料审核接口；当前版本先把认证状态和入口完整呈现出来。
      </section>
    </div>
  );
}

function MeTab({
  profile, settings, onEdit, onLogout, onSettingsChange,
}: {
  profile: UserProfile | null;
  settings: AccountSettings;
  onEdit: () => void;
  onLogout: () => void;
  onSettingsChange: (settings: AccountSettings) => void;
}) {
  const completion = computeProfileCompletion(profile);
  const photos = profile?.display.lifePhotos ?? [];
  const nickname = profile?.display.nickname || "缘聚用户";
  const realMasked = profile?.identity.realName ? maskRealName(profile.identity.realName) : "";
  const photosInput = useRef<HTMLInputElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const [local, setLocal] = useState<{ avatar?: string; lifePhotos?: string[] }>({});
  const [panel, setPanel] = useState<MePanel>("home");
  const [savingSettings, setSavingSettings] = useState(false);

  const avatarSrc = local.avatar ?? profile?.display.avatar ?? "";
  const livePhotos = local.lifePhotos ?? photos;

  const readAs = (f: File) => new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = rej; r.readAsDataURL(f);
  });

  const savePhotos = async (avatar: string, lifePhotos: string[]) => {
    if (!profile) return;
    await api("/api/profile", {
      method: "PUT",
      body: JSON.stringify(profileToServer({
        ...profile,
        display: { ...profile.display, avatar, lifePhotos },
      })),
    }).catch(() => null);
  };

  const saveSettings = async (next: AccountSettings) => {
    onSettingsChange(next);
    setSavingSettings(true);
    try {
      const data = await api<{ settings: AccountSettings }>("/api/settings", {
        method: "PUT",
        body: JSON.stringify(next),
      });
      onSettingsChange(settingsFromServer({ settings: data.settings }));
    } catch {
      onSettingsChange(settings);
    } finally {
      setSavingSettings(false);
    }
  };

  if (panel === "settings") {
    return (
      <MeSettingsPanel
        settings={settings}
        saving={savingSettings}
        onBack={() => setPanel("home")}
        onSave={saveSettings}
      />
    );
  }

  if (panel === "privacy") {
    return (
      <PrivacySecurityPanel
        settings={settings}
        saving={savingSettings}
        onBack={() => setPanel("home")}
        onSave={saveSettings}
      />
    );
  }

  if (panel === "feedback") {
    return <SupportFeedbackPanel onBack={() => setPanel("home")} />;
  }

  if (panel === "certification") {
    return <CertificationPanel onBack={() => setPanel("home")} onEdit={onEdit} />;
  }

  return (
    <div className="h-full overflow-y-auto pb-6">
      <header className="bg-gradient-warm px-5 pb-6 pt-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">我的</h1>
          <button onClick={() => setPanel("settings")} className="grid h-9 w-9 place-items-center rounded-full bg-surface/70">
            <Settings className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <div className="relative">
            <Avatar className="h-20 w-20 ring-4 ring-surface shadow-soft">
              {avatarSrc ? <AvatarImage src={avatarSrc} /> : null}
              <AvatarFallback>{nickname[0]}</AvatarFallback>
            </Avatar>
            <button
              onClick={() => avatarInput.current?.click()}
              className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-gradient-brand text-primary-foreground shadow-soft"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
            <input
              ref={avatarInput} type="file" accept="image/*" className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0]; if (!f) return;
                const url = await readAs(f);
                setLocal((s) => ({ ...s, avatar: url }));
                savePhotos(url, livePhotos);
              }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-lg font-bold">{nickname}</span>
              <BadgeCheck className="h-4 w-4 shrink-0 text-gold" fill="currentColor" />
            </div>
            <div className="mt-0.5 truncate text-xs text-muted-foreground">
              {profile?.preferences.city || "—"} · {profile?.identity.age ? `${profile.identity.age}岁` : "—"} · {profile?.identity.occupation || "—"}
            </div>
            {profile?.display.signature && (
              <p className="mt-1 line-clamp-1 text-[11px] text-foreground/70">「{profile.display.signature}」</p>
            )}
            <div className="mt-1.5 flex flex-wrap gap-1">
              {(profile?.assessment.values ?? ["真诚", "成长", "家庭"]).slice(0, 3).map((t: string) => (
                <span key={t} className="rounded-full bg-coral/15 px-2 py-0.5 text-[10px] text-coral">{t}</span>
              ))}
            </div>
          </div>
        </div>

        {/* 资料完整度 */}
        <div className="mt-4 rounded-2xl bg-surface/80 p-3 shadow-soft backdrop-blur">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">资料完整度</span>
            <span className="font-semibold text-coral">{completion}%</span>
          </div>
          <Progress value={completion} className="mt-2 h-1.5" />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground">
              {completion < 100 ? "完善资料可获得更多优质推荐" : "资料齐全，缘分加倍"}
            </span>
            <Button size="sm" variant="outline" onClick={onEdit} className="h-7 rounded-full text-[11px]">
              <Pencil className="mr-1 h-3 w-3" />编辑
            </Button>
          </div>
        </div>
      </header>

      {/* 实名信息（脱敏） */}
      {realMasked && (
        <section className="mx-5 mt-4 flex items-center gap-3 rounded-2xl bg-jade/10 p-3 text-xs">
          <Lock className="h-4 w-4 shrink-0 text-jade" />
          <div className="flex-1">
            <div className="font-medium text-foreground">实名：{realMasked} · {profile?.identity.gender}</div>
            <div className="text-[10px] text-muted-foreground">仅用于身份核验，不会对外公开</div>
          </div>
          <CheckCircle2 className="h-4 w-4 text-jade" />
        </section>
      )}

      <section className="mx-5 mt-4 rounded-3xl bg-gradient-gold p-4 shadow-card">
        <div className="flex items-center gap-3 text-gold-foreground">
          <Crown className="h-6 w-6" />
          <div className="flex-1">
            <div className="text-sm font-semibold">缘聚 VIP · 解锁更多缘分</div>
            <div className="text-[11px] opacity-80">无限缘分报告 · 优先推荐 · 已读回执</div>
          </div>
          <Button size="sm" className="rounded-full bg-foreground text-background hover:bg-foreground/90">开通</Button>
        </div>
      </section>

      <section className="mt-5 px-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">我的生活照</h2>
          <span className="text-[11px] text-muted-foreground">{livePhotos.length}/6</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {livePhotos.map((p, i) => (
            <div key={i} className="relative aspect-square overflow-hidden rounded-xl bg-muted">
              <img src={p} alt="" className="h-full w-full object-cover" />
              <button
                onClick={() => {
                  const nextPhotos = livePhotos.filter((_, j) => j !== i);
                  setLocal((s) => ({ ...s, lifePhotos: nextPhotos }));
                  savePhotos(avatarSrc, nextPhotos);
                }}
                className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/55 text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {livePhotos.length < 6 && (
            <button
              onClick={() => photosInput.current?.click()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-muted/40 text-muted-foreground"
            >
              <ImagePlus className="h-5 w-5" />
              <span className="text-[10px]">上传</span>
            </button>
          )}
        </div>
        <input
          ref={photosInput} type="file" accept="image/*" multiple className="hidden"
          onChange={async (e) => {
            const fs = e.target.files; if (!fs) return;
            const remain = 6 - livePhotos.length;
            const urls = await Promise.all(Array.from(fs).slice(0, Math.max(remain, 0)).map(readAs));
            const nextPhotos = [...livePhotos, ...urls].slice(0, 6);
            setLocal((s) => ({ ...s, lifePhotos: nextPhotos }));
            savePhotos(avatarSrc, nextPhotos);
          }}
        />
      </section>

      <section className="mt-5 px-5">
        <h2 className="mb-2 text-sm font-semibold">匹配偏好</h2>
        <div className="space-y-2 rounded-2xl bg-surface p-4 shadow-soft">
          {[
            { k: "期望年龄", v: profile?.preferences.ageRange ?? "—" },
            { k: "所在城市", v: profile?.preferences.city ?? "—" },
            { k: "关系目标", v: profile?.preferences.goal ?? "—" },
            { k: "依附倾向", v: profile?.assessment.attach ?? "—" },
          ].map((r) => (
            <div key={r.k} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{r.k}</span>
              <span className="font-medium">{r.v}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-5 px-5">
        <div className="overflow-hidden rounded-2xl bg-surface shadow-soft">
          {[
            { i: Shield, t: "隐私与安全", panel: "privacy" as const },
            { i: BadgeCheck, t: "我的认证", panel: "certification" as const },
            { i: MessageCircle, t: "客服与反馈", panel: "feedback" as const },
          ].map(({ i: Icon, t, panel: nextPanel }) => (
            <button
              key={t}
              onClick={() => setPanel(nextPanel)}
              className="flex w-full items-center gap-3 border-b border-border px-4 py-3.5 text-left last:border-b-0"
            >
              <Icon className="h-4 w-4 text-foreground/70" />
              <span className="flex-1 text-sm">{t}</span>
              <ChevronLeft className="h-4 w-4 rotate-180 text-muted-foreground" />
            </button>
          ))}
        </div>

        <Button onClick={onLogout} variant="outline" className="mt-4 h-11 w-full rounded-full text-coral">
          <LogOut className="mr-2 h-4 w-4" />退出登录
        </Button>
      </section>
    </div>
  );
}
