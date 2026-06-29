const dimensions = ["人格", "价值观", "生活", "条件", "活跃"];
const bigFiveLabels = {
  openness: "开放性",
  conscientiousness: "尽责性",
  extraversion: "外向性",
  agreeableness: "宜人性",
  neuroticism: "情绪敏感"
};

if (window.location.protocol === "file:") {
  window.location.replace("http://127.0.0.1:5173/");
}

const state = {
  authMode: "login",
  user: null,
  candidates: [],
  prompts: [],
  conversations: [],
  memberships: [],
  photos: { avatar: "", lifePhotos: [] },
  onboardingPhotos: { avatar: "", lifePhotos: [] },
  activeConversation: null,
  activeFilter: "all",
  selectedCandidate: null
};

const authScreen = document.querySelector("#authScreen");
const questionnaireScreen = document.querySelector("#questionnaireScreen");
const appShell = document.querySelector("#appShell");
const authForm = document.querySelector("#authForm");
const questionnaireForm = document.querySelector("#questionnaireForm");
const authSubmit = document.querySelector("#authSubmit");
const userName = document.querySelector("#userName");
const matchList = document.querySelector("#matchList");
const candidateSelect = document.querySelector("#candidateSelect");
const analysisText = document.querySelector("#analysisText");
const insightTags = document.querySelector("#insightTags");
const breakdownList = document.querySelector("#breakdownList");
const radarChart = document.querySelector("#radarChart");
const promptBox = document.querySelector("#promptBox");
const dateGuide = document.querySelector("#dateGuide");
const toast = document.querySelector("#toast");
const profileForm = document.querySelector("#profileForm");
const chatTitle = document.querySelector("#chatTitle");
const chatMessages = document.querySelector("#chatMessages");
const chatForm = document.querySelector("#chatForm");
const chatInput = document.querySelector("#chatInput");
const chatSendBtn = document.querySelector("#chatSendBtn");
const conversationList = document.querySelector("#conversationList");
const membershipGrid = document.querySelector("#membershipGrid");
const verificationList = document.querySelector("#verificationList");
const candidatePhotos = document.querySelector("#candidatePhotos");
const avatarInput = document.querySelector("#avatarInput");
const lifePhotoInput = document.querySelector("#lifePhotoInput");
const myAvatarPreview = document.querySelector("#myAvatarPreview");
const myLifePhotos = document.querySelector("#myLifePhotos");
const photoStatus = document.querySelector("#photoStatus");
const onboardingAvatarInput = document.querySelector("#onboardingAvatarInput");
const onboardingLifePhotoInput = document.querySelector("#onboardingLifePhotoInput");
const onboardingAvatarPreview = document.querySelector("#onboardingAvatarPreview");
const onboardingLifePhotos = document.querySelector("#onboardingLifePhotos");
const profileCompletionText = document.querySelector("#profileCompletionText");
const profileCompletionBar = document.querySelector("#profileCompletionBar");
const maskedRealName = document.querySelector("#maskedRealName");
const MAX_LIFE_PHOTOS = 6;

function switchScreen(screen) {
  document.querySelectorAll(".app-screen").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.screen === screen);
  });
  document.querySelectorAll(".tab-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.screen === screen);
  });
  document.querySelector(".app-main")?.scrollTo({ top: 0, behavior: "smooth" });
}

function syncPhotosFromProfile() {
  const profile = state.user?.profile || {};
  state.photos = {
    avatar: typeof profile.avatar === "string" ? profile.avatar : "",
    lifePhotos: Array.isArray(profile.lifePhotos) ? profile.lifePhotos.filter(Boolean).slice(0, MAX_LIFE_PHOTOS) : []
  };
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("请选择图片文件"));
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result || "")));
    reader.addEventListener("error", () => reject(new Error("图片读取失败")));
    reader.readAsDataURL(file);
  });
}

