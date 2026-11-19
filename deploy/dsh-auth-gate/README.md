# dsh-auth-gate 登录页：Glow 外观 + 中文文案补丁

线上入口要加一层登录，选用社区插件 [dsh-auth-gate](https://github.com/TecFancy/dsh-auth-gate)，锁定版本 **0.23.1**。插件自带的登录页是英文的中性卡片，也没有自定义样式的配置项，所以这里用 pnpm 的 `patchedDependencies` 打补丁，让登录页换成 DSH Pods 的 Glow 外观和中文界面。

## 补丁范围

补丁只改**外观和文案**，不碰认证逻辑：

| 文件 | 改动 |
|---|---|
| `lib/host/shared/login-page/login-page-assets.js` | 在 `CARD_STYLE` 末尾追加 Glow 皮肤（深浅色跟随系统）；提交中按钮文字 |
| `lib/host/shared/login-page/login-page.js` | `lang="zh-CN"`；登录页、两步验证页、令牌页的标题、提示、标签、占位符、按钮 |
| `lib/host/shared/login-page/passkey-login.js` | 通行密钥按钮和失败提示文案；按钮改成胶囊形 |
| `lib/host/shared/login-page/passkey-only-login-page.js` | 仅通行密钥模式的文案 |
| `lib/host/features/password/ui/login-failure-pages.js` | 用户名或密码错误、验证码错误、限速锁定的提示文案 |
| `lib/host/features/password/model/login-notice.js` | 改密后回到登录页的提示文案 |
| `lib/host/features/bootstrap/model/setup-page.js` | 首次设置向导的文案 |

这些文案常量在插件里只用于渲染，没有被拿来做判断。设置页里的「账号安全」改密面板和「退出登录」按钮本来就跟随 dsh 的界面语言，不在补丁范围内。

## 应用到一个 profile

1. 安装并锁定版本：`dsh plugin --profile <profile> add dsh-auth-gate@0.23.1`（`package.json` 里会写成 `"dsh-auth-gate": "0.23.1"`）。
2. 把 `patches/dsh-auth-gate@0.23.1.patch` 复制到 profile 目录的 `patches/` 下。
3. 把 `pnpm-workspace.snippet.yaml` 的内容追加到 profile 目录的 `pnpm-workspace.yaml`。
4. 把 `cordis.patch.snippet.yml` 的内容追加到 profile 的 `cordis.patch.yml`。
5. 运行 `dsh plugin --profile <profile> install`，让补丁生效，然后重启这个 dsh 实例。

注意：`dsh plugin` 调用的是 dsh 用户 `~/.npm-global/bin` 下的 pnpm（v11），它不认 `npm_config_store_dir` 环境变量，会写 dsh 用户共用的 store（`~/.local/share/pnpm/store`）。如果不想写共用 store，就在 `pnpm-workspace.yaml` 里加 `storeDir:`；如果是在已经装过的 profile 上改 storeDir，pnpm 会重建这个 profile 的 `node_modules`。

## 升级插件

补丁只对 0.23.1 有效。升级前先在新版本上重新生成补丁并核对页面结构，确认后再同时改 `package.json` 的版本号和 `patchedDependencies` 的键。版本对不上时 pnpm 会报错，不会静默跳过。

## 上线前要一起处理

- 装上插件后，dsh 打印的一次性 `/?token=` 链接单独用已经进不去了，第一次要走插件的首次设置向导建管理员账号。
- `pod-health` 第 3 层探针用 dsh 的 token cookie 调 `/api`，装上插件后会一直拿到 401，探针要跟着改。
