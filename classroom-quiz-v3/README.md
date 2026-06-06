# 课堂随测系统 v3 — WorkBuddyHb

> 哈工大（威海）课堂随堂测试系统  
> 教师出题 → 学生手机答题 → 自动判分 → 成绩存档与导出

## 技术架构

| 层级 | 技术选型 |
|------|----------|
| 前端框架 | uni-app Vue2 |
| 目标平台 | H5（手机浏览器 + PC 浏览器） |
| 路由模式 | hash（`#/pages/...`） |
| 后端服务 | UniCloud 支付宝云（Alipay Cloud） |
| 数据库 | UniCloud 云数据库（MongoDB 兼容） |
| 文件存储 | UniCloud 云存储（xlsx 上传/下载） |
| Excel 处理 | SheetJS（xlsx npm 包） |

## 命名约定

所有云函数和数据库集合统一使用 `WorkBuddyHb` 前缀，便于在同一云空间部署多个项目。

## 功能清单

### 教师端

| 功能 | 说明 |
|------|------|
| **登录认证** | 密码登录，默认 `hbx718828`，提示"黄Sir的9位密码"；12小时无操作需重新登录 |
| **课程定制** | 创建/删除课程；xlsx 导入花名册（学号+姓名，支持500人，自动去重）；一键清除；单独移除学生；多课程管理（5-10门） |
| **考题定制** | 每场测试 1-3 道题；题型：单选/多选/判断/填空；每题指定标准答案和分值；可为测验自定义名称；设置答题截止时间 |
| **考试监控** | 发布后跳转监控页；倒计时显示；学生考场完整链接（含域名）；实时提交统计（已提交/全对/部分对/全错，2秒刷新）；手动终止收集；截止自动终止 |
| **历史查询** | 按课程筛选已完成考试；展开查看题目答案和学生提交详情表 |
| **成绩导出** | 单次考试导出 xlsx；某课程全部历次成绩导出（单 Sheet，含全量花名册，未交标注"未提交"） |

### 学生端

| 功能 | 说明 |
|------|------|
| **手机答题** | 浏览器打开教师分享的链接；输入姓名（学号选填）；显示题目并作答；提交后即时显示得分 |
| **花名册准入** | 学生姓名必须在课程花名册中方可答题 |
| **防作弊** | 同一考试：同 IP 不可重复提交；同姓名+学号组合不可重复提交；同姓名不同学号分别允许 |
| **状态感知** | 无活跃考试时显示"当前没有最新作业"；考试截止后显示对应提示 |

### 数据管理

| 功能 | 说明 |
|------|------|
| **自动判分** | 选择题/判断题精确匹配；多选题全对才得分；填空题去空格比对 |
| **成绩存档** | 每次测试按"课程名称_日期"命名存为一个测试记录 |
| **成绩导出** | 单次导出含姓名/学号/正确率/得分/提交时间；全课程导出含每位学生的历次考试得分与正确率 |

## 页面导航

教师端采用 **5 页独立路由 + 底部固定导航栏**：

```
┌─────────── 蓝底导航栏 ───────────┐
│          课堂随测系统              │
├─────────── 内容区域 ─────────────┤
│         当前功能页面              │
├─────────── 底部导航 ─────────────┤
│ 📚       📝      🔴      🔍      📥   🚪│
│课程定制 考题定制 考试监控 历史查询 成绩导出 退出│
└──────────────────────────────────┘
```

## 项目目录

```
classroom-quiz-v3/
├── pages/
│   ├── teacher/
│   │   ├── login.vue          # 教师登录
│   │   ├── courses.vue        # 课程定制（课程CRUD + 花名册管理）
│   │   ├── quiz-create.vue    # 考题定制（出题 + 发布）
│   │   ├── quiz-monitor.vue   # 考试监控（倒计时 + 实时提交 + 终止）
│   │   ├── history.vue        # 历史查询（已完成考试详情）
│   │   └── export.vue         # 成绩导出（单次/全部 xlsx）
│   └── student/
│       └── answer.vue         # 学生答题页
├── uniCloud-alipay/cloudfunctions/
│   ├── WorkBuddyHb-teacher-auth/     # 教师认证
│   ├── WorkBuddyHb-course-manage/    # 课程 CRUD + 级联删除
│   ├── WorkBuddyHb-roster-manage/    # 花名册导入/清除/单独移除
│   ├── WorkBuddyHb-quiz-manage/      # 测试发布/管理/活跃查询
│   ├── WorkBuddyHb-submit-answer/    # 答题提交/判分/防作弊/花名册校验
│   └── WorkBuddyHb-export-results/   # 成绩 xlsx 导出
├── static/logo.svg
├── App.vue / main.js / manifest.json / pages.json / uni.scss / index.html
└── package.json
```

