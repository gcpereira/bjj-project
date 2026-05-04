import { Link, Outlet, HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import appCss from '../styles.css?url'
import { NavContext } from '../lib/nav-context'
import { getCurrentSession } from '../server/proposals'

function NotFound() {
  return (
    <div className="min-h-screen bg-[color:var(--color-bg)] flex items-center justify-center px-4">
      <div className="text-center space-y-4">
        <p className="text-6xl font-bold text-[color:var(--color-text-subtle)]">404</p>
        <h1 className="text-xl font-semibold tracking-tight">Página não encontrada</h1>
        <p className="text-sm text-[color:var(--color-text-muted)]">
          O endereço que você acessou não existe.
        </p>
        <Link
          to="/"
          className="inline-block text-sm text-[color:var(--color-accent)] hover:underline"
        >
          ← Voltar ao início
        </Link>
      </div>
    </div>
  )
}

export const Route = createRootRoute({
  loader: async () => {
    const session = await getCurrentSession()
    return { session }
  },
  notFoundComponent: NotFound,
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content:
          'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      { name: 'theme-color', content: '#09090b' },
      { name: 'color-scheme', content: 'dark' },
      { title: 'BJJ Tracker' },
    ],
    links: [
      {
        rel: 'preconnect',
        href: 'https://fonts.googleapis.com',
      },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap',
      },
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  component: RootLayout,
  shellComponent: RootDocument,
})

function RootLayout() {
  const { session } = Route.useLoaderData()
  return (
    <NavContext.Provider value={{ role: session?.user?.role ?? null }}>
      <Outlet />
    </NavContext.Provider>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="dark">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-[color:var(--color-bg)] text-[color:var(--color-text)] antialiased">
        {children}
        <TanStackDevtools
          config={{ position: 'bottom-right' }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
