import { getRouteApi, Link } from '@tanstack/react-router';
import { useGetCoverageOverviewQuery, type CameraSummary } from './api';
import { Archive, Summary, Guide, Failure } from './archive';
import { pad, type ArchiveMonth } from './coverage';
import { HourlyCoverage } from './HourlyCoverage';

const route = getRouteApi('/cameras/$camera/$year/$month');

export function CameraPage() {
  return (
    <Archive>
      <Link className="archive-link mb-5 inline-block" to="/">
        ← All cameras
      </Link>
      <CameraMonth />
    </Archive>
  );
}

function CameraMonth() {
  const params = route.useParams();
  const overview = useGetCoverageOverviewQuery();

  if (overview.isPending) return <p>Loading camera…</p>;
  if (overview.isError) return <Failure retry={overview.refetch} />;

  const camera = overview.data.cameras.find((item) => item.camera === params.camera);
  const period = { year: Number(params.year), month: Number(params.month) };
  const validDate = /^\d{4}$/.test(params.year) && /^(0?[1-9]|1[0-2])$/.test(params.month);

  if (!camera || !validDate || !inArchive(camera, period)) {
    return <p>There’s no archive for this camera and month.</p>;
  }

  const date = new Date(period.year, period.month - 1, 1);
  const title = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <>
      <title>{`${camera.display_name} · ${title} | NTV Webcam Archive`}</title>
      <h1 className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere sm:text-4xl lg:text-5xl">
        {camera.display_name}
      </h1>
      <Summary camera={camera} />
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
      <Guide title="Hourly coverage">Select an hour for minute counts. All times are local to Newfoundland.</Guide>
      <HourlyCoverage period={period} />
    </>
  );
}

function inArchive(camera: CameraSummary, { year, month }: ArchiveMonth) {
  const key = `${year}-${pad(month)}`;
  return key >= camera.first_captured_at.slice(0, 7) && key <= camera.last_captured_at.slice(0, 7);
}

function adjacentMonth({ year, month }: ArchiveMonth, offset: -1 | 1) {
  const date = new Date(year, month - 1 + offset, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

type MonthLinkProps = {
  camera: CameraSummary;
  period: ArchiveMonth;
  children: string;
};

function MonthLink({ camera, period, children }: MonthLinkProps) {
  if (!inArchive(camera, period)) return null;

  const params = { camera: camera.camera, year: String(period.year), month: pad(period.month) };
  return (
    <Link className="archive-link" to={route.id} params={params} search={{}}>
      {children}
    </Link>
  );
}