## 数据库集合

| 集合名 | 用途 | 关键字段 |
|--------|------|----------|
| `WorkBuddyHb_config` | 系统配置 | `key`, `value`（教师密码） |
| `WorkBuddyHb_sessions` | 登录会话 | `token`, `createdAt` |
| `WorkBuddyHb_courses` | 课程信息 | `name`, `studentCount` |
| `WorkBuddyHb_rosters` | 学生花名册 | `courseId`, `students[{name,studentId}]` |
| `WorkBuddyHb_quizzes` | 随堂测试 | `courseId`, `questions[]`, `status`, `startTime`, `endTime` |
| `WorkBuddyHb_submissions` | 学生提交 | `quizId`, `studentName`, `studentId`, `answers[]`, `score`, `ip` |

## 关键特性详解

**测验命名**：教师发布时可自定义测验名称（如"第一章单元测验"），系统自动追加日期生成存档名（`第一章单元测验_2026-06-07`）。不填写则默认使用课程名。

**花名册去重**：导入 xlsx 时，"姓名+学号"完全相同的行自动合并为一条。姓名或学号任一不同则视为不同学生正常添加。

**花名册准入**：学生答题时验证姓名是否在课程花名册中，不在册则拒绝答题。

**双重防作弊**：同 IP 或同"姓名+学号"组合不可重复提交；同名学生不同学号各自允许答题。

## 部署步骤

### 1. 环境准备
- 已购买 UniCloud 支付宝云服务空间
- 安装 HBuilderX（推荐最新版），已登录并绑定云空间

### 2. 关联云空间
HBuilderX 打开 `classroom-quiz-v3` → 右键 `uniCloud-alipay` → 关联云服务空间

### 3. 创建数据库集合
在 uniCloud 控制台 → 云数据库，新建 6 个集合：
```
WorkBuddyHb_config
WorkBuddyHb_sessions
WorkBuddyHb_courses
WorkBuddyHb_rosters
WorkBuddyHb_quizzes
WorkBuddyHb_submissions
```
权限统一设为"所有用户可读"。

### 4. 上传云函数
展开 `uniCloud-alipay/cloudfunctions/`，逐个右键"上传部署"：

| 云函数 | 依赖 |
|--------|------|
| `WorkBuddyHb-teacher-auth` | 无 |
| `WorkBuddyHb-course-manage` | 无 |
| `WorkBuddyHb-roster-manage` | xlsx |
| `WorkBuddyHb-quiz-manage` | 无 |
| `WorkBuddyHb-submit-answer` | 无 |
| `WorkBuddyHb-export-results` | xlsx |

### 5. 编译发布
菜单：**发行 → 网站-H5手机版** → 编译完成后将 `unpackage/dist/build/h5/` 全部文件上传到 uniCloud 前端网页托管

### 6. 访问
- **教师端**：访问托管域名 → 输入密码 `hbx718828`
- **学生端**：教师在考试监控页复制完整链接发给学生

## 常见问题

**Q: 编译后白屏？**
A: 确认 `manifest.json` 中 `vueVersion` 为 `"2"`，路由模式为 `"hash"`。删掉旧的 `unpackage` 目录后重新编译。

**Q: 云函数调用失败？**
A: 检查云空间是否已关联，云函数是否已上传部署。确认云函数名称含 `WorkBuddyHb-` 前缀。

**Q: xlsx 导入失败？**
A: 文件格式：第一列学号，第二列姓名。确认是 `.xlsx` 格式。500 人量级已验证可行。

**Q: 如何修改教师密码？**
A: uniCloud 控制台 → 云数据库 → `WorkBuddyHb_config` 集合 → 修改 `teacher_password` 记录的 `value` 字段。

**Q: 学生能重复答题吗？**
A: 同一考试下，同 IP 或同"姓名+学号"组合均不可重复提交。学生必须在课程花名册中才能答题。同名学生不同学号分别允许各答一次。

**Q: 300 人同时答题会不会崩？**
A: 云函数自动弹性伸缩，无状态设计。教师端每 2 秒轮询一次提交列表，300 条数据查询在毫秒级完成。
