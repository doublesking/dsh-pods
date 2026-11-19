// 左下角头像菜单：判断 dsh-auth-gate 登录插件在不在，并据此列出菜单项。纯函数，不碰 DOM，便于单测。

export const GATE_STATUS_PATH = "/auth/status";
export const GATE_LOGOUT_URL = "/auth/logout?next=/";
export const GATE_ACCOUNT_SECTION = ["账号安全", "Account security"];

/**
 * 把 `/auth/status` 的响应归一成 { installed, authenticated, name }。
 * 没装插件时 dsh 会回首页 HTML 或 401 纯文本，只有 JSON 且带布尔 `authenticated` 才算装了。
 */
export function parseGateStatus(contentType, text) {
	const none = { installed: false, authenticated: false, name: null };
	if (typeof contentType !== "string" || !/\bapplication\/json\b/i.test(contentType)) return none;
	let body;
	try {
		body = JSON.parse(text);
	} catch {
		return none;
	}
	if (typeof body !== "object" || body === null || typeof body.authenticated !== "boolean") return none;
	return { installed: true, authenticated: body.authenticated, name: typeof body.name === "string" && body.name !== "" ? body.name : null };
}

/** 浅色下的两套皮肤：glow（默认）和 classic（Glow 之前的 dsh 原生白天配色）。深色只有 Glow 深色。 */
export function normalizeSkin(value) {
	return value === "classic" ? "classic" : "glow";
}

/** 当前生效的主题：glow-light / classic / glow-dark。 */
export function activeTheme(dark, skin) {
	if (dark) return "glow-dark";
	return normalizeSkin(skin) === "classic" ? "classic" : "glow-light";
}

/** 选了某个主题之后的配色和皮肤；选深色时保留浅色皮肤，下次切回浅色还是原来那套。 */
export function themeChoice(id, skin) {
	if (id === "theme-glow-dark") return { dark: true, skin: normalizeSkin(skin) };
	return { dark: false, skin: id === "theme-classic" ? "classic" : "glow" };
}

const THEME_LABELS = { "glow-light": "Glow 浅色", classic: "经典白", "glow-dark": "Glow 深色" };

/** 「主题」子菜单：返回 + 三选一（checked 标出当前那个）。 */
export function themeMenuItems({ dark, skin }) {
	const current = activeTheme(dark, skin);
	return [
		{ id: "back", label: "返回", keepOpen: true },
		"sep",
		{ id: "theme-glow-light", label: THEME_LABELS["glow-light"], checked: current === "glow-light" },
		{ id: "theme-classic", label: THEME_LABELS.classic, hint: "Glow 之前的白天主题", checked: current === "classic" },
		{ id: "theme-glow-dark", label: THEME_LABELS["glow-dark"], checked: current === "glow-dark" }
	];
}

/**
 * 主菜单项：{ id, label, hint?, disabled?, submenu?, keepOpen? } 或 "sep"。gate 为 null 表示还在探测。
 * 「主题」点开是子菜单；改密码在插件没装时置灰并说明原因；退出登录只在插件装了且已登录时出现。
 */
export function accountMenuItems({ dark, skin, gate }) {
	const checking = gate === null;
	const ready = gate !== null && gate.installed && gate.authenticated;
	const passwordHint = checking ? "正在检查登录插件…" : ready ? "dsh-auth-gate · 账号安全" : "需要先启用登录插件";
	const items = [
		{ id: "theme", label: "主题", hint: THEME_LABELS[activeTheme(dark, skin)], submenu: true, keepOpen: true },
		{ id: "settings", label: "设置", hint: "模型、插件、语言等" },
		"sep",
		{ id: "password", label: "修改密码", hint: passwordHint, disabled: !ready }
	];
	if (ready) items.push({ id: "logout", label: "退出登录" });
	return items;
}

/** 头像菜单抬头的第二行：登录了显示账号名，否则说明当前是怎么进来的。 */
export function accountSubtitle(gate) {
	if (gate === null) return "";
	if (gate.installed && gate.authenticated) return gate.name ? `已登录 · ${gate.name}` : "已登录";
	return "通过启动链接访问";
}
