# Changelog

## 1.2.0

从调试仓库（dsh-pods-debug）合回来的修复和改进；默认模块、外援面板开关和默认用户名保持不变。

- 修复第一次打开模块报 `workspace/invalid-path … ENOENT`：插件启动时建好工作目录和各模块目录，宿主半侧新增 `POST /api/dsh-pod-ui/ensure-dir`（只建配置里的目录），开模块会话前先调它。
- 新增模块新手引导：第一次进入 Inbox、Todo、Ops、Surf、Radar 时，吉祥物站在输入框上方的卡片外说明这一步要做什么；「带我设置」把引导话术接在已有草稿后面填进输入框，不替你发送；「已完成」以后不再出现，「以后再说」下次打开页面还会出现。
- 回复里的标题也放进气泡，和正文一个样式。
- 去掉原生会话列表底部的白色渐隐条，左下用户栏和侧栏上半部分同一主题。
- 桌面端输入框下移（底部留白 24px → 8px），左下用户栏跟着变矮。
- 登录补丁：品牌标识去掉方形底板、放大到略宽于标题里的 “DSH”；纯 http 访问时首次设置能建管理员，退出登录后回到登录页。

## 1.1.0

- 插件化：工作目录、模块列表、外援面板开关改为读本插件行的 `config`（`workDir` / `modules` / `externalBoards`），默认值为 `$HOME/work` 与原内置七个模块，不写配置时行为不变。
- 宿主半侧新增只读路由 `GET /api/dsh-pod-ui/config`，浏览器半侧启动时读取；读不到时回退默认值。
- 模块归属与 Muse 气泡判断跟随配置的 `workDir`，不再写死路径。
- `package.json` 补齐 dsh 插件清单字段（`manifestVersion`、`kind`、`icon`、`capabilities`、`engines`、`repository`），新增 `icon.svg`、README、CHANGELOG。

## 1.0.1

- 此前版本，见仓库提交历史。
