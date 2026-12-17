import { useEffect, useRef } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { getCoverageOverviewOptions, type CameraSummary, type OverviewResponse } from './api';
import { Archive, Guide, Failure } from './archive';
import { CameraCard } from './CameraCard';
import { useMonthlyCoverage, type ArchiveYear } from './useMonthlyCoverage';
import { Lookup } from './Lookup';
import coast from './coast.svg';

import { groupCameras } from './coverage';
const route = getRouteApi('/');

export function Home() {
  const overview = useQuery({ ...getCoverageOverviewOptions(), refetchInterval: 60_000 });

  function cameraList() {
    if (overview.isPending) return <p role="status">Loading cameras…</p>;
    if (!overview.data) return <Failure scope="Camera list" retry={overview.refetch} />;
    if (!overview.data.cameras.length) return <p>No captures have been archived yet.</p>;

    return <CameraDirectory overview={overview.data} now={overview.dataUpdatedAt} />;
  }

  return (
    <Archive>
      <Introduction interval={overview.data?.interval_seconds} />
      {cameraList()}
    </Archive>
  );
}

function Introduction({ interval }: { interval?: number }) {
  const frequency = interval ? formatInterval(interval) : 'few minutes';

  return (
    <div className="archive-intro">
      <div className="sm:w-[60%]">
        <h1 className="text-[clamp(1.875rem,3.7vw,2.875rem)] leading-tight font-bold tracking-tight">
          Newfoundland webcams
        </h1>
        <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-pretty text-slate-300 lg:text-base">
          This archive saves snapshots from NTV’s live webcams every {frequency}. Check coverage by camera, date and
          hour.
        </p>
      </div>
      <img className="absolute right-0 bottom-0 -z-10 w-66 sm:w-[45%] sm:max-w-lg" src={coast} alt="" />
    </div>
  );
}

function formatInterval(seconds: number) {
  const wholeMinutes = seconds % 60 === 0;
  const amount = wholeMinutes ? seconds / 60 : seconds;
  const unit = wholeMinutes ? 'minute' : 'second';
  return `${amount} ${unit}${amount === 1 ? '' : 's'}`;
}

function CameraDirectory({ overview, now }: { overview: OverviewResponse; now: number }) {
  const { years, retryFailedYears } = useMonthlyCoverage(overview.years);
  const groups = groupCameras(overview.cameras, now);
  const { active, historical } = groups;
  const { camera } = route.useSearch();
  const selected = overview.cameras.find((item) => item.camera === camera);

  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (camera && results.current && results.current.getBoundingClientRect().bottom > window.innerHeight) {
      results.current.scrollIntoView({ block: 'end' });
    }
  }, [camera]);

  return (
    <>
      <Lookup groups={groups} camera={selected} />
      <Guide title="Monthly coverage">Select a month to explore hourly coverage.</Guide>
      {camera && !selected && <p role="alert">This camera is unavailable. Choose another camera.</p>}
      {retryFailedYears && <Failure scope="Monthly coverage for some years" retry={retryFailedYears} />}
      {selected ? (
        <div className="scroll-mb-5" ref={results}>
          <CameraCard camera={selected} years={years} />
        </div>
      ) : (
        <>
          <CameraGroup status="active" cameras={active} years={years} />
          <CameraGroup status="historical" cameras={historical} years={years} />
        </>
      )}
    </>
  );
}

type CameraGroupProps = {
  status: 'active' | 'historical';
  cameras: CameraSummary[];
  years: ArchiveYear[];
};

function CameraGroup({ status, cameras, years }: CameraGroupProps) {
  if (!cameras.length) return null;

  const active = status === 'active';
  const indicator = active ? 'bg-emerald-400 ring-emerald-400/15' : 'bg-slate-400 ring-slate-400/15';

  return (
    <section className="mb-10">
      <div className="mb-4 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-3 text-xl font-bold tracking-tight sm:text-2xl">
          <i className={`ml-1 size-2.5 rounded-full ring-4 ${indicator}`} />
          {active ? 'Active cameras' : 'Historical cameras'}
          <small className="rounded-full bg-slate-800 px-2.5 py-0.5 text-sm tracking-normal text-slate-300">
            {cameras.length}
          </small>
        </h2>
        <span className="text-sm text-slate-400">
          {active ? 'Captured within the last 7 days' : 'Last capture over 7 days ago'}
        </span>
      </div>
      <div className="grid gap-5 min-[900px]:grid-cols-2">
        {cameras.map((camera) => (
          <CameraCard key={camera.camera} camera={camera} years={years} />
        ))}
      </div>
    </section>
  );
}
