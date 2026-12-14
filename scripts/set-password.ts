// Define ou reseta a senha de um usuário existente.
//   npm run set-password -- <email> [--local|--remote]
// A senha é lida no terminal sem eco, vira hash PBKDF2 e é gravada com `wrangler d1 execute`.
// Nem a senha nem o hash são impressos ou salvos em arquivo.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import readline from 'node:readline'
import { hashPassword } from '../worker/password.ts'

const DB_NAME = 'shape-db'
const MIN_PASSWORD = 8

function fail(msg: string): never {
  console.error(`✘ ${msg}`)
  process.exit(1)
}

function parseArgs(argv: string[]) {
  const flags = argv.filter((a) => a.startsWith('--'))
  const rest = argv.filter((a) => !a.startsWith('--'))
  const unknown = flags.filter((f) => f !== '--local' && f !== '--remote')
  if (unknown.length) fail(`Opção desconhecida: ${unknown.join(' ')}`)
  if (flags.includes('--local') && flags.includes('--remote')) fail('Use --local OU --remote.')
  if (rest.length !== 1) fail('Uso: npm run set-password -- <email> [--local|--remote]')
  const email = rest[0].trim().toLowerCase()
  if (!/^[^\s@'"\\]+@[^\s@'"\\]+\.[^\s@'"\\]+$/.test(email)) fail(`E-mail inválido: ${email}`)
  return { email, remote: flags.includes('--remote') }
}

/** Lê linhas do stdin; em terminal interativo, sem mostrar o que é digitado. */
function createPrompter() {
  const interactive = process.stdin.isTTY === true
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: interactive })
  let muted = false
  if (interactive) {
    const internal = rl as unknown as { _writeToOutput: (s: string) => void }
    internal._writeToOutput = (s: string) => {
      if (!muted || s === '\r\n' || s === '\n') process.stdout.write(s)
    }
  }
  const lines: string[] = []
  const waiters: ((l: string | null) => void)[] = []
  let closed = false
  rl.on('line', (l) => (waiters.length ? waiters.shift()!(l) : lines.push(l)))
  rl.on('close', () => {
    closed = true
    while (waiters.length) waiters.shift()!(null)
  })
  return {
    async ask(question: string): Promise<string> {
      process.stdout.write(question)
      muted = true
      const line = lines.length ? lines.shift()! : closed ? null : await new Promise<string | null>((r) => waiters.push(r))
      muted = false
      if (!interactive) process.stdout.write('\n')
      if (line == null) fail('Entrada encerrada antes de ler a senha.')
      return line
    },
    close: () => rl.close(),
  }
}

function runWrangler(args: string[]): Promise<{ code: number; stdout: string }> {
  const require = createRequire(import.meta.url)
  const wranglerBin = path.join(path.dirname(require.resolve('wrangler/package.json')), 'bin', 'wrangler.js')
  return new Promise((resolve, reject) => {
    // Sem shell: os argumentos vão direto para o processo (sem risco de injeção, funciona no Windows).
    const child = spawn(process.execPath, [wranglerBin, ...args], { stdio: ['ignore', 'pipe', 'inherit'] })
    let stdout = ''
    child.stdout.on('data', (d) => (stdout += d))
    child.on('error', reject)
    child.on('close', (code) => resolve({ code: code ?? 1, stdout }))
  })
}

async function main() {
  const { email, remote } = parseArgs(process.argv.slice(2))
  console.log(`Definindo a senha de ${email} no banco ${remote ? 'REMOTO (produção)' : 'local'}.`)

  const prompter = createPrompter()
  const senha = await prompter.ask('Nova senha: ')
  const confirmacao = await prompter.ask('Repita a senha: ')
  prompter.close()

  if (senha.length < MIN_PASSWORD) fail(`A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`)
  if (senha !== confirmacao) fail('As senhas não conferem.')

  const hash = await hashPassword(senha)
  const sql = `UPDATE usuarios SET senha_hash = '${hash}' WHERE email = '${email}' RETURNING id`
  const { code, stdout } = await runWrangler([
    'd1', 'execute', DB_NAME, remote ? '--remote' : '--local', '--json', '--command', sql,
  ])
  if (code !== 0) {
    let detail: string
    try {
      detail = (JSON.parse(stdout) as { error?: { text?: string } }).error?.text ?? ''
    } catch {
      detail = stdout.trim()
    }
    const hint = /no such table/.test(detail) ? ' Rode antes: npm run db:migrate:local' : ''
    fail(`O wrangler falhou ao gravar a senha${detail ? `: ${detail}` : ''}.${hint}`)
  }

  let changes = 0
  try {
    // RETURNING id: uma linha por usuário atualizado (o D1 local não informa meta.changes).
    const parsed = JSON.parse(stdout) as { results?: unknown[] }[]
    changes = parsed.reduce((n, r) => n + (r.results?.length ?? 0), 0)
  } catch {
    fail('Não consegui ler a resposta do wrangler.')
  }
  if (changes === 0) fail(`Nenhum usuário com o e-mail ${email}. Confira o e-mail no seed (migrations/0003).`)

  console.log(`✔ Senha de ${email} definida. As sessões abertas continuam valendo.`)
}

main().catch((err: unknown) => fail(err instanceof Error ? err.message : String(err)))
