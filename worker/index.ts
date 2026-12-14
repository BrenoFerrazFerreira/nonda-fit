import { Hono } from 'hono'
import { csrf, requireSession, type AppEnv } from './auth'
import { cleanupAuth } from './db/auth'
import { me, privateAuth, publicAuth } from './routes/auth'
import { hoje } from './routes/hoje'
import { treino } from './routes/treino'

const PUBLIC_PATHS = new Set(['/api/auth/login'])

const app = new Hono<AppEnv>().basePath('/api')

// CSRF em todas as rotas que alteram dados (inclusive o login).
app.use('*', csrf)

// Todas as rotas exigem sessão, exceto as públicas.
app.use('*', async (c, next) => (PUBLIC_PATHS.has(c.req.path) ? next() : requireSession(c, next)))

app.route('/auth', publicAuth)
app.route('/auth', privateAuth)
app.route('/me', me)
app.route('/hoje', hoje)
app.route('/treino', treino)

app.notFound((c) => c.json({ error: 'Rota não encontrada' }, 404))

app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'Erro interno' }, 500)
})

export default {
  fetch: app.fetch,
  // Cron "5 3 * * 1": limpeza de sessões/tentativas. Etapa 9: fechamento do duelo semanal.
  async scheduled(_controller, env) {
    await cleanupAuth(env.DB, new Date())
  },
} satisfies ExportedHandler<Env>
