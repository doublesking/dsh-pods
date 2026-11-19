import { test } from "node:test";
import assert from "node:assert/strict";
import { accountMenuItems, accountSubtitle, parseGateStatus } from "../src/account-menu.js";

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
	assert.deepEqual(ids(items), ["theme", "settings", "sep", "password"]);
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
	assert.deepEqual(ids(items), ["theme", "settings", "sep", "password", "logout"]);
	assert.equal(items.find((item) => item.id === "password").disabled, false);
	assert.equal(items[0].label, "切换到浅色");
});

test("accountSubtitle", () => {
	assert.equal(accountSubtitle(null), "");
	assert.equal(accountSubtitle({ installed: false, authenticated: false, name: null }), "通过启动链接访问");
	assert.equal(accountSubtitle({ installed: true, authenticated: true, name: "doubles" }), "已登录 · doubles");
	assert.equal(accountSubtitle({ installed: true, authenticated: true, name: null }), "已登录");
});
