import { useEffect, useState } from 'react'
import { api, type Health } from './lib/api'

function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    api.health().then(setHealth).catch((e: unknown) => setErro(String(e)))
  }, [])

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-4xl font-bold tracking-tight">nonda-fit</h1>
      <p className="text-neutral-500">Treino, dieta e competição do casal.</p>
      <p className="rounded-full bg-neutral-100 px-4 py-2 text-sm dark:bg-neutral-800">
        {erro ? `API indisponível: ${erro}` : health ? (health.ok ? 'API e banco OK ✅' : 'Banco sem resposta ⚠️') : 'Verificando a API…'}
      </p>
    </main>
  )
}

export default App
