import { defineConfig } from 'vitest/config'

// Testes das regras de negócio puras (shared/rules). Sem o plugin do Cloudflare.
export default defineConfig({
  test: {
    include: ['shared/**/*.test.ts', 'worker/**/*.test.ts', 'src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
