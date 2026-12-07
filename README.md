# Task Copilot

### Clear your plans. Capture your days.

**Task Copilot** 是一款 Windows 桌面应用，将课程、任务、项目和生活记录放在同一个空间。查看今天的安排，留意下一场考试，把需要做的事情逐一完成，也给日记、运动和一杯咖啡留一点位置。

**Task Copilot** brings your classes, tasks, projects, and everyday records together in a Windows desktop app. See what is coming up, keep an eye on your next exam, and make room for both getting things done and remembering your day.

**当前版本 / Current version: v1.3**

[下载 v1.3 / Download v1.3](https://github.com/Andy-git-creator/Task-Copilot/raw/refs/heads/main/Task-Copilot%20V1.3.zip) · [查看源码 / Source](./Task-Copilot%20V1.3/) · [AI 配置 / AI Setup](./Task-Copilot%20V1.3/docs/ai-setup.md)

> 目前提供源码运行包，需要安装 Python；不是双击即可运行的独立 EXE 安装包。
>
> This is a source distribution with a prebuilt interface. Python is required; a standalone EXE installer is not included.

## 功能 / Features

### 今日概览 / Home

- 查看任务与近期截止事项、课程作业和专注统计。
- 显示下一节课；有未结束的考试时，同时显示下一场考试及实时倒计时，考试结束后自动切换。
- 点击首页时钟，全屏显示时间、日期与星期，支持 Esc 退出。

See tasks, deadlines, coursework, focus statistics, and your next class. Upcoming exams appear with a live countdown. Click the home clock for a full-screen time display.

### 我的课程 / Courses

- 周课表与今日课表按实际上课时间排列，不同时间上下错开，相同时间横向对齐。
- 支持同一课程多个上课时段、教学周、单双周和临时调课。
- 点击课程卡片查看课程信息、关联作业和考试安排。
- 为每门课添加多场考试，设置开始时间、结束时间与地点。
- 在课程页面添加、编辑、勾选完成或删除课程作业。

Weekly and daily timetables use a shared time axis. Courses support multiple sessions, teaching weeks, alternate weeks, and temporary changes. Manage coursework and exam times from the course details.

### 任务与项目 / Tasks & Projects

- 管理普通任务、考试复习和项目任务，设置优先级、截止时间和子任务。
- 在“我的任务”中切换任务列表与未来 7 天／30 天的 DDL 时间轴。
- 通过项目组织相关任务，查看任务与子任务完成进度。
- 数据分析展示完成率、近期趋势、项目进度和专注时长。

Manage priorities, deadlines, subtasks, and projects. Switch between the task list and a 7-day or 30-day deadline timeline, and review progress in Analytics. Coursework is managed separately in Courses.

### 专注与提醒 / Focus & Reminders

- 自由专注计时，支持开始、暂停、继续和结束。
- 睡眠或休眠期间持续计算时长，手动暂停期间不计入。
- 提供课程提前提醒、可多选时间的任务截止提醒和可调整间隔的久坐活动提醒。
- 系统通知由独立后台进程处理；主窗口关闭后隐藏至托盘，提醒继续运行。

Track focus sessions with pause and resume controls. Sleep and hibernation time remain included unless the timer is manually paused. A separate background process handles class, task, and movement reminders through Windows notifications.

### 生活空间 / Life Space

- **日记手札**：记录日常与想法，直接打开，无密码功能。
- **运动记录**：记录运动项目、时长和随手记。
- **咖啡时光**：记录咖啡、评分与品尝感受。

Write diary entries, log workouts, and keep coffee ratings and notes. Diary entries open directly without a password gate.

### AI 助手 / AI Assistant

- 在同一个输入框粘贴通知或描述需求，生成任务和课程作业草稿。
- 保存前可修改标题、类型、优先级、截止时间和关联课程，也可取消勾选不需要的事项。
- 可主动选择发送课程名称，帮助匹配作业；默认不发送。
- 仅在点击生成时调用配置的 API，不附带聊天历史；使用精简输入、短时缓存和可配置输出上限控制用量。
- 默认关闭，在“设置与帮助 → AI 助手”中展开 API 配置后设置。

Paste a notice or describe what you need in one input box. Review and edit the generated drafts before saving. The assistant uses a configurable Chat Completions-compatible API and is disabled by default. It does not automatically scan messages or send life records.

### 外观 / Appearance

支持浅色、深色和跟随系统主题，可自定义昵称与头像。

Light, dark, and system themes, with a customizable nickname and avatar.

## 安装与启动 / Getting Started

### 环境要求 / Requirements

- Windows
- Python 3.12
- Microsoft Edge WebView2 Runtime
- 首次安装依赖需要网络连接 / Internet access for dependency installation

### 安装步骤 / Installation

1. [下载 v1.3 压缩包](https://github.com/Andy-git-creator/Task-Copilot/raw/refs/heads/main/Task-Copilot%20V1.3.zip)，解压到可写目录。
2. **进入解压后的 `Task-Copilot V1.3` 文件夹。** `setup.cmd` 位于该文件夹内，不在仓库根目录。
3. 双击 `setup.cmd`，等待 Python 环境与依赖安装完成。
4. 双击 `启动 Task Copilot.vbs` 打开应用。

Download and extract v1.3, enter the `Task-Copilot V1.3` folder, run `setup.cmd`, then launch `启动 Task Copilot.vbs`.

如果通过 Git 克隆仓库，也需先进入 `Task-Copilot V1.3` 子目录。前端已经构建好，日常运行不需要 Node.js。`run.cmd` 可作为备用启动入口。

If you clone the repository, enter the version folder first. Node.js is only needed when modifying and rebuilding the interface. `run.cmd` is an alternative launcher.

关闭主窗口会隐藏至系统托盘。要完全结束应用，请在托盘菜单中选择“退出”。

Closing the main window hides the app in the system tray. Choose Exit from the tray menu to stop it completely.

## AI 配置 / AI Setup

1. 打开“设置与帮助 → AI 助手”，展开“API 配置”。
2. 填写服务商提供的 API 地址、准确的模型 ID 和 API Key。
3. 点击“测试连接”，成功后开启 AI 助手开关。
4. 从主窗口右上角进入 AI 助手。

Open Settings → AI Assistant → API Configuration. Enter your provider's endpoint, model ID, and API key, test the connection, then enable the assistant.

详见 [AI 配置与使用说明](./Task-Copilot%20V1.3/docs/ai-setup.md)。服务商的额度与费用由用户自行管理。

## 本地数据与隐私 / Local Data & Privacy

- 首次启动自动在版本文件夹的 `.local-data/taskcopilot.db` 创建空数据库。
- 发布包不包含已有课表、考试、任务、项目、日记、运动、咖啡或专注记录，也不包含个人资料、API 配置与密钥。
- 数据保存在本机 SQLite 数据库中，数据库本身未加密。
- AI 请求只包含当前输入、当前日期时间，以及主动勾选的课程名称；日记、运动和咖啡记录不进入 AI 请求。
- API 密钥使用当前 Windows 账户加密保存，换电脑或账户后需重新配置。
- 备份前从托盘完全退出应用，再备份 `.local-data` 文件夹。请勿将个人数据目录、密钥或日志上传到公开仓库。

A fresh installation creates an empty local database. Personal records and saved API settings are not included in the distribution. The SQLite database is not encrypted. Optional AI calls send only the input shown in the assistant, the current date and time, and course names you explicitly opt to include.

Exit through the tray before backing up `.local-data`. Keep this directory and any logs out of public repositories.

## v1.3 更新 / What's New

- 按时间轴排列课程 / Time-based timetable layout
- 课程考试安排与首页倒计时 / Course exams and home countdowns
- 全屏时钟 / Full-screen clock
- 统一 AI 输入入口 / Unified AI input
- 移除日记密码功能 / Removed diary password gate
- 清理停用功能、冗余代码与注释 / Removed retired features and redundant code

## 开发 / Development

React + Vite · Python · pywebview · SQLite · pystray · winotify

需要 Node.js 20.19+。在 `Task-Copilot V1.3` 目录中运行：

Requires Node.js 20.19+. From the `Task-Copilot V1.3` folder:

```powershell
cd frontend
npm ci
npm run build
cd ..
.\.venv\Scripts\python.exe app.py
```

```text
Task-Copilot V1.3/
├── frontend/
│   ├── src/
│   ├── dist/
│   └── tests/
├── backend/
├── docs/
├── tests/
├── app.py
├── agent.py
├── setup.cmd
├── start.pyw
└── requirements.txt
```

Task Copilot 持续开发中，目前主要面向 Windows 本地使用。

Task Copilot is under active development, with a focus on local Windows desktop use.
