import { useEffect, useRef } from 'react';
import { getRouteApi, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { getCoverageOverviewOptions, getMonthCoverageOptions, getHourCoverageOptions, type Bucket } from './api';
import { Archive, Summary, Guide, Failure } from './archive';
import { pad, percent, shade, number } from './coverage';

const Route = getRouteApi('/cameras/$camera/$year/$month');
const hours = Array.from({ length: 24 }, (_, i) => i);

export function CameraPage() {
  const params = Route.useParams();
  const { day, hour } = Route.useSearch();
  const slug = params.camera;
  const year = Number(params.year),
    month = Number(params.month);
  const overview = useQuery(getCoverageOverviewOptions());
  const camera = overview.data?.cameras.find((c) => c.camera === slug);
  const period = params.year + '-' + pad(month);
  const valid =
    !!camera &&
    /^\d{4}$/.test(params.year) &&
    /^\d{1,2}$/.test(params.month) &&
    month >= 1 &&
    month <= 12 &&
    period >= camera.first_captured_at.slice(0, 7) &&
    period <= camera.last_captured_at.slice(0, 7);
  const query = useQuery({
    ...getMonthCoverageOptions({ path: { year, month }, query: { camera: [slug], resolution: 'hour' } }),
    enabled: valid,
  });
  const buckets = query.data?.buckets;
  const selected = day !== undefined && hour !== undefined ? buckets?.[(day - 1) * 24 + hour] : undefined;
  const scrollArea = useRef<HTMLDivElement>(null);
  const chosen = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const cell = chosen.current;
    const viewport = scrollArea.current;
    if (!cell || !viewport) return;
    const bounds = viewport.getBoundingClientRect();
    const rect = cell.getBoundingClientRect();
    if (rect.left < bounds.left + 45 || rect.right > bounds.right) {
      viewport.scrollLeft += rect.left - bounds.left - bounds.width / 2;
    }
    if (rect.top < bounds.top + 40 || rect.bottom > bounds.bottom) {
      viewport.scrollTop += rect.top - bounds.top - bounds.height / 2;
    }
  }, [selected]);
  const title = valid
    ? new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : '';
  return (
    <Archive>
      <Link className="mb-5 inline-block text-sm font-semibold text-sky-300 underline-offset-4 hover:underline" to="/">
        ← All cameras
      </Link>
      {overview.isPending ? (
        <p>Loading camera…</p>
      ) : overview.isError ? (
        <Failure retry={overview.refetch} />
      ) : !valid || !camera ? (
        <p>There’s no archive for this camera and month.</p>
      ) : (
        <>
          <title>{`${camera.display_name} · ${title} | NTV Webcam Archive`}</title>
          <h1 className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere sm:text-4xl lg:text-5xl">
            {camera.display_name}
          </h1>
          <Summary camera={camera} />
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
            <div className="flex gap-5 text-sm font-semibold text-sky-300 underline-offset-4 [&>a:hover]:underline">
              {[-1, 1].map((step) => {
                const date = new Date(year, month - 1 + step, 1);
                const next = { camera: slug, year: String(date.getFullYear()), month: pad(date.getMonth() + 1) };
                const key = next.year + '-' + next.month;
                return (
                  key >= camera.first_captured_at.slice(0, 7) &&
                  key <= camera.last_captured_at.slice(0, 7) && (
                    <Link key={step} to={Route.id} params={next} search={{}}>
                      {step < 0 ? '← Previous' : 'Next →'}
                    </Link>
                  )
                );
              })}
            </div>
          </div>
          <Guide title="Hourly coverage">Select an hour for minute counts. All times are local to Newfoundland.</Guide>
          {query.isError ? (
            <Failure retry={query.refetch} />
          ) : !buckets ? (
            <p>Loading hourly coverage…</p>
          ) : (
            <div className="grid grid-cols-1 items-start gap-5 min-[1060px]:grid-cols-[minmax(0,1fr)_344px]">
              <div
                ref={scrollArea}
                className="max-h-[45svh] overflow-auto rounded-2xl border border-slate-800 bg-slate-900 min-[1060px]:max-h-[78vh] sm:max-h-[55vh]"
                tabIndex={0}
                role="region"
                aria-label="Hourly coverage by day"
              >
                <div className="grid min-w-172 grid-cols-[40px_repeat(24,1fr)] items-center gap-1 pr-3 pb-3 text-center text-xs font-medium text-slate-300 tabular-nums">
                  <span className="sticky top-0 left-0 z-30 bg-slate-900 py-3 ring-4 ring-slate-900">Day</span>
                  {hours.map((h) => (
                    <span key={h} className="sticky top-0 z-20 bg-slate-900 py-3 ring-4 ring-slate-900">
                      {pad(h)}
                    </span>
                  ))}
                  {buckets.map((b, i) => {
                    const d = Math.floor(i / 24) + 1,
                      h = i % 24;
                    const value = b.completeness[slug];
                    const label =
                      `${period}-${pad(d)} ${pad(h)}:00 · ${percent(value)}` +
                      (value === undefined ? '' : ` · ${number(b.counts[slug] ?? 0)} captures`);
                    return (
                      <div key={i} className="contents">
                        {h === 0 && (
                          <span className="sticky left-0 z-10 bg-slate-900 leading-6 ring-4 ring-slate-900">
                            {pad(d)}
                          </span>
                        )}
                        {value === undefined ? (
                          <span className={'h-6 rounded-sm ' + shade(undefined)} title={label} />
                        ) : (
                          <Link
                            to={Route.id}
                            params={params}
                            search={{ day: d, hour: h }}
                            ref={selected === b ? chosen : undefined}
                            resetScroll={false}
                            aria-label={label}
                            title={label}
                            className={
                              'h-6 rounded-sm outline-offset-1 hover:outline-2 focus-visible:outline-2 ' +
                              shade(value) +
                              (selected === b ? ' outline-2 outline-amber-300' : '')
                            }
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              {selected && selected.completeness[slug] !== undefined && day !== undefined && hour !== undefined ? (
                <Minutes camera={slug} year={year} month={month} day={day} hour={hour} bucket={selected} />
              ) : (
                <aside className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-sm text-slate-300">
                  {day
                    ? 'This hour is outside the recorded range.'
                    : 'Select a coloured cell to inspect that hour’s captures.'}
                </aside>
              )}
            </div>
          )}
        </>
      )}
    </Archive>
  );
}

function Minutes({
  camera,
  year,
  month,
  day,
  hour,
  bucket,
}: {
  camera: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  bucket: Bucket;
}) {
  const query = useQuery(getHourCoverageOptions({ path: { year, month, day, hour }, query: { camera: [camera] } }));
  return (
    <aside
      className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-400 min-[1060px]:sticky min-[1060px]:top-4 sm:p-5"
      aria-live="polite"
    >
      <h3 className="mb-1 text-xl font-semibold tracking-tight text-slate-100">
        {pad(day)} {new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'short' })} · {pad(hour)}:00–
        {pad(hour)}:59
      </h3>
      <p>
        {percent(bucket.completeness[camera])} coverage · {number(bucket.counts[camera] ?? 0)} captures
      </p>
      {query.isError ? (
        <Failure retry={query.refetch} />
      ) : !query.data ? (
        <p>Loading minutes…</p>
      ) : (
        <>
          <h4 className="mt-6 font-semibold text-slate-100">Captures per minute</h4>
          <div className="my-3 grid grid-cols-[26px_repeat(10,1fr)] items-center gap-0.75 text-center text-xs font-medium tabular-nums">
            <span />
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i}>{i}</span>
            ))}
            {query.data.buckets.map((b, i) => {
              const count = b.counts[camera] ?? 0;
              return (
                <div key={i} className="contents">
                  {i % 10 === 0 && <span>:{pad(i)}</span>}
                  <span
                    className={
                      'rounded-xs leading-6 ' +
                      (count ? 'bg-sky-300 font-bold text-slate-950' : 'bg-slate-800 text-slate-400')
                    }
                    title={pad(hour) + ':' + pad(i)}
                    aria-label={`${pad(hour)}:${pad(i)} · ${count} captures`}
                  >
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
          <p>Each row covers ten minutes. A zero means no capture was saved that minute.</p>
        </>
      )}
    </aside>
  );
}
