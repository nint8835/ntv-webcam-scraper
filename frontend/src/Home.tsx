import { useQueries, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getCoverageOverviewOptions, getYearCoverageOptions, type CameraSummary, type CoverageResponse } from './api';
import { Archive, Summary, Guide, Failure } from './archive';
import { months, pad, number, percent, shade } from './coverage';
import coast from './coast.svg';

const week = 7 * 24 * 60 * 60 * 1000;

export function Home() {
  const overview = useQuery({ ...getCoverageOverviewOptions(), refetchInterval: 60000 });
  const years = overview.data?.years.map((bucket) => Number(bucket.start.slice(0, 4))) ?? [];
  const history = useQueries({
    queries: years.map((year) => ({
      ...getYearCoverageOptions({ path: { year } }),
      staleTime: 60000,
      refetchInterval: year === years.at(-1) ? 60000 : (false as const),
    })),
  });
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  const cameras = overview.data?.cameras ?? [];
  const active = cameras.filter((c) => Date.parse(c.last_captured_at) >= now - week);
  const historical = cameras.filter((c) => Date.parse(c.last_captured_at) < now - week);
  const rows = history.map((query, i) => ({ year: years[i], data: query.data, failed: query.isError }));
  return (
    <Archive>
      <div className="relative isolate flex min-h-54 items-center overflow-hidden rounded-2xl border border-slate-700/70 bg-linear-to-br from-slate-900 via-slate-900 to-sky-900 px-5 pt-6 pb-28 sm:px-[4%] sm:py-9">
        <div className="sm:w-[60%]">
          <h1 className="text-[clamp(1.875rem,3.7vw,2.875rem)] leading-tight font-bold tracking-tight">
            Newfoundland webcams
          </h1>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-slate-300 lg:text-base">
            This archive saves snapshots from NTV’s live webcams every{' '}
            {overview.data ? intervalLabel(overview.data.interval_seconds) : 'few minutes'}. Explore each camera’s
            history and see when snapshots were captured.
          </p>
        </div>
        <img className="absolute right-0 bottom-0 -z-10 w-66 sm:w-[45%] sm:max-w-lg" src={coast} alt="" />
      </div>
      <Guide title="Monthly coverage">Select a month to explore hourly coverage.</Guide>
      {overview.isPending ? (
        <p role="status">Loading cameras…</p>
      ) : overview.isError && !overview.data ? (
        <Failure retry={overview.refetch} />
      ) : !cameras.length ? (
        <p>No captures have been archived yet.</p>
      ) : null}
      {history.some((q) => q.isError) && (
        <Failure
          retry={() =>
            history.forEach((q) => {
              if (q.isError) void q.refetch();
            })
          }
        />
      )}
      {[active, historical].map(
        (group, i) =>
          group.length > 0 && (
            <section key={i} className="mb-10">
              <div className="mb-4 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="flex items-center gap-3 text-xl font-bold tracking-tight sm:text-2xl">
                  <i
                    className={
                      'ml-1 size-2.5 rounded-full ring-4 ' +
                      (i ? 'bg-slate-400 ring-slate-400/15' : 'bg-emerald-400 ring-emerald-400/15')
                    }
                  />
                  {i ? 'Historical' : 'Active'} cameras{' '}
                  <small className="rounded-full bg-slate-800 px-2.5 py-0.5 text-sm tracking-normal text-slate-300">
                    {group.length}
                  </small>
                </h2>
                <span className="text-sm text-slate-400">
                  {i ? 'Last capture over 7 days ago' : 'Captured within the last 7 days'}
                </span>
              </div>
              <div className="grid gap-5 min-[900px]:grid-cols-2">
                {group
                  .sort((a, b) => a.display_name.localeCompare(b.display_name))
                  .map((camera) => (
                    <CameraCard key={camera.camera} camera={camera} rows={rows} />
                  ))}
              </div>
            </section>
          ),
      )}
    </Archive>
  );
}
function intervalLabel(seconds: number) {
  const amount = seconds % 60 === 0 ? seconds / 60 : seconds;
  return `${amount} ${seconds % 60 === 0 ? 'minute' : 'second'}${amount === 1 ? '' : 's'}`;
}
function CameraCard({
  camera,
  rows,
}: {
  camera: CameraSummary;
  rows: { year: number; data?: CoverageResponse; failed: boolean }[];
}) {
  const slug = camera.camera;
  return (
    <article className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
      <h3 className="text-lg font-semibold tracking-tight wrap-anywhere sm:text-xl">{camera.display_name}</h3>
      <Summary camera={camera} />
      <div className="mt-5 grid grid-cols-[30px_repeat(12,minmax(0,1fr))] items-center gap-0.75 text-center text-[10px] font-medium text-slate-400 tabular-nums sm:grid-cols-[36px_repeat(12,minmax(0,1fr))] sm:gap-1 sm:text-xs lg:gap-1.5">
        <span />
        {months.map((m) => (
          <span key={m}>{m}</span>
        ))}
        {rows.map(({ year, data, failed }) => (
          <div className="contents" key={year}>
            <span className="text-left">{year}</span>
            {months.map((name, i) => {
              const bucket = data?.buckets[i];
              const value = bucket?.completeness[slug];
              const title =
                `${name} ${year} · ${!bucket ? (failed ? 'Unavailable' : 'Loading') : percent(value)}` +
                (value === undefined ? '' : ` · ${number(bucket?.counts[slug] ?? 0)} captures`);
              const className =
                'block h-6.5 rounded-sm ' +
                (bucket
                  ? shade(value)
                  : failed
                    ? 'border border-dashed border-rose-400'
                    : 'bg-slate-800 motion-safe:animate-pulse');
              return value === undefined ? (
                <span key={name} className={className} title={title} aria-label={title} />
              ) : (
                <Link
                  key={name}
                  to="/cameras/$camera/$year/$month"
                  params={{ camera: slug, year: String(year), month: pad(i + 1) }}
                  className={className + ' outline-offset-1 hover:outline-2 focus-visible:outline-2'}
                  title={title}
                  aria-label={camera.display_name + ' ' + title}
                />
              );
            })}
          </div>
        ))}
      </div>
    </article>
  );
}