function renderMyPhotos() {
  if (state.photos.avatar) {
    myAvatarPreview.innerHTML = `<img src="${state.photos.avatar}" alt="我的头像" />`;
  } else {
    myAvatarPreview.textContent = "上传头像";
  }

  myLifePhotos.innerHTML = state.photos.lifePhotos.length
    ? state.photos.lifePhotos
        .map((src, index) => `
          <div class="life-photo-item">
            <img src="${src}" alt="我的生活照 ${index + 1}" />
            <button class="photo-remove" data-index="${index}" type="button" aria-label="删除生活照 ${index + 1}">删</button>
          </div>
        `)
        .join("")
    : `<div class="photo-empty">暂无生活照</div>`;

  const count = state.photos.lifePhotos.length + (state.photos.avatar ? 1 : 0);
  photoStatus.textContent = count ? `${count} 张` : "未上传";
}

function renderOnboardingPhotos() {
  if (state.onboardingPhotos.avatar) {
    onboardingAvatarPreview.innerHTML = `<img src="${state.onboardingPhotos.avatar}" alt="问卷头像预览" />`;
  } else {
    onboardingAvatarPreview.textContent = "上传头像";
  }

  onboardingLifePhotos.innerHTML = state.onboardingPhotos.lifePhotos.length
    ? state.onboardingPhotos.lifePhotos
        .map((src, index) => `
          <div class="life-photo-item">
            <img src="${src}" alt="问卷生活照 ${index + 1}" />
            <button class="photo-remove onboarding-remove" data-index="${index}" type="button" aria-label="删除生活照 ${index + 1}">删</button>
          </div>
        `)
        .join("")
    : `<div class="photo-empty">请上传至少 1 张生活照</div>`;
}

function needsOnboarding(user) {
  const assessment = user?.profile?.assessment;
  const completion = Number(user?.profile?.profileCompletion?.percent || 0);
  return completion < 100 || !assessment || Number(assessment.completed || 0) < Number(assessment.total || 60);
}

function applyDashboardData(data) {
  state.user = data.user;
  state.candidates = data.candidates || [];
  state.prompts = data.prompts || [];
  state.conversations = data.conversations || [];
  state.memberships = data.memberships || state.memberships || [];
  state.selectedCandidate = state.candidates[0] || null;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "include",
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "请求失败");
  return data;
}

function scoreOf(candidate) {
  if (Number.isFinite(candidate?.fateScore)) return candidate.fateScore;
  return Math.round((candidate?.scores || []).reduce((sum, score) => sum + score, 0) / Math.max(candidate?.scores?.length || 1, 1));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2400);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setAuthMode(mode) {
  state.authMode = mode;
  document.querySelectorAll(".auth-tab").forEach((button) => {
    button.classList.toggle("active", button.dataset.authMode === mode);
  });
  authSubmit.textContent = mode === "login" ? "登录" : "注册";
  authForm.name.required = mode === "register";
}

function showApp() {
  authScreen.classList.add("hidden");
  questionnaireScreen.classList.add("hidden");
  appShell.classList.remove("hidden");
  userName.textContent = `${state.user.name} · ${state.user.profile.city}`;
  switchScreen("discover");
}

function showQuestionnaire() {
  authScreen.classList.add("hidden");
  appShell.classList.add("hidden");
  questionnaireScreen.classList.remove("hidden");
}

function showAuth() {
  appShell.classList.add("hidden");
  questionnaireScreen.classList.add("hidden");
  authScreen.classList.remove("hidden");
}

function fillProfile(profile) {
  profileForm.realName.value = profile.realName || "";
  profileForm.age.value = profile.age || "";
  profileForm.gender.value = profile.gender || "女";
  profileForm.occupation.value = profile.occupation || "";
  profileForm.signature.value = profile.signature || "";
  profileForm.city.value = profile.city || "";
  profileForm.ageRange.value = profile.ageRange || "";
  profileForm.goal.value = profile.goal || "稳定恋爱";
  profileForm.priorities.value = profile.priorities || "";
  document.querySelector("#membershipBadge").textContent = profile.membership || "免费版";
  renderProfileCompletion(profile);
}

