import { useEffect, useRef, type Ref } from 'react';
import { getRouteApi, Link } from '@tanstack/react-router';
import { useGetMonthCoverageQuery, type Bucket } from './api';
import { Failure } from './archive';
import { coverageColor, coverageLabel, pad, type ArchiveMonth } from './coverage';
import { MinuteCoverage } from './MinuteCoverage';

const route = getRouteApi('/cameras/$camera/$year/$month');
const hours = Array.from({ length: 24 }, (_, hour) => hour);

export function HourlyCoverage({ period }: { period: ArchiveMonth }) {
  const { camera } = route.useParams();
  const { day, hour } = route.useSearch();
  const query = useGetMonthCoverageQuery({
    path: period,
    query: { camera: [camera], resolution: 'hour' },
  });

  if (query.isError) return <Failure retry={query.refetch} />;
  if (query.isPending) return <p>Loading hourly coverage…</p>;

  // The API returns 24 local clock hours per day, including daylight saving transitions.
  const { buckets } = query.data;
  const time = day !== undefined && hour !== undefined ? { ...period, day, hour } : undefined;
  const selected = time && buckets[(time.day - 1) * 24 + time.hour];

  return (
    <div className="grid grid-cols-1 items-start gap-5 min-[1060px]:grid-cols-[minmax(0,1fr)_344px]">
      <HourGrid buckets={buckets} selected={selected} />
      {time && selected?.completeness[camera] !== undefined ? (
        <MinuteCoverage camera={camera} time={time} bucket={selected} />
      ) : (
        <aside className="panel p-5 text-sm text-slate-300">
          {time
            ? 'This hour is outside the recorded range.'
            : 'Select a coloured cell to inspect that hour’s captures.'}
        </aside>
      )}
    </div>
  );
}

type HourGridProps = {
  buckets: Bucket[];
  selected?: Bucket;
};

function HourGrid({ buckets, selected }: HourGridProps) {
  const params = route.useParams();
  const viewport = useRef<HTMLDivElement>(null);
  const selectedCell = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (viewport.current && selectedCell.current) revealHour(viewport.current, selectedCell.current);
  }, [selected]);

  return (
    <div ref={viewport} className="panel hour-viewport" tabIndex={0} role="region" aria-label="Hourly coverage by day">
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
            ref={selected === bucket ? selectedCell : undefined}
          />
        ))}
      </div>
    </div>
  );
}

type HourCellProps = {
  params: ReturnType<typeof route.useParams>;
  bucket: Bucket;
  day: number;
  hour: number;
  ref?: Ref<HTMLAnchorElement>;
};

function HourCell({ params, bucket, day, hour, ref }: HourCellProps) {
  const value = bucket.completeness[params.camera];
  const period = `${bucket.start.slice(0, 10)} ${pad(hour)}:00`;
  const label = coverageLabel(period, bucket, params.camera);
  const className = `coverage-cell ${coverageColor(value)}`;

  return (
    <>
      {hour === 0 && <span className="hour-label left-0 z-10 leading-6">{pad(day)}</span>}
      {value === undefined ? (
        <span className={className} title={label} />
      ) : (
        <Link
          to={route.id}
          params={params}
          search={{ day, hour }}
          ref={ref}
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
