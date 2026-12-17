import { createRootRoute, Link, Outlet } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';

export const Route = createRootRoute({
  component: () => (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-800 bg-slate-900/70">
        <nav className="mx-auto flex h-16 w-[92%] max-w-290 items-center justify-between sm:h-18">
          <Link to="/" className="flex items-center gap-2 font-bold tracking-tight sm:gap-3 sm:text-xl">
            <img className="size-8 sm:size-9" src="/lighthouse.svg" alt="" />
            NTV Webcam Archive
          </Link>
          <a className="archive-link" href="/docs">
            API docs <span aria-hidden="true">↗</span>
          </a>
        </nav>
      </header>
      <main className="mx-auto w-[92%] max-w-290 pt-4 pb-18 sm:pt-8">
        <Outlet />
      </main>
      <footer className="mt-auto border-t border-slate-800 px-4 py-6 text-center text-sm text-slate-400">
        Webcam imagery from{' '}
        <a className="archive-link" href="https://ntvplus.ca/webcams">
          NTV
        </a>{' '}
        (© 2024–{new Date().getFullYear()} Newfoundland Broadcasting Company Ltd.). This project is not affiliated with
        or endorsed by NTV.
      </footer>
      {import.meta.env.DEV && <TanStackRouterDevtools position="bottom-left" />}
    </div>
  ),
  notFoundComponent: () => (
    <>
      <h1>Page not found</h1>
      <Link to="/">Return home</Link>
    </>
  ),
});