function renderProfileCompletion(profile) {
  const completion = profile.profileCompletion || { percent: 0, missing: [] };
  profileCompletionText.textContent = `资料完整度 ${completion.percent}%`;
  profileCompletionBar.style.width = `${completion.percent}%`;
  maskedRealName.textContent = profile.maskedRealName ? `实名：${profile.maskedRealName}` : "实名待补充";
}

function getFilteredCandidates() {
  if (state.activeFilter === "all") return state.candidates;
  if (state.activeFilter === "nearby") return state.candidates.filter((candidate) => candidate.city === state.user.profile.city);
  if (state.activeFilter === "serious") return state.candidates.filter((candidate) => candidate.goal === "一年内结婚");
  if (state.activeFilter === "verified") return state.candidates.filter((candidate) => candidate.verifications?.includes("实名"));
  return state.candidates.filter((candidate) => scoreOf(candidate) >= 90);
}

function renderMatches() {
  const completion = state.user?.profile?.profileCompletion;
  if (completion && completion.percent < 100) {
    const missing = completion.missing.map((item) => item.label).join("、");
    matchList.innerHTML = `
      <div class="profile-gate">
        <strong>完善资料后解锁推荐</strong>
        <p>还需要补充：${escapeHtml(missing || "必要资料")}。头像、生活照和真实信息会用于安全审核与画像标签。</p>
        <button class="primary-button" data-action="complete-profile" type="button">去完善</button>
      </div>
    `;
    document.querySelector("#avgScore").textContent = "--";
    document.querySelector("#intentCount").textContent = "0";
    document.querySelector("#nextName").textContent = "待完善";
    return;
  }
  const visible = getFilteredCandidates();
  matchList.innerHTML = visible
    .map((candidate) => {
      const score = scoreOf(candidate);
      const badges = (candidate.verifications || []).map((badge) => `<span class="mini-badge">${escapeHtml(badge)}</span>`).join("");
      const photo = candidate.photo ? `<img src="${candidate.photo}" alt="${escapeHtml(candidate.name)}头像" loading="lazy" />` : "";
      const lifePhotos = (candidate.lifePhotos || [])
        .slice(0, 3)
        .map((src, index) => `<img src="${src}" alt="${escapeHtml(candidate.name)}生活照 ${index + 1}" loading="lazy" />`)
        .join("");
      return `
        <article class="match-card" data-id="${candidate.id}">
          <div class="avatar" style="--avatar-bg: ${candidate.color}">${photo}</div>
          <div class="match-body">
            <div class="match-title-row">
              <h4>${escapeHtml(candidate.name)} · ${candidate.age}</h4>
              <span>${escapeHtml(candidate.mbti)} / ${escapeHtml(candidate.attachment)}</span>
            </div>
            <p class="match-meta">${escapeHtml(candidate.city)} · ${escapeHtml(candidate.job)} · ${escapeHtml(candidate.goal)}</p>
            <p class="reason">${escapeHtml(candidate.reason)}</p>
            <div class="badge-row">${badges}</div>
            <div class="life-preview">${lifePhotos}</div>
            <div class="match-actions">
              <button class="text-button" data-action="like" data-id="${candidate.id}" type="button">喜欢</button>
              <button class="text-button" data-action="pass" data-id="${candidate.id}" type="button">不考虑</button>
              <button class="chat-start-button" data-id="${candidate.id}" type="button">发起连接</button>
            </div>
          </div>
          <button class="score-pill" data-id="${candidate.id}" aria-label="查看 ${candidate.name} 的报告">
            <span>${score}</span>
            <small>缘分值</small>
          </button>
        </article>
      `;
    })
    .join("");

  if (!visible.length) {
    matchList.innerHTML = `<p class="reason">当前筛选没有候选人，试试放宽偏好。</p>`;
  }

  const avg = Math.round(visible.reduce((sum, item) => sum + scoreOf(item), 0) / Math.max(visible.length, 1));
  document.querySelector("#avgScore").textContent = `${avg}`;
  document.querySelector("#intentCount").textContent = String(visible.length);
  document.querySelector("#nextName").textContent = visible[0]?.name || "待推荐";
}

