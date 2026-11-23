import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const CHECK = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../modules/ops/bin/check.sh')
const SRC = fs.readFileSync(CHECK, 'utf8')
const fn = (name) => SRC.match(new RegExp(`^${name}\\(\\) \\{[\\s\\S]*?^\\}$`, 'm'))[0]
const EXPECTED = SRC.match(/^EXPECTED_PORTS=\([\s\S]*?^\)$/m)[0]
const AGY = '/home/dsh/.local/bin/agy'

function run(body, env = {}) {
  const script = `export LC_ALL=C\nLINES=()\nadd() { LINES+=("$1 | $2 | $3"); }\n${body}\nprintf '%s\\n' "\${LINES[@]}"`
  const r = spawnSync('bash', ['-c', script], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim().split('\n')
}

const expectedAddrs = [...EXPECTED.matchAll(/"([^|"]+)\|/g)].map((m) => m[1])

function checkPorts(listening) {
  const stub = `list_listeners() { printf '%s\\n' ${listening.map((a) => `'${a}'`).join(' ')}; }`
  return run(`${EXPECTED}\n${stub}\n${fn('norm_addr')}\n${fn('check_ports')}\ncheck_ports`)
}

test('Ops check.sh expects the two Pod browser ports on loopback', () => {
  assert.ok(expectedAddrs.includes('127.0.0.1:3000'))
  assert.ok(expectedAddrs.includes('127.0.0.1:9224'))
  const all = expectedAddrs.map((a) => a.replace(/^\*:/, '0.0.0.0:'))
  assert.deepEqual(checkPorts(all), [`OK | 端口 | ${expectedAddrs.length} 个预期端口都在听`])
  const lines = checkPorts(all.filter((a) => a !== '127.0.0.1:9224'))
  assert.deepEqual(lines, ['WARN | 端口 | 没在听：Pod 浏览器 CDP(127.0.0.1:9224)'])
})

test('Ops check.sh treats rpcbind *:111 as known but still flags other unexpected listeners', () => {
  const all = expectedAddrs.map((a) => a.replace(/^\*:/, '0.0.0.0:'))
  assert.deepEqual(checkPorts([...all, '0.0.0.0:111', '[::]:111']), [`OK | 端口 | ${expectedAddrs.length} 个预期端口都在听`])
  const lines = checkPorts([...all, '0.0.0.0:111', '0.0.0.0:5555'])
  assert.deepEqual(lines.slice(1), ['WARN | 新监听 | 预期之外：*:5555'])
})

function quota(agyScript) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-quota-'))
  const agy = path.join(dir, 'agy')
  const args = path.join(dir, 'args')
  if (agyScript !== null) {
    fs.writeFileSync(agy, `#!/bin/bash\nprintf '%s\\n' "$@" >'${args}'\necho 'ERROR noise' >&2\n${agyScript}\n`)
    fs.chmodSync(agy, 0o755)
  }
  const body = `${fn('quota_pct')}\n${fn('check_ai_quota').replace(AGY, agy)}\ncheck_ai_quota`
  return { lines: run(body), args: fs.existsSync(args) ? fs.readFileSync(args, 'utf8').trim().split('\n') : null }
}

const USAGE = [
  ['Gemini Models', 'Weekly', '87%', 'in 3d'],
  ['Gemini Models', 'Five Hour', '100%', 'in 2h'],
  ['Claude and GPT models', 'Weekly', '40%', 'in 3d'],
  ['Claude and GPT models', 'Five Hour', '95%', 'in 1h'],
  ['Gemini 4 Argon', 'Weekly', '0%', 'in 5d'],
]
const table = (rows) => `printf '%b\\n' '${rows.map((r) => r.join('\\t')).join('\\n')}'`

test('Ops check.sh reports the three quota pools on their own lines, Argon separately', () => {
  const { lines, args } = quota(table(USAGE))
  assert.deepEqual(lines, [
    'INFO | Gemini 额度 | Argon 剩 0%',
    'INFO | Gemini 额度 | 通用池 周 87% · 5h 100%',
    'INFO | Claude 额度 | 周 40% · 5h 95%',
  ])
  assert.deepEqual(args, ['-p', '/usage', '--log-file', '/tmp/agy-usage.log'])
})

test('Ops check.sh warns only for the quota pool it cannot read', () => {
  const { lines } = quota(table(USAGE.filter((r) => r[0] !== 'Gemini 4 Argon' && r[1] !== 'Five Hour' || r[0] === 'Gemini Models')))
  assert.deepEqual(lines, [
    'WARN | Gemini 额度 | 取不到 Gemini 4 Argon 那一行',
    'INFO | Gemini 额度 | 通用池 周 87% · 5h 100%',
    'WARN | Claude 额度 | Claude/GPT 池缺行（Weekly / Five Hour）',
  ])
})

test('Ops check.sh gives one WARN when agy is missing or prints nothing', () => {
  assert.deepEqual(quota('true').lines, ['WARN | Gemini 额度 | 取不到 /usage 输出'])
  assert.match(quota(null).lines[0], /^WARN \| Gemini 额度 \| 找不到 \/.*\/agy$/)
})

const DOMAIN_LINE = SRC.match(/^DOMAIN=.*$/m)[0]

function domainChecks(domainFile, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-domain-'))
  if (domainFile !== null) fs.writeFileSync(path.join(dir, 'domain'), domainFile)
  return run(`HERE='${dir}'\n${DOMAIN_LINE}\necho "DOMAIN=$DOMAIN" >'${dir}/out'\n${fn('check_cert')}\n${fn('check_entry')}\n[ -n "$DOMAIN" ] || { check_cert; check_entry; }`, env)
    .concat(fs.readFileSync(path.join(dir, 'out'), 'utf8').trim())
}

test('Ops check.sh keeps the public domain out of the repo: env, then the untracked domain file', () => {
  assert.doesNotMatch(DOMAIN_LINE, /\.(org|com|net)\b/)
  assert.deepEqual(domainChecks('dsh.example.com\n').filter(Boolean), ['DOMAIN=dsh.example.com'])
  assert.deepEqual(domainChecks('dsh.example.com', { OPS_DOMAIN: 'other.example.org' }).filter(Boolean), ['DOMAIN=other.example.org'])
})

test('Ops check.sh warns and skips the certificate and entry checks when no domain is configured', () => {
  const lines = domainChecks(null)
  assert.match(lines[0], /^WARN \| 证书 \| 没配公网域名（.*\/domain），没查$/)
  assert.match(lines[1], /^WARN \| 公网入口 \| 没配公网域名（.*\/domain），没查$/)
  assert.equal(lines[2], 'DOMAIN=')
})
