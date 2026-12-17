import { useEffect, useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { useGetHourCoverageQuery, useGetNearbyHoursQuery, type CameraSummary, type Bucket } from './api';
import { ImageViewer } from './ImageViewer';
import { Failure } from './archive';
import { formatCount, formatPercent, monthNames, pad, type ArchiveMonth } from './coverage';

type Hour = ArchiveMonth & { day: number; hour: number };
type MinuteCoverageProps = { summary: CameraSummary; time: Hour; bucket: Bucket };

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
      <p>{summary.display_name} · Newfoundland time</p>
      <h3 className="my-1 text-lg font-semibold text-slate-100">
        {pad(time.day)} {monthNames[time.month - 1]} {time.year} · {hour}:00–{hour}:59
      </h3>
      {completeness === undefined ? (
        <p>This hour is outside the recorded range.</p>
      ) : (
        <>
          {(start || end) && (
            <p>
              Recorded range this hour · {start ?? hour + ':00'}–{end ?? hour + ':59'}
            </p>
          )}
          <p>
            {formatPercent(completeness)} of expected captures · {formatCount(count)}{' '}
            {count === 1 ? 'capture' : 'captures'}
          </p>
        </>
      )}
      {count ? <MinuteGrid camera={camera} time={time} /> : <Nearby camera={camera} time={time} />}
      {count > 0 && <ImageViewer key={camera} summary={summary} bucket={bucket} />}
      <a
        href="#target-hour"
        onClick={(event) => {
          event.preventDefault();
          const cell = document.getElementById('target-hour');
          cell?.focus({ preventScroll: true });
          cell?.scrollIntoView({ block: 'center', inline: 'nearest' });
        }}
        className="archive-link mt-4 inline-block min-[1060px]:not-focus-visible:sr-only"
      >
        Back to selected hour
      </a>
    </aside>
  );
}

function Nearby({ camera, time }: { camera: string; time: Hour }) {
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
  function link(label: string, stamp: string | null) {
    if (!stamp) return <p>No {label.toLowerCase()} captures</p>;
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
      <h4 className="font-semibold text-slate-100">Nearest hours with captures</h4>
      {link('Earlier', query.data.earlier)}
      {link('Later', query.data.later)}
    </div>
  );
}

const digits = Array.from({ length: 10 }, (_, digit) => digit);

function MinuteGrid({ camera, time }: { camera: string; time: Hour }) {
  const query = useGetHourCoverageQuery({ path: time, query: { camera: [camera] } });

  if (query.isError) return <Failure retry={query.refetch} />;
  if (query.isPending)
    return (
      <p className="min-h-72" role="status">
        Loading minutes…
      </p>
    );

  return (
    <>
      <h4 className="mt-6 font-semibold text-slate-100">Captures per minute</h4>
      <div className="minute-grid">
        <span />
        {digits.map((digit) => (
          <span key={digit}>{digit}</span>
        ))}
        {query.data.buckets.map((bucket, minute) => {
          const count = bucket.counts[camera] ?? 0;
          const label = `${pad(time.hour)}:${pad(minute)}`;
          const style = count ? 'bg-sky-300 font-bold text-slate-950' : 'bg-slate-800';

          return (
            <div key={minute} className="contents">
              {minute % 10 === 0 && <span>:{pad(minute)}</span>}
              <span
                className={`h-6 rounded-xs leading-6 ${style}`}
                title={label}
                aria-label={`${label} · ${count} captures`}
              >
                {count > 0 ? count : null}
              </span>
            </div>
          );
        })}
      </div>
      <p>Each row covers ten minutes. Blank cells indicate minutes with no captures.</p>
    </>
  );
}