function buildProfilePayload(extra = {}) {
  const profile = state.user?.profile || {};
  return {
    realName: profile.realName || "",
    age: profile.age || "",
    gender: profile.gender || "",
    occupation: profile.occupation || "",
    signature: profile.signature || "",
    avatar: state.photos.avatar || profile.avatar || "",
    lifePhotos: state.photos.lifePhotos || profile.lifePhotos || [],
    city: profile.city || "上海",
    ageRange: profile.ageRange || "28-36",
    goal: profile.goal || "稳定恋爱",
    priorities: profile.priorities || "",
    ...extra
  };
}

async function saveProfile(extra = {}) {
  const data = await api("/api/profile", {
    method: "PUT",
    body: JSON.stringify(buildProfilePayload(extra))
  });
  state.user = data.user;
  state.candidates = data.candidates || state.candidates;
  syncPhotosFromProfile();
  fillProfile(state.user.profile);
  renderMyPhotos();
  renderMatches();
  renderSelect();
  renderInsights(state.candidates[0]);
  renderAssessment(state.user.profile);
  userName.textContent = `${state.user.name} · ${state.user.profile.city}`;
  return data;
}

function renderAppData() {
  syncPhotosFromProfile();
  fillProfile(state.user.profile);
  showApp();
  renderMatches();
  renderSelect();
  renderInsights(state.selectedCandidate);
  renderAssessment(state.user.profile);
  renderVerification();
  renderMembership();
  renderMyPhotos();
  renderPrompts(state.prompts);
  renderDateGuide(null);
  renderChat(state.conversations[0] || null);
  renderConversations();
}

function renderSelect() {
  candidateSelect.innerHTML = state.candidates
    .map((candidate) => `<option value="${candidate.id}">${escapeHtml(candidate.name)} · ${scoreOf(candidate)}</option>`)
    .join("");
}

