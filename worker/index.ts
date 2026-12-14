import { Hono } from 'hono'

const app = new Hono<{ Bindings: Env }>().basePath('/api')

// Verifica se o Worker e o D1 estão respondendo.
app.get('/health', async (c) => {
  const row = await c.env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>()
  return c.json({ ok: row?.ok === 1, environment: c.env.ENVIRONMENT })
})

app.notFound((c) => c.json({ error: 'Rota não encontrada' }, 404))

export default {
  fetch: app.fetch,
  // Etapa 9: fechamento do duelo semanal (cron "5 3 * * 1").
  async scheduled() {},
} satisfies ExportedHandler<Env>
