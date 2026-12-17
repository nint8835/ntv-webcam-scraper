import type { ReactNode } from 'react';
import type { CameraSummary } from './api';
import { coverageBands, formatCount, formatLocalDay } from './coverage';

export function Summary({ camera }: { camera: CameraSummary }) {
  return (
    <p className="mt-1.5 text-[13px] text-slate-400 tabular-nums sm:text-sm">
      <strong className="font-semibold text-slate-200">{formatCount(camera.image_count)}</strong>{' '}
      {camera.image_count === 1 ? 'capture' : 'captures'} <span className="mx-1 max-sm:hidden">·</span>
      <br className="sm:hidden" /> {formatLocalDay(camera.first_captured_at)} –{' '}
      {formatLocalDay(camera.last_captured_at)}
    </p>
  );
}

export function Guide({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="my-5 flex flex-col gap-3 border-b border-slate-800 pb-5 text-sm text-slate-400 lg:my-6 xl:flex-row xl:items-center xl:justify-between">
      <p>
        <strong className="mr-2 block font-semibold text-slate-100 sm:inline">{title}</strong> {children}
      </p>
      <Legend />
    </div>
  );
}

function Legend() {
  return (
    <ul aria-label="Coverage legend" className="flex flex-wrap gap-x-3 gap-y-2 text-xs tabular-nums">
      {coverageBands.map(({ color, label }) => (
        <li key={label} className="flex items-center gap-1">
          <i className={`size-3.5 rounded-xs ${color}`} />
          {label}
        </li>
      ))}
    </ul>
  );
}

export function Failure({ scope, retry }: { scope: string; retry: () => void }) {
  return (
    <p role="alert">
      {scope} couldn’t load.{' '}
      <button className="archive-link cursor-pointer" onClick={retry}>
        Try again
      </button>
    </p>
  );
}
