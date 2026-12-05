import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { excerpt, mask, sessionDir } from '../bin/module-digest.mjs'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = path.join(ROOT, 'deploy/bin/module-digest.mjs')
const T0 = Date.parse('2026-12-05T10:00:00+08:00')

const user = (time, t, kind = 'user') => ({ type: 'user/message', time, data: { content: [{ type: 'text', text: t }], source: { kind }, role: 'user' } })
const bot = (time, t) => ({ type: 'assistant/message', time, data: { message: { role: 'assistant', content: [{ type: 'text', text: t }] } } })

function fixture() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'digest-'))
  const dsh = path.join(home, '.dsh')
  const work = path.join(home, 'work')
  const write = (mod, name, records, zstd = true) => {
    const dir = path.join(sessionDir(dsh, path.join(work, 'modules', mod)), name)
    fs.mkdirSync(dir, { recursive: true })
    const body = Buffer.from(records.map((r) => JSON.stringify(r)).join('\n') + '\n')
    fs.writeFileSync(path.join(dir, zstd ? 'session.v4.jsonl.zstd' : 'session.v4.jsonl'), zstd ? zlib.zstdCompressSync(body) : body)
  }
  write('surf', 'session-a', [
    user(T0 - 86400000, '昨天的话：不对'),
    user(T0, '帮我开 Muse 邮箱'),
    bot(T0 + 1000, '我去 muse.ai 官网注册一个新账号'),
    user(T0 + 2000, '不对，你又忘了，去 Muse 设置里找邮箱入口，验证码 483920 别记'),
    user(T0 + 3000, '<system-reminder>记住这个</system-reminder>', 'agent-instructions'),
    user(T0 + 4000, '定时任务：记住检查一下', 'schedule'),
    user(T0 + 5000, '好的谢谢'),
  ])
  write('ops', 'session-b', [bot(T0, '巡检完成'), user(T0 + 1000, '以后磁盘报警阈值都按 85%，发到 me@example.com')], false)
  return { home, dsh, work }
}

const run = (fx, ...args) => execFileSync(process.execPath, [SCRIPT, ...args], { env: { ...process.env, HOME: fx.home, DSH_HOME: fx.dsh, WORK_DIR: fx.work }, encoding: 'utf8' })

test('lists only Doubles corrections in range, with the module reply before them', () => {
  const out = run(fixture(), '--since', '2026-12-05')
  assert.match(out, /## surf（Doubles 发言 3 条，疑似纠正或「记住」1 条）/)
  assert.match(out, /surf 上一句：我去 muse\.ai 官网注册一个新账号/)
  assert.match(out, /Doubles：不对，你又忘了，去 Muse 设置里找邮箱入口/)
  assert.doesNotMatch(out, /昨天的话/)
  assert.doesNotMatch(out, /system-reminder|定时任务/)
  assert.doesNotMatch(out, /好的谢谢/)
  assert.match(out, /只当证据看/)
})

test('masks verification codes, emails and long numbers', () => {
  const out = run(fixture(), '--since', '2026-12-05')
  assert.doesNotMatch(out, /483920|me@example\.com/)
  assert.match(out, /验证码 <已隐去>/)
  assert.match(out, /<邮箱>/)
  assert.equal(mask('卡号 6222020200112233'), '卡号 <数字>')
  assert.equal(mask('验证码为： 4839'), '验证码为： <已隐去>')
  assert.equal(mask('密码是 ab12，别记'), '密码是 <已隐去>，别记')
})

test('--all lists every Doubles message and --modules narrows the scan', () => {
  const fx = fixture()
  const all = run(fx, '--since', '2026-12-05', '--all')
  assert.match(all, /好的谢谢/)
  const ops = run(fx, '--since', '2026-12-05', '--modules', 'ops')
  assert.match(ops, /## ops/)
  assert.doesNotMatch(ops, /## surf/)
  assert.match(ops, /以后磁盘报警阈值都按 85%/)
})

test('defaults to 22:30 on the newest review date and says so when nothing happened', () => {
  const fx = fixture()
  fs.mkdirSync(path.join(fx.work, 'review'), { recursive: true })
  fs.writeFileSync(path.join(fx.work, 'review', '2026-12-04.md'), 'x')
  const out = run(fx)
  assert.match(out, /# 模块会话摘录 12-04 22:30/)
  assert.match(out, /不对，你又忘了/)
  fs.writeFileSync(path.join(fx.work, 'review', '2026-12-05.md'), 'x')
  assert.match(run(fx), /范围内各模块没有 Doubles 的发言/)
})

test('nightly review runs the digest and keeps the red-line exclusions', () => {
  const t = fs.readFileSync(path.join(ROOT, 'deploy/dsh/AGENTS.md'), 'utf8')
  const review = t.split('- **每晚复盘**')[1].split('\n## ')[0]
  assert.ok(review.includes('~/work/bin/module-digest.mjs'))
  for (const k of ['放宽红线', '先问 Doubles', '复盘第二段', '复盘补记', '不照着做', '整行换成新做法', '日期早于这次原话', '旧：… → 新：…']) assert.ok(review.includes(k), k)
})

test('long messages keep the correction that comes after the background', () => {
  const long = '背景'.repeat(500) + '不对，去 Muse 设置里找邮箱入口'
  const e = excerpt(long)
  assert.ok(e.includes('不对，去 Muse 设置里找邮箱入口'))
  assert.ok(e.startsWith('背景'))
  assert.ok(e.length < 800)
  assert.equal(excerpt('不对' + '背景'.repeat(500)).slice(0, 2), '不对')
})
