# DSH Pods

DSH Pods 是基于 [DeepSeek Harness (dsh)](https://github.com/deepseek-ai) 构建的个人智能体工作台与插件生态，提供单入口 Pod 主会话、多模块沙箱隔离、Glow 全局磨砂玻璃主题、吉祥物状态联动与外援任务调度能力。

## 当前版本

- **dsh-pod-ui**: `1.0.1`（Glow 全局主题、液态注水切换、品牌标识、吉祥物互动、Worker/外援气泡、悬浮附件胶囊与高不透明度 `+` 指令弹窗）
- **pod-muse-nudge**: `0.2.0`（Muse 任务完成回传提醒，仅回传由 Pod 主会话发起的任务）

## 仓库目录结构

- `dsh-pod-ui/` — DSH Pods Web 客户端 UI 插件源码、构建脚本、单元测试与内嵌资源
- `pod-muse-nudge/` — Muse 云端外援完成归来提醒插件与单元测试
- `pod-gemini/` — Gemini / Claude 外援中转服务与网络/沙箱隔离脚本
- `pod-ops/` — Ops 模块白名单特权执行器（`runner.py`）与 `systemd` 单元配置
- `fence/` — 安全边界规则（`95-dsh-fence.rules`）
- `modules/` — 通用子模块（`inbox`、`todo`、`ops`、`surf`、`nas`、`radar`）的 `AGENTS.md`、模板与工具脚本
- `deploy/` — 从零复现所需的脱敏配置模板（全局 `AGENTS.md`/`charter.md`、Cordis 补丁、systemd、Pod 浏览器、nftables 围栏、长期记忆空白骨架）
- `docs/` — 项目总体架构、从零复现部署指南、演进脉络（含进度与后续规划）、安全方案与评估文档

## 核心文档导航

- [DSH Pods 总体架构与从零复现部署指南（精简通用版）](docs/DSH-Pods-总体架构与从零复现部署指南.md) — 跨 Linux 发行版部署步骤、三层用户权限隔离、多层记忆体系、品牌/吉祥物/Glow 调色参数、插件市场上架清单与 10 项验收标准
- [DSH Pods 工作文档](docs/DSH-Pods-工作文档.md) — 工作台架构与日常运作规范
- [项目演进脉络文档](docs/项目演进脉络文档.md) — 项目迭代历程与关键决策记录
- [Bot 功能与安全规则落地方案](docs/Bot功能与安全规则落地方案.md) — 安全边界与审批策略
- [Pod 浏览器隔离方案 (Plan A)](docs/browser-plan-A.md) — 容器化浏览器与 CDP/bwrap 沙箱设计

## 本地构建与测试

```bash
# 构建并验证 dsh-pod-ui
cd dsh-pod-ui
node tools/build.mjs
node --check lib/client.js && node --check lib/index.js
node --test tests/theme-pour.test.mjs

# 运行 pod-muse-nudge 单元测试
cd ../pod-muse-nudge
node --test test/nudge.test.mjs

# 运行 pod-gemini 中转单元测试
cd ../pod-gemini
node --check relay.mjs && node --test test/*.test.mjs
```
