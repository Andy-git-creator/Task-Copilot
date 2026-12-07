# 架构

- `frontend/src`：React 页面与交互；`frontend/dist`：构建后的静态文件。
- `app.py`：pywebview 桌面窗口和应用生命周期。
- `backend/server.py`：监听回环地址的本地 HTTP API，使用会话令牌校验请求。
- `backend/store.py`：SQLite 连接、迁移与任务存储，数据库结构版本为 8。
- `backend/features.py`：课程、项目、子任务、专注与提醒记录。
- `backend/life.py`：生活记录和日记密码保护。
- `backend/ai.py`：AI 配置、密钥保护、草稿生成及确认保存。
- `agent.py`：托盘和系统通知，在主窗口隐藏后继续运行。
- `backend/ipc.py`：进程锁与经过认证的 Windows 命名管道。

任务和项目截止时间以 UTC 保存，界面按本地时间显示。课程使用本地日期和时间。SQLite 开启 WAL 与外键；业务数据默认位于包内 `.local-data`。

AI 接口由 Python 调用。课程作业保留独立界面，通过任务记录的课程关联字段持久化。助手生成草稿后由用户核对，确认保存时统一写入；重复确认不会重复创建。
