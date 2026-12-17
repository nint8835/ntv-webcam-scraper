import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { CameraSummary } from './api';

import { dateLabel, number, shade } from './coverage';

export function Archive({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b border-slate-800 bg-slate-900/70">
        <nav className="mx-auto flex h-16 w-[92%] max-w-290 items-center justify-between sm:h-18">
          <Link to="/" className="flex items-center gap-2 font-bold tracking-tight sm:gap-3 sm:text-xl">
            <svg
              className="size-7 text-sky-600 sm:size-8"
              width="32"
              height="32"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="9" fill="currentColor" />
              <g stroke="white" strokeWidth="1.8">
                <circle cx="16" cy="16" r="10" />
                {Array.from({ length: 6 }, (_, i) => (
                  <path key={i} transform={`rotate(${i * 60} 16 16)`} d="M16 6L21 16" />
                ))}
              </g>
            </svg>
            NTV Webcam Archive
          </Link>
          <a className="text-sm font-semibold text-sky-300 underline-offset-4 hover:underline" href="/docs">
            API docs <span aria-hidden="true">↗</span>
          </a>
        </nav>
      </header>
      <main className="mx-auto w-[92%] max-w-290 pt-4 pb-18 sm:pt-8">{children}</main>
    </>
  );
}

export function Summary({ camera: c }: { camera: CameraSummary }) {
  return (
    <p className="mt-1.5 text-[13px] text-slate-400 tabular-nums sm:text-sm">
      <strong className="font-semibold text-slate-200">{number(c.image_count)}</strong>{' '}
      {c.image_count === 1 ? 'capture' : 'captures'} <span className="mx-1 max-sm:hidden">·</span>
      <br className="sm:hidden" /> {dateLabel(c.first_captured_at)} – {dateLabel(c.last_captured_at)}
    </p>
  );
}

export function Guide({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="my-5 flex flex-col gap-3 border-b border-slate-800 pb-5 text-sm text-slate-400 lg:my-6 lg:flex-row lg:items-center lg:justify-between">
      <p>
        <strong className="mr-2 block font-semibold text-slate-100 sm:inline">{title}</strong> {children}
      </p>
      <Legend />
    </div>
  );
}

function Legend() {
  return (
    <div
      className="flex items-center gap-1 text-xs whitespace-nowrap sm:text-sm [&>i]:size-3.5 [&>i]:rounded-xs [&>span]:mx-1"
      aria-label="Coverage legend"
    >
      <span>0%</span>
      {[0, 25, 50, 75, 99, 100].map((v) => (
        <i key={v} className={shade(v)} />
      ))}
      <span>100%</span>
      <i className={'mr-1 ml-3 ' + shade(undefined)} />
      Outside range
    </div>
  );
}
export function Failure({ retry }: { retry: () => void }) {
  return (
    <p role="alert">
      Coverage couldn’t load.{' '}
      <button className="cursor-pointer font-semibold text-sky-300 hover:underline" onClick={retry}>
        Try again
      </button>
    </p>
  );
}
