import { test } from "node:test";
import assert from "node:assert/strict";
import {
	accountMenuItems,
	fileMenuItems,
	initialsOf,
	normalizeDisplayName,
	normalizeSkin,
	ownerIdentity,
	parseGateStatus,
	pickLedgerDays,
	pickRecentMemories,
	readerNav,
	skinOfChoice,
	themeMenuItems
} from "../src/account-menu.js";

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
	assert.deepEqual(ids(items), ["theme", "ledger", "memory", "settings", "sep", "password"]);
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
	assert.deepEqual(ids(items), ["theme", "ledger", "memory", "settings", "sep", "password", "logout"]);
	assert.equal(items.find((item) => item.id === "password").disabled, false);
});

test("accountMenuItems: theme names the current skin; ledger and memory open read-only submenus", () => {
	const items = accountMenuItems({ skin: "classic", gate: null });
	const theme = items.find((item) => item.id === "theme");
	assert.equal(theme.hint, "经典");
	assert.equal(accountMenuItems({ skin: "glow", gate: null })[0].hint, "Glow");
	for (const id of ["theme", "ledger", "memory"]) {
		const item = items.find((entry) => entry.id === id);
		assert.equal(item.submenu, true);
		assert.equal(item.keepOpen, true);
	}
	assert.ok(items.every((item) => item === "sep" || item.head === undefined), "no header block in the menu");
});

test("themeMenuItems: only Glow and 经典, exactly one checked", () => {
	for (const skin of ["glow", "classic", undefined, "glow-dark"]) {
		const items = themeMenuItems({ skin });
		assert.deepEqual(ids(items), ["back", "sep", "theme-glow", "theme-classic"]);
		assert.equal(items.filter((item) => item.checked === true).length, 1);
	}
	assert.equal(themeMenuItems({ skin: "classic" })[3].checked, true);
});

test("normalizeSkin and skinOfChoice", () => {
	assert.equal(normalizeSkin("classic"), "classic");
	assert.equal(normalizeSkin(null), "glow");
	assert.equal(normalizeSkin("anything"), "glow");
	assert.equal(skinOfChoice("theme-classic"), "classic");
	assert.equal(skinOfChoice("theme-glow"), "glow");
});

const NOW = new Date(2026, 10, 19, 22, 0);
const file = (name, extra = {}) => ({ type: "file", name, ...extra });

test("pickLedgerDays: last 7 dated files, newest first, labelled today/yesterday/weekday", () => {
	const entries = [
		file("2026-11-19.md"), file("2026-11-18.md"), file("2026-11-10.md"), file("2026-11-11.md"), file("2026-11-12.md"),
		file("2026-11-13.md"), file("2026-11-14.md"), file("2026-11-15.md"), file("notes.md"), { type: "dir", name: "2026-11-16.md" }, file("2025-12-31.md")
	];
	const days = pickLedgerDays(entries, NOW);
	assert.equal(days.length, 7);
	assert.deepEqual(days.slice(0, 3).map((d) => [d.path, d.label, d.hint]), [
		[".agent-log/2026-11-19.md", "11月19日", "今天"],
		[".agent-log/2026-11-18.md", "11月18日", "昨天"],
		[".agent-log/2026-11-15.md", "11月15日", "周日"]
	]);
	assert.equal(pickLedgerDays([file("2025-12-31.md")], NOW)[0].hint, "2025年周三");
	assert.deepEqual(pickLedgerDays(undefined, NOW), []);
});

