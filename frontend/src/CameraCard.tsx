import { Link } from '@tanstack/react-router';
import type { CameraSummary } from './api';
import { Summary } from './archive';
import { coverageCell, monthNames, monthParams } from './coverage';
import type { ArchiveYear } from './useMonthlyCoverage';

type CameraCardProps = {
  camera: CameraSummary;
  years: ArchiveYear[];
};

export function CameraCard({ camera, years }: CameraCardProps) {
  return (
    <article className="panel min-w-0 p-4 sm:p-6">
      <h3 className="text-lg font-semibold tracking-tight wrap-anywhere sm:text-xl">{camera.display_name}</h3>
      <Summary camera={camera} />
      <div className="monthly-grid">
        <span className="hidden sm:block" />
        {monthNames.map((name) => (
          <span className="hidden sm:block" key={name}>
            {name}
          </span>
        ))}
        {years.map((row) => (
          <div className="contents" key={row.year}>
            <span className="row-span-2 text-left sm:row-span-1">{row.year}</span>
            {monthNames.map((name, index) => (
              <div key={name} className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 sm:hidden">
                  {name}
                </span>
                <MonthCell camera={camera} row={row} monthIndex={index} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </article>
  );
}

type MonthCellProps = {
  camera: CameraSummary;
  row: ArchiveYear;
  monthIndex: number;
};

function MonthCell({ camera, row, monthIndex }: MonthCellProps) {
  const period = `${monthNames[monthIndex]} ${row.year}`;
  const bucket = row.months?.[monthIndex];

  if (!bucket) {
    const title = `${period} · ${row.failed ? 'Unavailable' : 'Loading'}`;
    const style = row.failed ? 'border border-dashed border-rose-400' : 'bg-slate-800 motion-safe:animate-pulse';
    return <span className={`coverage-cell ${style}`} title={title} aria-label={title} />;
  }

  const cell = coverageCell(period, bucket, camera.camera);
  if (bucket.completeness[camera.camera] === undefined) return <span {...cell} />;

  return (
    <Link
      to="/cameras/$camera/$year/$month"
      params={{ camera: camera.camera, ...monthParams({ year: row.year, month: monthIndex + 1 }) }}
      {...cell}
      aria-label={`${camera.display_name} ${cell.title}`}
    />
  );
}