function drawRadar(candidate) {
  const context = radarChart.getContext("2d");
  const width = radarChart.width;
  const height = radarChart.height;
  const centerX = width / 2;
  const centerY = height / 2 + 4;
  const radius = Math.min(width, height) * 0.3;

  context.clearRect(0, 0, width, height);
  context.lineWidth = 1;
  context.font = "12px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";

  for (let ring = 1; ring <= 5; ring += 1) {
    context.beginPath();
    dimensions.forEach((_, index) => {
      const angle = (Math.PI * 2 * index) / dimensions.length - Math.PI / 2;
      const pointRadius = (radius * ring) / 5;
      const x = centerX + Math.cos(angle) * pointRadius;
      const y = centerY + Math.sin(angle) * pointRadius;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.strokeStyle = "#d9ded8";
    context.stroke();
  }

  dimensions.forEach((label, index) => {
    const angle = (Math.PI * 2 * index) / dimensions.length - Math.PI / 2;
    const axisX = centerX + Math.cos(angle) * radius;
    const axisY = centerY + Math.sin(angle) * radius;
    const labelX = centerX + Math.cos(angle) * (radius + 34);
    const labelY = centerY + Math.sin(angle) * (radius + 28);
    context.beginPath();
    context.moveTo(centerX, centerY);
    context.lineTo(axisX, axisY);
    context.strokeStyle = "#d9ded8";
    context.stroke();
    context.fillStyle = "#626d69";
    context.fillText(label, labelX, labelY);
  });

  context.beginPath();
  candidate.scores.forEach((score, index) => {
    const angle = (Math.PI * 2 * index) / candidate.scores.length - Math.PI / 2;
    const pointRadius = radius * (score / 100);
    const x = centerX + Math.cos(angle) * pointRadius;
    const y = centerY + Math.sin(angle) * pointRadius;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.closePath();
  context.fillStyle = "rgba(30, 112, 101, 0.2)";
  context.strokeStyle = "#1e7065";
  context.lineWidth = 3;
  context.fill();
  context.stroke();
}

function renderInsights(candidate) {
  if (!candidate) return;
  state.selectedCandidate = candidate;
  candidateSelect.value = candidate.id;
  drawRadar(candidate);
  analysisText.textContent = candidate.analysis;
  insightTags.innerHTML = candidate.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
  candidatePhotos.innerHTML = (candidate.lifePhotos || [])
    .map((src, index) => `<img src="${src}" alt="${escapeHtml(candidate.name)}生活照 ${index + 1}" loading="lazy" />`)
    .join("");
  breakdownList.innerHTML = (candidate.matchBreakdown || [])
    .map((item) => `
      <div class="breakdown-item">
        <span>${escapeHtml(item.label)} · ${item.weight}%</span>
        <strong>${item.score}</strong>
      </div>
    `)
    .join("");
}

function renderAssessment(profile) {
  const assessment = profile.assessment;
  const progress = Math.round((assessment.completed / assessment.total) * 100);
  document.querySelector("#assessmentProgress").textContent = `${progress}%`;
  document.querySelector("#assessmentStatus").textContent = `${assessment.completed}/${assessment.total} 题`;
  document.querySelector("#assessmentType").textContent = `${assessment.mbti} · ${assessment.loveView}`;
  document.querySelector("#attachmentType").textContent = `恋爱依附类型：${assessment.attachment}`;
  document.querySelector("#assessmentReport").textContent = assessment.report;
  document.querySelector("#bigFiveBars").innerHTML = Object.entries(assessment.bigFive)
    .map(([key, value]) => `
      <div class="bar-item">
        <span>${bigFiveLabels[key]}</span>
        <div><i style="width: ${value}%"></i></div>
        <strong>${value}</strong>
      </div>
    `)
    .join("");
}

function renderVerification() {
  const items = [
    ["手机号认证", "已完成", "长期有效"],
    ["真人活体认证", "已完成", "有效期 1 年"],
    ["身份证认证", "已完成", "公安数据比对"],
    ["学历认证", "待补充", "学信网或证书上传"],
    ["收入认证", "可选", "银行流水或纳税证明"]
  ];
  verificationList.innerHTML = items
    .map(([name, status, note]) => `
      <div class="verification-item">
        <strong>${name}</strong>
        <span>${status}</span>
        <small>${note}</small>
      </div>
    `)
    .join("");
}

function renderMembership() {
  membershipGrid.innerHTML = state.memberships
    .map((plan) => {
      const active = plan.name === state.user.profile.membership;
      return `
        <article class="membership-card ${active ? "active" : ""}">
          <span>${escapeHtml(plan.name)}</span>
          <strong>${escapeHtml(plan.price)}</strong>
          <small>每日推荐 ${escapeHtml(plan.daily)}</small>
          <small>私信 ${escapeHtml(plan.messages)}</small>
          <small>AI破冰 ${escapeHtml(plan.icebreaker)}</small>
          <small>深度报告 ${escapeHtml(plan.report)}</small>
        </article>
      `;
    })
    .join("");
}

function renderPrompts(prompts) {
  promptBox.innerHTML = prompts
    .map((item) => `
      <div class="prompt-item">
        <small>${escapeHtml(item.type)}</small>
        ${escapeHtml(item.text)}
      </div>
    `)
    .join("");
}

function renderDateGuide(guide) {
  if (!guide) {
    dateGuide.classList.add("hidden");
    dateGuide.innerHTML = "";
    return;
  }
  dateGuide.classList.remove("hidden");
  dateGuide.innerHTML = `
    <strong>${escapeHtml(guide.title)}</strong>
    ${guide.options.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}
    <small>${escapeHtml(guide.safety)}</small>
  `;
}

function renderChat(conversation) {
  if (!conversation) {
    state.activeConversation = null;
    chatTitle.textContent = "选择对象开始聊天";
    chatMessages.innerHTML = `<div class="empty-chat">从推荐卡片发起连接后显示对话。</div>`;
    chatInput.disabled = true;
    chatSendBtn.disabled = true;
    return;
  }
  state.activeConversation = conversation;
  chatTitle.textContent = `正在和 ${conversation.candidate.name} 对话`;
  chatInput.disabled = false;
  chatSendBtn.disabled = false;
  chatMessages.innerHTML = conversation.messages
    .map((message) => `
      <div class="chat-message ${message.role === "user" ? "mine" : "theirs"}">
        <span>${message.role === "user" ? escapeHtml(state.user.name) : escapeHtml(conversation.candidate.name)}</span>
        <p>${escapeHtml(message.text)}</p>
      </div>
    `)
    .join("");
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function renderConversations() {
  if (!state.conversations.length) {
    conversationList.innerHTML = `<div class="conversation-empty">暂无历史对话</div>`;
    return;
  }
  conversationList.innerHTML = state.conversations
    .map((conversation) => {
      const isActive = state.activeConversation?.id === conversation.id;
      const lastMessage = conversation.messages.at(-1)?.text || "还没有消息";
      return `
        <button class="conversation-chip ${isActive ? "active" : ""}" data-id="${conversation.id}" type="button">
          <span>${escapeHtml(conversation.candidate.name)}</span>
          <small>${escapeHtml(lastMessage)}</small>
        </button>
      `;
    })
    .join("");
}

async function startConversation(candidateId) {
  const data = await api("/api/conversations", {
    method: "POST",
    body: JSON.stringify({ candidateId })
  });
  const index = state.conversations.findIndex((item) => item.id === data.conversation.id);
  if (index >= 0) state.conversations[index] = data.conversation;
  else state.conversations.unshift(data.conversation);
  renderChat(data.conversation);
  renderConversations();
  switchScreen("chat");
}

async function loadDashboard() {
  const data = await api("/api/dashboard");
  applyDashboardData(data);
  if (needsOnboarding(state.user)) {
    state.onboardingPhotos = {
      avatar: state.user.profile.avatar || "",
      lifePhotos: Array.isArray(state.user.profile.lifePhotos) ? state.user.profile.lifePhotos.slice(0, MAX_LIFE_PHOTOS) : []
    };
    renderOnboardingPhotos();
    showQuestionnaire();
    return;
  }
  renderAppData();
}

document.querySelectorAll(".auth-tab").forEach((button) => {
  button.addEventListener("click", () => setAuthMode(button.dataset.authMode));
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(authForm).entries());
  try {
    const endpoint = state.authMode === "login" ? "/api/login" : "/api/register";
    await api(endpoint, { method: "POST", body: JSON.stringify(payload) });
    await loadDashboard();
    showToast(state.authMode === "login" ? "登录成功" : "注册成功，已进入系统");
  } catch (error) {
    showToast(error.message);
  }
});

questionnaireForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(questionnaireForm);
  const payload = {
    realName: String(formData.get("realName") || ""),
    age: Number(formData.get("age") || 0),
    gender: String(formData.get("gender") || ""),
    occupation: String(formData.get("occupation") || ""),
    signature: String(formData.get("signature") || ""),
    avatar: state.onboardingPhotos.avatar,
    lifePhotos: state.onboardingPhotos.lifePhotos,
    city: String(formData.get("city") || ""),
    ageRange: String(formData.get("ageRange") || ""),
    goal: String(formData.get("goal") || ""),
    energy: String(formData.get("energy") || ""),
    attachment: String(formData.get("attachment") || ""),
    lifestyle: String(formData.get("lifestyle") || ""),
    values: formData.getAll("values").map(String)
  };
  const requiredText = ["realName", "gender", "occupation", "signature", "city", "ageRange", "goal"];
  if (requiredText.some((key) => !String(payload[key] || "").trim()) || payload.age < 18 || payload.age > 80) {
    showToast("请补全实名资料、年龄、性别、职业和签名");
    return;
  }
  if (!payload.avatar || !payload.lifePhotos.length) {
    showToast("请上传头像和至少 1 张生活照");
    return;
  }
  if (!payload.values.length) {
    showToast("请选择至少一个价值观标签");
    return;
  }
  try {
    const data = await api("/api/onboarding", { method: "POST", body: JSON.stringify(payload) });
    applyDashboardData(data);
    renderAppData();
    showToast("画像已生成，开始推荐合适的人");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelectorAll(".filter").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    state.activeFilter = button.dataset.filter;
    renderMatches();
  });
});

document.querySelectorAll(".tab-item").forEach((button) => {
  button.addEventListener("click", () => switchScreen(button.dataset.screen));
});

avatarInput.addEventListener("change", async () => {
  const file = avatarInput.files?.[0];
  if (!file) return;
  try {
    const avatar = await readImageFile(file);
    state.photos.avatar = avatar;
    renderMyPhotos();
    await saveProfile({ avatar, lifePhotos: state.photos.lifePhotos });
    showToast("头像已更新");
  } catch (error) {
    showToast(error.message);
  } finally {
    avatarInput.value = "";
  }
});

lifePhotoInput.addEventListener("change", async () => {
  const files = Array.from(lifePhotoInput.files || []).slice(0, MAX_LIFE_PHOTOS);
  if (!files.length) return;
  try {
    const remaining = Math.max(0, MAX_LIFE_PHOTOS - state.photos.lifePhotos.length);
    const images = await Promise.all(files.slice(0, remaining).map(readImageFile));
    state.photos.lifePhotos = [...state.photos.lifePhotos, ...images].slice(0, MAX_LIFE_PHOTOS);
    renderMyPhotos();
    await saveProfile({ avatar: state.photos.avatar, lifePhotos: state.photos.lifePhotos });
    showToast(images.length ? "生活照已添加" : "最多上传 6 张生活照");
  } catch (error) {
    showToast(error.message);
  } finally {
    lifePhotoInput.value = "";
  }
});

myLifePhotos.addEventListener("click", (event) => {
  const button = event.target.closest(".photo-remove");
  if (!button) return;
  state.photos.lifePhotos.splice(Number(button.dataset.index), 1);
  renderMyPhotos();
  saveProfile({ avatar: state.photos.avatar, lifePhotos: state.photos.lifePhotos })
    .then(() => showToast("已删除生活照"))
    .catch((error) => showToast(error.message));
});

onboardingAvatarInput.addEventListener("change", async () => {
  const file = onboardingAvatarInput.files?.[0];
  if (!file) return;
  try {
    state.onboardingPhotos.avatar = await readImageFile(file);
    renderOnboardingPhotos();
    showToast("头像已添加");
  } catch (error) {
    showToast(error.message);
  } finally {
    onboardingAvatarInput.value = "";
  }
});

onboardingLifePhotoInput.addEventListener("change", async () => {
  const files = Array.from(onboardingLifePhotoInput.files || []);
  if (!files.length) return;
  try {
    const remaining = Math.max(0, MAX_LIFE_PHOTOS - state.onboardingPhotos.lifePhotos.length);
    const images = await Promise.all(files.slice(0, remaining).map(readImageFile));
    state.onboardingPhotos.lifePhotos = [...state.onboardingPhotos.lifePhotos, ...images].slice(0, MAX_LIFE_PHOTOS);
    renderOnboardingPhotos();
    showToast(images.length ? "生活照已添加" : "最多上传 6 张生活照");
  } catch (error) {
    showToast(error.message);
  } finally {
    onboardingLifePhotoInput.value = "";
  }
});

onboardingLifePhotos.addEventListener("click", (event) => {
  const button = event.target.closest(".onboarding-remove");
  if (!button) return;
  state.onboardingPhotos.lifePhotos.splice(Number(button.dataset.index), 1);
  renderOnboardingPhotos();
});

matchList.addEventListener("click", async (event) => {
  const completeButton = event.target.closest('[data-action="complete-profile"]');
  if (completeButton) {
    switchScreen("profile");
    return;
  }

  const actionButton = event.target.closest(".text-button");
  if (actionButton) {
    try {
      const data = await api("/api/feedback", {
        method: "POST",
        body: JSON.stringify({ candidateId: actionButton.dataset.id, action: actionButton.dataset.action })
      });
      showToast(data.message);
    } catch (error) {
      showToast(error.message);
    }
    return;
  }

  const chatButton = event.target.closest(".chat-start-button");
  if (chatButton) {
    startConversation(chatButton.dataset.id).catch((error) => showToast(error.message));
    return;
  }

  const scoreButton = event.target.closest(".score-pill");
  if (!scoreButton) return;
  const candidate = state.candidates.find((item) => item.id === scoreButton.dataset.id);
  renderInsights(candidate);
  document.querySelector("#insights").scrollIntoView({ behavior: "smooth", block: "start" });
});

candidateSelect.addEventListener("change", () => {
  renderInsights(state.candidates.find((item) => item.id === candidateSelect.value));
});

document.querySelector("#promptBtn").addEventListener("click", async () => {
  try {
    const data = await api("/api/prompts");
    state.prompts = data.prompts;
    renderPrompts(state.prompts);
    showToast("已生成新的开场建议");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#dateGuideBtn").addEventListener("click", async () => {
  if (!state.selectedCandidate) return;
  try {
    const data = await api(`/api/date-guide?candidateId=${encodeURIComponent(state.selectedCandidate.id)}`);
    renderDateGuide(data.guide);
    showToast("约会指南已生成");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#refreshBtn").addEventListener("click", async () => {
  try {
    const data = await api("/api/matches");
    state.candidates = data.candidates;
    renderMatches();
    renderSelect();
    renderInsights(state.candidates[0]);
    showToast("推荐池已刷新");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#generateReportBtn").addEventListener("click", async () => {
  if (!state.selectedCandidate) return;
  try {
    const data = await api(`/api/report?candidateId=${encodeURIComponent(state.selectedCandidate.id)}`);
    analysisText.textContent = data.report.summary;
    showToast("缘分报告已生成");
    switchScreen("discover");
    document.querySelector("#insights").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showToast(error.message);
  }
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.activeConversation) return;
  const text = chatInput.value.trim();
  if (!text) {
    showToast("请输入消息内容");
    return;
  }
  chatInput.value = "";
  chatInput.disabled = true;
  chatSendBtn.disabled = true;
  try {
    const data = await api(`/api/conversations/${encodeURIComponent(state.activeConversation.id)}/messages`, {
      method: "POST",
      body: JSON.stringify({ text })
    });
    const index = state.conversations.findIndex((item) => item.id === data.conversation.id);
    if (index >= 0) state.conversations[index] = data.conversation;
    renderChat(data.conversation);
    renderConversations();
  } catch (error) {
    showToast(error.message);
    chatInput.disabled = false;
    chatSendBtn.disabled = false;
  }
});

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formProfile = Object.fromEntries(new FormData(profileForm).entries());
  try {
    await saveProfile({
      ...formProfile,
      age: Number(formProfile.age || 0),
      avatar: state.photos.avatar,
      lifePhotos: state.photos.lifePhotos
    });
    showToast("画像已更新，AI 已按新偏好调整推荐权重");
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#riskBtn").addEventListener("click", async () => {
  const result = document.querySelector("#riskResult");
  result.classList.remove("safe", "warning");
  const text = document.querySelector("#riskInput").value.trim();
  if (!text) {
    result.textContent = "请先粘贴需要检测的聊天内容。";
    return;
  }
  try {
    const data = await api("/api/risk-check", { method: "POST", body: JSON.stringify({ text }) });
    if (data.risks.length) {
      result.classList.add("warning");
      result.innerHTML = `<strong>发现 ${data.risks.length} 个风险信号</strong><br>${data.risks.map((risk) => escapeHtml(risk.message)).join("<br>")}`;
      return;
    }
    result.classList.add("safe");
    result.textContent = data.message;
  } catch (error) {
    result.textContent = error.message;
  }
});

conversationList.addEventListener("click", (event) => {
  const button = event.target.closest(".conversation-chip");
  if (!button) return;
  const conversation = state.conversations.find((item) => item.id === button.dataset.id);
  renderChat(conversation);
  renderConversations();
});

document.querySelector("#logoutBtn").addEventListener("click", async () => {
  await api("/api/logout", { method: "POST" });
  state.user = null;
  state.conversations = [];
  state.activeConversation = null;
  showAuth();
  showToast("已退出登录");
});

loadDashboard().catch(() => showAuth());
