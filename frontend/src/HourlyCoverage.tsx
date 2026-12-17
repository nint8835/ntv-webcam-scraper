import { useEffect, useRef, type KeyboardEvent } from 'react';
import { getRouteApi, Link } from '@tanstack/react-router';
import { useGetMonthCoverageQuery, type CameraSummary, type Bucket } from './api';
import { Failure } from './archive';
import { coverageColor, coverageLabel, monthNames, pad, type ArchiveMonth } from './coverage';
import { MinuteCoverage, Nearby } from './MinuteCoverage';

const route = getRouteApi('/cameras/$camera/$year/$month');
const hours = Array.from({ length: 24 }, (_, hour) => hour);

export function HourlyCoverage({ period, summary }: { period: ArchiveMonth; summary: CameraSummary }) {
  const { camera } = route.useParams();
  const { day, hour } = route.useSearch();
  const query = useGetMonthCoverageQuery({
    path: period,
    query: { camera: [camera], resolution: 'hour' },
  });

  if (query.isError) return <Failure scope="Hourly coverage" retry={query.refetch} />;
  if (query.isPending) return <p role="status">Loading hourly coverage…</p>;

  // The API returns 24 local clock hours per day, including daylight saving transitions.
  const { buckets } = query.data;
  const time = day !== undefined && hour !== undefined ? { ...period, day, hour } : undefined;
  const selected = time && buckets[(time.day - 1) * 24 + time.hour];
  const recorded = (bucket: Bucket) => bucket.completeness[camera] !== undefined;
  const first = buckets.find(recorded);
  const row = day ? buckets.slice((day - 1) * 24, day * 24) : [];
  const target = selected ?? row.find((bucket) => bucket.counts[camera]) ?? row.find(recorded) ?? row[0] ?? first;
  const outsideDay = day !== undefined && !row.some(recorded);
  const recordedHours = row.filter((bucket) => bucket.counts[camera]).length;

  return (
    <div className={`grid grid-cols-1 items-start gap-5 ${day ? 'min-[1060px]:grid-cols-[minmax(0,1fr)_344px]' : ''}`}>
      {day && !time && (
        <aside className="panel p-5 text-sm text-slate-300 min-[1060px]:col-start-2 min-[1060px]:row-start-1">
          <h3 className="mb-2 font-semibold text-slate-100">
            {pad(day)} {monthNames[period.month - 1]} {period.year}
          </h3>
          {outsideDay
            ? 'This day is outside the recorded range.'
            : `${recordedHours} ${recordedHours === 1 ? 'hour' : 'hours'} with captures`}
          {!recordedHours && <Nearby camera={camera} time={{ ...period, day, hour: 0 }} />}
        </aside>
      )}
      <HourGrid buckets={buckets} target={target} entry={target && recorded(target) ? target : first} day={day} />
      {time && selected && <MinuteCoverage key={selected.start} summary={summary} time={time} bucket={selected} />}
    </div>
  );
}

type HourGridProps = {
  buckets: Bucket[];
  target?: Bucket;
  entry?: Bucket;
  day?: number;
};

const steps = new Map([
  ['ArrowRight', 1],
  ['ArrowLeft', -1],
  ['ArrowUp', -24],
  ['ArrowDown', 24],
]);

function moveHour(event: KeyboardEvent<HTMLDivElement>) {
  const step = steps.get(event.key);
  if (!step || event.altKey || event.metaKey || event.ctrlKey || !(event.target instanceof HTMLAnchorElement)) return;
  const cells = event.currentTarget.querySelectorAll<HTMLElement>('.coverage-cell');
  const index = Array.from(cells).indexOf(event.target);
  const next = cells[index + step];
  if (!(next instanceof HTMLAnchorElement)) return;
  event.preventDefault();
  next.focus({ preventScroll: true });
  revealHour(event.currentTarget, next);
}

function HourGrid({ buckets, target, entry, day }: HourGridProps) {
  const params = route.useParams();
  const hourSelected = route.useSearch().hour !== undefined;
  const viewport = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const view = viewport.current;
    const cell = view?.querySelector<HTMLElement>('#target-hour');
    if (!view || !cell) return;
    revealHour(view, cell);
    if (day && !hourSelected && entry === target) {
      cell.focus({ preventScroll: true });
      view.scrollIntoView({ block: 'nearest' });
    }
  }, [target, day, hourSelected, entry]);

  return (
    <div className="hour-panel min-w-0">
      <p className="hour-pan mb-2 text-xs text-slate-300">↔ Scroll sideways to see all 24 hours</p>
      <p className="hour-tip mb-2 text-xs text-slate-300">
        Use arrow keys to move between hours. Press Enter to see minutes.
      </p>
      <div
        ref={viewport}
        onKeyDown={moveHour}
        className="panel hour-viewport"
        tabIndex={entry ? undefined : 0}
        role="region"
        aria-label="Hourly coverage by day. Use the arrow keys to move between available hours."
      >
        <div className="hour-grid">
          <span className="hour-label top-0 left-0 z-30 py-3">Day</span>
          {hours.map((hour) => (
            <span key={hour} className="hour-label top-0 z-20 py-3">
              {pad(hour)}
            </span>
          ))}
          {buckets.map((bucket, index) => (
            <HourCell
              key={bucket.start}
              params={params}
              bucket={bucket}
              day={Math.floor(index / 24) + 1}
              hour={index % 24}
              target={target === bucket}
              entry={entry === bucket}
              selected={target === bucket && hourSelected}
              highlight={day === Math.floor(index / 24) + 1}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

type HourCellProps = {
  params: ReturnType<typeof route.useParams>;
  bucket: Bucket;
  day: number;
  hour: number;
  target: boolean;
  entry: boolean;
  selected: boolean;
  highlight: boolean;
};

function HourCell({ params, bucket, day, hour, target, entry, selected, highlight }: HourCellProps) {
  const value = bucket.completeness[params.camera];
  const period = `${bucket.start.slice(0, 10)} ${pad(hour)}:00`;
  const label = coverageLabel(period, bucket, params.camera);
  const className = `coverage-cell ${coverageColor(value)} ${highlight ? 'ring-1 ring-sky-200/70' : ''}`;
  const id = target ? 'target-hour' : undefined;

  return (
    <>
      {hour === 0 && (
        <span className={`hour-label left-0 z-10 leading-6 ${highlight ? 'font-bold text-sky-300' : ''}`}>
          {pad(day)}
        </span>
      )}
      {value === undefined ? (
        <span
          id={id}
          tabIndex={target ? -1 : undefined}
          className={selected ? className + ' outline-2 outline-amber-300' : className}
          title={label}
          aria-label={label}
        />
      ) : (
        <Link
          to={route.id}
          params={params}
          search={{ day, hour }}
          id={id}
          tabIndex={entry ? 0 : -1}
          resetScroll={false}
          aria-label={label}
          title={label}
          className={className}
          activeProps={{ className: 'outline-2 outline-amber-300' }}
        />
      )}
    </>
  );
}

// Keep the selected hour clear of the sticky row and column labels without scrolling the page.
function revealHour(viewport: HTMLElement, cell: HTMLElement) {
  const bounds = viewport.getBoundingClientRect();
  const rect = cell.getBoundingClientRect();
  if (rect.left < bounds.left + 45 || rect.right > bounds.right) {
    viewport.scrollLeft += rect.left - bounds.left - bounds.width / 2;
  }
  if (rect.top < bounds.top + 40 || rect.bottom > bounds.bottom) {
    viewport.scrollTop += rect.top - bounds.top - bounds.height / 2;
  }
}
