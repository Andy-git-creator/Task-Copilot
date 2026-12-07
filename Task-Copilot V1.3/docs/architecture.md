# 架构

- `frontend/src`：React 页面与交互；`frontend/dist`：预先构建的静态文件。
- `app.py`：pywebview 桌面窗口、全屏时钟与应用生命周期。
- `backend/server.py`：通过会话令牌校验请求的本机回环 HTTP API。
- `backend/store.py`：SQLite 连接、版本迁移和任务存储；当前结构版本 9。
- `backend/features.py`：课程、项目、子任务、专注与提醒记录。
- `backend/exams.py`：课程考试安排；`backend/life.py`：日记、运动和咖啡记录。
- `backend/ai.py`：API 配置、Windows 密钥保护、草稿生成与确认保存。
- `agent.py`：独立托盘与系统通知；`backend/movement.py`：久坐提醒计时。
- `backend/ipc.py`：进程锁和经过认证的 Windows 命名管道。

默认数据目录为包内 `.local-data`，首次启动自动创建空数据库。任务、项目和考试时间以 UTC 保存，界面按本地时间显示；课程规则使用本地日期与时间。

AI 仅处理当前输入和主动勾选的课程名称，生成草稿后由用户核对确认。重复确认不会重复创建。日记无需密码，内容仅保存在本机，不参与 AI 请求。