test("pickRecentMemories: index first, then newest by mtime, markdown only", () => {
	const entries = [
		file("nas.md", { mtimeMs: NOW.getTime() - 3 * 86400000 }),
		file("INDEX.md"),
		file("surf.md", { mtime: new Date(NOW.getTime() - 3600000).toISOString() }),
		file("photo.png"),
		file("radar.md", { mtimeMs: NOW.getTime() - 86400000 })
	];
	const docs = pickRecentMemories(entries, NOW);
	assert.deepEqual(docs.map((d) => d.label), ["记忆索引", "surf", "radar", "nas"]);
	assert.deepEqual(docs.map((d) => d.hint), ["INDEX.md", "今天更新", "昨天更新", "3 天前更新"]);
	assert.equal(docs[1].path, "memory/surf.md");
	assert.deepEqual(pickRecentMemories([file("b.md"), file("a.md")], NOW).map((d) => d.label), ["a", "b"]);
	assert.equal(pickRecentMemories(Array.from({ length: 12 }, (_, i) => file(`m${i}.md`)), NOW).length, 8);
});

test("fileMenuItems: list entries open read-only; placeholders are disabled", () => {
	const ok = fileMenuItems("ledger", { status: "ok", files: [{ path: ".agent-log/2026-11-19.md", label: "11月19日", hint: "今天" }] });
	assert.deepEqual(ids(ok), ["back", "sep", "open:.agent-log/2026-11-19.md"]);
	const cases = [
		[{ status: "loading", files: [] }, "正在读取…"],
		[null, "正在读取…"],
		[{ status: "ok", files: [] }, "还没有账本"],
		[{ status: "error", files: [] }, "读取失败，稍后再试"],
		[{ status: "no-router", files: [] }, "主会话还没加载"]
	];
	for (const [state, label] of cases) {
		const last = fileMenuItems("ledger", state).at(-1);
		assert.equal(last.label, label);
		assert.equal(last.disabled, true);
	}
	assert.equal(fileMenuItems("memory", { status: "ok", files: [] }).at(-1).label, "还没有记忆");
});

test("normalizeDisplayName and initialsOf", () => {
	assert.equal(normalizeDisplayName("  Doubles \n King "), "Doubles King");
	assert.equal(normalizeDisplayName(42), "");
	assert.equal([...normalizeDisplayName("字".repeat(40))].length, 24);
	assert.equal(initialsOf("Doubles King"), "DK");
	assert.equal(initialsOf("doubles"), "DO");
	assert.equal(initialsOf("王小明"), "王");
	assert.equal(initialsOf("   "), "");
});

test("ownerIdentity: settings name beats the login name, which beats the default", () => {
	const signedIn = { installed: true, authenticated: true, name: "alice" };
	assert.deepEqual(ownerIdentity("Doubles King", signedIn), { name: "Doubles King", initials: "DK" });
	assert.deepEqual(ownerIdentity("", signedIn), { name: "alice", initials: "AL" });
	assert.deepEqual(ownerIdentity("", { installed: true, authenticated: false, name: "alice" }), { name: "Doubles", initials: "DS" });
	assert.deepEqual(ownerIdentity("", null), { name: "Doubles", initials: "DS" });
});

test("readerNav: ledger steps by day, memory by list order, ends are null", () => {
	const days = [{ path: "d19", label: "19" }, { path: "d18", label: "18" }, { path: "d17", label: "17" }];
	const mid = readerNav("ledger", days, "d18");
	assert.deepEqual([mid.prev.path, mid.next.path, mid.position, mid.total, mid.prevLabel, mid.nextLabel], ["d17", "d19", 2, 3, "前一天", "后一天"]);
	const newest = readerNav("ledger", days, "d19");
	assert.equal(newest.next, null);
	assert.equal(newest.position, 3);
	assert.equal(readerNav("ledger", days, "d17").prev, null);
	const mem = readerNav("memory", days, "d19");
	assert.deepEqual([mem.prev, mem.next.path, mem.position, mem.prevLabel], [null, "d18", 1, "上一篇"]);
	assert.deepEqual(readerNav("memory", days, "missing"), { position: 0, total: 3, prev: null, next: null, prevLabel: "", nextLabel: "" });
	assert.equal(readerNav("memory", undefined, "x").total, 0);
});
