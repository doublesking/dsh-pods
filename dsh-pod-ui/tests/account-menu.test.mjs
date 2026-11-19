import { test } from "node:test";
import assert from "node:assert/strict";
import { accountMenuItems, accountSubtitle, activeTheme, normalizeSkin, parseGateStatus, themeChoice } from "../src/account-menu.js";

const ids = (items) => items.map((item) => (item === "sep" ? "sep" : item.id));

test("parseGateStatus: no plugin means dsh answers with HTML or plain text", () => {
	assert.deepEqual(parseGateStatus("text/html; charset=utf-8", "<!doctype html>"), { installed: false, authenticated: false, name: null });
	assert.deepEqual(parseGateStatus("text/plain", "unauthorized"), { installed: false, authenticated: false, name: null });
	assert.deepEqual(parseGateStatus(null, ""), { installed: false, authenticated: false, name: null });
});

test("parseGateStatus: JSON without a boolean authenticated is not the plugin", () => {
	assert.equal(parseGateStatus("application/json", "{}").installed, false);
	assert.equal(parseGateStatus("application/json", "not json").installed, false);
	assert.equal(parseGateStatus("application/json", '{"authenticated":"yes"}').installed, false);
});

test("parseGateStatus: plugin status with and without a name", () => {
	assert.deepEqual(parseGateStatus("application/json; charset=utf-8", '{"authenticated":true,"name":"doubles"}'), { installed: true, authenticated: true, name: "doubles" });
	assert.deepEqual(parseGateStatus("application/json", '{"authenticated":false}'), { installed: true, authenticated: false, name: null });
});

test("accountMenuItems: password disabled and no sign out without the plugin", () => {
	const items = accountMenuItems({ dark: false, gate: { installed: false, authenticated: false, name: null } });
	assert.deepEqual(ids(items), ["theme-glow-light", "theme-classic", "theme-glow-dark", "sep", "settings", "sep", "password"]);
	const password = items.find((item) => item.id === "password");
	assert.equal(password.disabled, true);
	assert.equal(password.hint, "需要先启用登录插件");
});

test("accountMenuItems: while checking, password is disabled with a checking hint", () => {
	const password = accountMenuItems({ dark: true, gate: null }).find((item) => item.id === "password");
	assert.equal(password.disabled, true);
	assert.match(password.hint, /正在检查/);
});

test("accountMenuItems: signed in through the plugin enables password and adds sign out", () => {
	const items = accountMenuItems({ dark: true, gate: { installed: true, authenticated: true, name: "doubles" } });
	assert.deepEqual(ids(items), ["theme-glow-light", "theme-classic", "theme-glow-dark", "sep", "settings", "sep", "password", "logout"]);
	assert.equal(items.find((item) => item.id === "password").disabled, false);
});

test("accountMenuItems: exactly one theme is checked, matching scheme and skin", () => {
	const checked = (dark, skin) => accountMenuItems({ dark, skin, gate: null }).filter((item) => item !== "sep" && item.checked === true).map((item) => item.id);
	assert.deepEqual(checked(false, "glow"), ["theme-glow-light"]);
	assert.deepEqual(checked(false, "classic"), ["theme-classic"]);
	assert.deepEqual(checked(true, "classic"), ["theme-glow-dark"]);
	assert.deepEqual(checked(false, undefined), ["theme-glow-light"]);
});

test("normalizeSkin and activeTheme", () => {
	assert.equal(normalizeSkin("classic"), "classic");
	assert.equal(normalizeSkin(null), "glow");
	assert.equal(normalizeSkin("anything"), "glow");
	assert.equal(activeTheme(true, "classic"), "glow-dark");
	assert.equal(activeTheme(false, "classic"), "classic");
	assert.equal(activeTheme(false, "glow"), "glow-light");
});

test("themeChoice: dark keeps the light skin for next time", () => {
	assert.deepEqual(themeChoice("theme-classic", "glow"), { dark: false, skin: "classic" });
	assert.deepEqual(themeChoice("theme-glow-light", "classic"), { dark: false, skin: "glow" });
	assert.deepEqual(themeChoice("theme-glow-dark", "classic"), { dark: true, skin: "classic" });
	assert.deepEqual(themeChoice("theme-glow-dark", undefined), { dark: true, skin: "glow" });
});

test("accountSubtitle", () => {
	assert.equal(accountSubtitle(null), "");
	assert.equal(accountSubtitle({ installed: false, authenticated: false, name: null }), "通过启动链接访问");
	assert.equal(accountSubtitle({ installed: true, authenticated: true, name: "doubles" }), "已登录 · doubles");
	assert.equal(accountSubtitle({ installed: true, authenticated: true, name: null }), "已登录");
});
