# Class Diagram 类图

## 1. 类图说明

本类图根据当前代码中的数据结构和主要服务函数抽象而来。系统后端使用 JSON 文件模拟数据库，因此类图中的实体对应 `data/db.json` 中的用户、会话、反馈等数据，以及前端 `profile.ts` 中的画像类型。

## 2. Mermaid 类图

```mermaid
classDiagram
  class GeneralUser {
    +string userLevel
    +viewMatches()
    +viewReport()
    +startConversation()
  }

  class VIPUser {
    +string vipLevel
    +number reportQuota
    +boolean priorityRecommend
    +viewVipBenefits()
  }

  class User {
    +string id
    +string name
    +string email
    +string salt
    +string passwordHash
    +Profile profile
    +AccountSettings settings
    +string createdAt
    +login()
    +logout()
    +updateProfile()
  }

  class Profile {
    +string realName
    +string maskedRealName
    +number age
    +string gender
    +string occupation
    +string signature
    +string avatar
    +string[] lifePhotos
    +string city
    +string ageRange
    +string goal
    +string priorities
    +string[] tags
    +Assessment assessment
    +string membership
    +boolean privacyMode
    +computeCompletion()
  }

  class Assessment {
    +number completed
    +number total
    +string mbti
    +string attachment
    +string loveView
    +BigFive bigFive
    +string report
    +generateReport()
  }

  class BigFive {
    +number openness
    +number conscientiousness
    +number extraversion
    +number agreeableness
    +number neuroticism
  }

  class LifePhoto {
    +string url
    +string uploadedAt
    +delete()
  }

  class AccountSettings {
    +boolean privacyMode
    +boolean profileVisible
    +string messagePermission
    +boolean readReceipts
    +boolean securityAlerts
    +boolean emailNotifications
    +boolean pushNotifications
    +boolean twoFactor
    +update()
  }

  class Candidate {
    +string id
    +string name
    +number age
    +string city
    +string job
    +string goal
    +string[] tags
    +number[] baseScores
    +string mbti
    +string attachment
    +number responseRate
    +string[] verifications
    +string photo
    +string[] lifePhotos
    +buildPublicCard()
  }

  class MatchReport {
    +number fateScore
    +string reason
    +MatchBreakdown[] matchBreakdown
    +string analysis
    +generateRadar()
  }

  class MatchBreakdown {
    +string label
    +number weight
    +number score
  }

  class Conversation {
    +string id
    +string userId
    +string candidateId
    +string createdAt
    +string updatedAt
    +Message[] messages
    +addMessage()
  }

  class Message {
    +string id
    +string role
    +string text
    +string createdAt
  }

  class Membership {
    +string name
    +string daily
    +string messages
    +string icebreaker
    +string report
    +string price
  }

  class SupportTicket {
    +string id
    +string userId
    +string category
    +string contact
    +string message
    +string status
    +string createdAt
    +submit()
  }

  class AuthService {
    +hashPassword(password, salt)
    +createSession(userId)
    +requireUser()
    +clearSession()
  }

  class MatchService {
    +buildMatches(profile)
    +parseAgeRange(range)
    +buildPrompts(profile)
    +buildDateGuide(candidate, profile)
  }

  class RiskCheckService {
    +detectRisk(text)
  }

  class FeedbackService {
    +saveRecommendationFeedback()
    +createSupportTicket()
  }

  User <|-- GeneralUser
  GeneralUser <|-- VIPUser
  User "1" --> "1" Profile
  User "1" --> "1" AccountSettings
  Profile "1" --> "1" Assessment
  Profile "1" o-- "0..6" LifePhoto : aggregates
  Assessment "1" --> "1" BigFive
  Candidate "1" --> "1" MatchReport
  MatchReport "1" --> "*" MatchBreakdown
  User "1" --> "*" Conversation
  Candidate "1" --> "*" Conversation
  Conversation "1" *-- "*" Message : contains
  User "1" --> "*" SupportTicket
  User "1" --> "0..1" Membership
  MatchService ..> Profile
  MatchService ..> Candidate
  RiskCheckService ..> Message
  FeedbackService ..> SupportTicket
  AuthService ..> User
```

## 3. 关键类说明

1. `User`：系统账号实体，保存登录凭据、资料和设置。
2. `Profile`：用户画像实体，包含实名资料、展示资料、择偶偏好和标签。
3. `Assessment`：人格与价值观测评结果。
4. `Candidate`：推荐候选人实体，当前由后端候选人数组模拟。
5. `Conversation`：会话实体，保存用户与候选人的消息。
6. `SupportTicket`：客服反馈工单，当前已写入 `data/db.json`。
7. `MatchService`：匹配服务，负责推荐候选人、缘分值和约会建议。
8. `RiskCheckService`：风险检测服务，负责识别高风险话术。

## 4. 类职责分类说明

### 4.1 实体类

实体类用于描述系统长期保存或核心业务使用的数据对象，包括 `User`、`GeneralUser`、`VIPUser`、`Profile`、`Assessment`、`BigFive`、`LifePhoto`、`Candidate`、`MatchReport`、`MatchBreakdown`、`Conversation`、`Message`、`Membership`、`SupportTicket`。这些类主要承载业务属性和少量与自身状态相关的方法。

### 4.2 控制类

控制类用于协调业务流程和算法处理，包括 `AuthService`、`MatchService`、`RiskCheckService`、`FeedbackService`。其中 `AuthService` 负责登录会话与密码校验，`MatchService` 负责推荐和缘分报告，`RiskCheckService` 负责风险话术识别，`FeedbackService` 负责推荐反馈和客服工单。

### 4.3 边界类

边界类对应前端页面或后端接口边界，当前类图未单独建模为类，但可映射到系统中的登录页、画像问卷页、推荐页、缘分报告页、聊天页、安全页、个人中心页，以及 `/api/login`、`/api/onboarding`、`/api/conversations`、`/api/settings`、`/api/support-tickets` 等接口。这些边界负责接收用户输入、展示系统输出并调用控制类完成业务处理。
