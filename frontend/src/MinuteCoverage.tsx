import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useGetHourCoverageQuery, useGetNearbyHoursQuery, type CameraSummary, type Bucket } from './api';
import { useImageAccess } from './useImageAccess';
import { ImageViewer } from './ImageViewer';
import { Failure } from './archive';
import { formatCount, formatLocalDay, formatPercent, monthNames, pad, type ArchiveMonth } from './coverage';

type Hour = ArchiveMonth & { day: number; hour: number };
type MinuteCoverageProps = { summary: CameraSummary; time: Hour; bucket: Bucket };

function returnToHour() {
  const cell = document.getElementById('target-hour');
  cell?.focus({ preventScroll: true });
  cell?.scrollIntoView({ block: 'center', inline: 'nearest' });
}

export function MinuteCoverage({ summary, time, bucket }: MinuteCoverageProps) {
  const hour = pad(time.hour);
  const { camera, first_captured_at: first, last_captured_at: last } = summary;
  const completeness = bucket.completeness[camera];
  const count = bucket.counts[camera] ?? 0;
  const key = bucket.start.slice(0, 13);
  const start = first.startsWith(key) ? first.slice(11, 16) : undefined;
  const end = last.startsWith(key) ? last.slice(11, 16) : undefined;
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    // Wait for the router to finish restoring the page scroll position.
    const frame = requestAnimationFrame(() => {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: window.matchMedia('(max-width: 1059px)').matches ? 'start' : 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <aside
      ref={panel}
      tabIndex={-1}
      className="panel scroll-my-4 p-4 text-sm text-slate-400 focus:outline-none min-[1060px]:sticky min-[1060px]:top-4 sm:p-5"
      aria-live="polite"
    >
      <h3 className="text-lg font-semibold text-slate-100 tabular-nums">
        {formatLocalDay(bucket.start)} ·{' '}
        <span className="whitespace-nowrap">
          {hour}:00–{hour}:59
        </span>
      </h3>
      <p className="mt-1 wrap-anywhere">{summary.display_name} · Newfoundland time</p>
      <p className="mt-3 text-slate-200 tabular-nums">
        {completeness === undefined ? (
          'Outside recorded range'
        ) : (
          <>
            {formatCount(count)} {count === 1 ? 'capture' : 'captures'} · {formatPercent(completeness)} coverage
          </>
        )}
      </p>
      {count ? (
        <ImageViewer key={camera} summary={summary} bucket={bucket} backToHour={returnToHour}>
          {(open) => <MinuteGrid camera={camera} time={time} start={start} end={end} open={open} />}
        </ImageViewer>
      ) : (
        <Nearby camera={camera} time={time} />
      )}
      <a
        href="#target-hour"
        onClick={(event) => {
          event.preventDefault();
          returnToHour();
        }}
        className="archive-link mt-4 inline-block min-[1060px]:not-focus-visible:sr-only"
      >
        Back to hours
      </a>
    </aside>
  );
}

export function Nearby({ camera, time }: { camera: string; time: Hour }) {
  const query = useGetNearbyHoursQuery({ path: time, query: { camera } });
  if (query.isError)
    return (
      <div role="alert">
        Nearby hours couldn’t load.{' '}
        <button className="archive-link" onClick={() => query.refetch()}>
          Try again
        </button>
      </div>
    );
  if (query.isPending)
    return (
      <p className="min-h-32" role="status">
        Finding nearby captures…
      </p>
    );
  if (!query.data.earlier && !query.data.later) return <p className="mt-4">No nearby captures.</p>;
  function link(label: string, stamp: string | null) {
    if (!stamp) return null;
    const [year, month, day] = stamp.slice(0, 10).split('-');
    const hour = stamp.slice(11, 13);
    return (
      <Link
        className="archive-link block py-2"
        to="/cameras/$camera/$year/$month"
        params={{ camera, year, month }}
        search={{ day: Number(day), hour: Number(hour) }}
      >
        {label} · {day} {monthNames[Number(month) - 1]} {year}, {hour}:00
      </Link>
    );
  }
  return (
    <div className="mt-4 space-y-1">
      <h4 className="font-semibold text-slate-100">Nearest captures</h4>
      {link('Earlier', query.data.earlier)}
      {link('Later', query.data.later)}
    </div>
  );
}

const digits = Array.from({ length: 10 }, (_, digit) => digit);

function MinuteGrid({
  camera,
  time,
  start,
  end,
  open,
}: {
  camera: string;
  time: Hour;
  start?: string;
  end?: string;
  open: (minute: string) => void;
}) {
  const { token } = useImageAccess();
  const [active, setActive] = useState<number>();
  const query = useGetHourCoverageQuery({ path: time, query: { camera: [camera] } });

  if (query.isError) return <Failure scope="Minute counts" retry={query.refetch} />;
  if (query.isPending)
    return (
      <p className="min-h-72" role="status">
        Loading minutes…
      </p>
    );

  const buckets = query.data.buckets;
  const first = buckets.findIndex((bucket) => bucket.counts[camera]);
  const entry = active !== undefined && buckets[active]?.counts[camera] ? active : first;
  const partial = (start && !start.endsWith(':00')) || (end && !end.endsWith(':59'));

  function move(event: KeyboardEvent<HTMLTableElement>) {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -10, ArrowDown: 10 }[event.key];
    if (!delta || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    for (let i = entry + delta; i >= 0 && i < buckets.length; i += delta) {
      const next = event.currentTarget.querySelector<HTMLButtonElement>(`[data-minute="${i}"]`);
      if (next) {
        next.focus();
        break;
      }
    }
  }

  return (
    <>
      <h4 id="minute-title" className="mt-4 border-t border-slate-700 pt-3 font-semibold text-slate-100">
        Captures per minute
      </h4>
      {partial && (
        <p>
          Recorded {start ?? pad(time.hour) + ':00'}–{end ?? pad(time.hour) + ':59'}
        </p>
      )}
      <p id="minute-help" className="sr-only">
        {!token && 'Viewing images requires an API key. '}Blank cells mean no captures.
        {partial && ' Stripes mark minutes outside the recorded range.'}
      </p>
      <table
        className="minute-grid"
        aria-labelledby="minute-title"
        aria-describedby="minute-help minute-keys"
        onKeyDown={move}
      >
        <thead>
          <tr>
            <td />
            {digits.map((digit) => (
              <th key={digit} scope="col">
                {digit}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {digits.slice(0, 6).map((row) => (
            <tr key={row}>
              <th scope="row">:{row}0</th>
              {digits.map((digit) => {
                const minute = row * 10 + digit;
                const count = buckets[minute]?.counts[camera] ?? 0;
                const label = `${pad(time.hour)}:${pad(minute)}`;
                const outside = (start && label < start) || (end && label > end);
                const status = outside ? 'Outside recorded range' : `${count} ${count === 1 ? 'capture' : 'captures'}`;
                const description = `${label} · ${status}`;
                return (
                  <td key={digit} title={description}>
                    {count ? (
                      <button
                        type="button"
                        data-minute={minute}
                        tabIndex={minute === entry ? 0 : -1}
                        onFocus={() => setActive(minute)}
                        onClick={() => open(label)}
                        aria-label={`${description} · View captures`}
                        aria-haspopup="dialog"
                        className="h-6 w-full cursor-pointer rounded-xs bg-sky-300 font-bold text-slate-950 hover:bg-sky-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-300"
                      >
                        {count}
                      </button>
                    ) : (
                      <span className={`block h-6 rounded-xs ${outside ? 'outside-range' : 'bg-slate-800'}`}>
                        <span className="sr-only">{description}</span>
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p id="minute-keys" className="minute-tip sr-only">
        Use arrow keys to move between counts.
      </p>
    </>
  );
}
