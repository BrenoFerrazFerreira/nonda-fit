import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth/context'

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" {...stroke}>
      {children}
    </svg>
  )
}

const TABS = [
  {
    to: '/',
    label: 'Hoje',
    icon: (
      <Icon>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </Icon>
    ),
  },
  {
    to: '/treino',
    label: 'Treino',
    icon: (
      <Icon>
        <path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12" />
      </Icon>
    ),
  },
  {
    to: '/dieta',
    label: 'Dieta',
    icon: (
      <Icon>
        <path d="M4 11h16a8 8 0 0 1-16 0Z" />
        <path d="M12 3c1.5 1.5 1.5 3.5 0 5M8 5c1 1 1 2 0 3M16 5c1 1 1 2 0 3" />
      </Icon>
    ),
  },
  {
    to: '/progresso',
    label: 'Progresso',
    icon: (
      <Icon>
        <path d="M3 3v18h18" />
        <path d="m7 14 4-4 3 3 5-6" />
      </Icon>
    ),
  },
  {
    to: '/casal',
    label: 'Casal',
    icon: (
      <Icon>
        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
      </Icon>
    ),
  },
]

export default function Layout() {
  const { state, logout } = useAuth()
  const nome = state.status === 'authed' ? state.user.nome : ''

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-200 bg-white/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/90">
        <span className="py-3 text-lg font-bold tracking-tight">nonda-fit</span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-neutral-500">{nome}</span>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 active:bg-neutral-100 dark:text-neutral-300 dark:active:bg-neutral-800"
          >
            Sair
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {TABS.map((t) => (
            <li key={t.to}>
              <NavLink
                to={t.to}
                end={t.to === '/'}
                className={({ isActive }) =>
                  `flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                    isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-neutral-500'
                  }`
                }
              >
                {t.icon}
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
