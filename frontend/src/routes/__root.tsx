import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => (
    <div className="flex min-h-dvh flex-col">
      <Outlet />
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
    <main className="p-8">
      <h1>Page not found</h1>
      <Link to="/">Return home</Link>
    </main>
  ),
});
