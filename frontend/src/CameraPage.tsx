import { Lookup } from './Lookup';
import { getRouteApi, Link } from '@tanstack/react-router';
import { useGetCoverageOverviewQuery, useGetYearCoverageQuery, type CameraSummary } from './api';
import { Summary, Guide, Failure } from './archive';
import { formatCaptures, formatLocalDay, formatPercent, groupCameras, pad, type ArchiveMonth } from './coverage';
import { HourlyCoverage } from './HourlyCoverage';

const route = getRouteApi('/cameras/$camera/$year/$month');

export function CameraPage() {
  return (
    <>
      <Link className="archive-link mb-5 inline-block" to="/">
        ← All cameras
      </Link>
      <CameraMonth />
    </>
  );
}

function CameraMonth() {
  const params = route.useParams();
  const { day, hour } = route.useSearch();
  const overview = useGetCoverageOverviewQuery();

  if (overview.isPending) return <p role="status">Loading camera…</p>;
  if (overview.isError) return <Failure scope="Camera details" retry={overview.refetch} />;

  const camera = overview.data.cameras.find((item) => item.camera === params.camera);
  const period = { year: Number(params.year), month: Number(params.month) };
  const validDate = /^\d{4}$/.test(params.year) && /^(0?[1-9]|1[0-2])$/.test(params.month);

  if (!camera || !validDate || period.year < 1 || period.year > 9998 || (!day && !inArchive(camera, period))) {
    return <p>There’s no archive for this camera and month.</p>;
  }

  const monthKey = params.year + '-' + pad(period.month);
  const date = new Date(monthKey + '-01');
  const selectedDate = day ? monthKey + '-' + pad(day) : '';
  const invalidDay = day && new Date(selectedDate).getUTCDate() !== day;
  const title = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <>
      <title>{`${camera.display_name} · ${title} | NTV Webcam Archive`}</title>
      <h1 className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere sm:text-4xl lg:text-5xl">
        {camera.display_name}
      </h1>
      <Summary camera={camera} />
      <Lookup
        key={`${camera.camera}-${selectedDate}-${hour}`}
        groups={groupCameras(overview.data.cameras, overview.dataUpdatedAt)}
        camera={camera}
        date={invalidDay ? '' : selectedDate}
        hour={invalidDay ? undefined : hour}
      />
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
        <nav className="flex gap-5" aria-label="Select month">
          <MonthLink camera={camera} period={adjacentMonth(period, -1)}>
            ← Previous
          </MonthLink>
          <MonthLink camera={camera} period={adjacentMonth(period, 1)}>
            Next →
          </MonthLink>
        </nav>
      </div>
      <MonthSummary camera={camera} period={period} monthKey={monthKey} />
      <Guide title="Hourly coverage">Select an hour for minute counts. Newfoundland time.</Guide>
      {invalidDay ? (
        <p role="alert">That date doesn’t exist. Choose another date.</p>
      ) : (
        <HourlyCoverage period={period} summary={camera} />
      )}
    </>
  );
}

function MonthSummary({ camera, period, monthKey }: { camera: CameraSummary; period: ArchiveMonth; monthKey: string }) {
  const query = useGetYearCoverageQuery({ path: { year: period.year } });
  if (query.isPending) return <p role="status">Loading monthly coverage…</p>;
  if (query.isError || !query.data.buckets[period.month - 1])
    return <Failure scope="Monthly coverage" retry={query.refetch} />;
  const bucket = query.data.buckets[period.month - 1];
  const value = bucket.completeness[camera.camera];
  const first = camera.first_captured_at;
  const last = camera.last_captured_at;
  const count = bucket.counts[camera.camera] ?? 0;
  return (
    <p className="mt-1 text-sm text-slate-300 tabular-nums">
      {value === undefined ? (
        'Month outside recorded range'
      ) : (
        <>
          <strong className="text-slate-100">{formatPercent(value)}</strong> of expected captures ·{' '}
          {formatCaptures(count)}
          {first.startsWith(monthKey) && (
            <>
              {' '}
              · From {formatLocalDay(first)} at {first.slice(11, 16)}
            </>
          )}
          {last.startsWith(monthKey) && (
            <>
              {' '}
              · Until {formatLocalDay(last)} at {last.slice(11, 16)}
            </>
          )}
        </>
      )}
    </p>
  );
}

function inArchive(camera: CameraSummary, { year, month }: ArchiveMonth) {
  const key = `${String(year).padStart(4, '0')}-${pad(month)}`;
  return key >= camera.first_captured_at.slice(0, 7) && key <= camera.last_captured_at.slice(0, 7);
}

function adjacentMonth({ year, month }: ArchiveMonth, offset: -1 | 1) {
  if (month + offset === 0) return { year: year - 1, month: 12 };
  if (month + offset === 13) return { year: year + 1, month: 1 };
  return { year, month: month + offset };
}

type MonthLinkProps = {
  camera: CameraSummary;
  period: ArchiveMonth;
  children: string;
};

function MonthLink({ camera, period, children }: MonthLinkProps) {
  if (!inArchive(camera, period)) return null;

  const params = { camera: camera.camera, year: String(period.year).padStart(4, '0'), month: pad(period.month) };
  return (
    <Link className="archive-link" to={route.id} params={params} search={{}}>
      {children}
    </Link>
  );
}
