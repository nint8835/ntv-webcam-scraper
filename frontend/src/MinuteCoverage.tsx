import { useGetHourCoverageQuery, type Bucket } from './api';
import { Failure } from './archive';
import { formatCount, formatPercent, monthNames, pad, type ArchiveMonth } from './coverage';

type Hour = ArchiveMonth & { day: number; hour: number };
type MinuteCoverageProps = { camera: string; time: Hour; bucket: Bucket };

export function MinuteCoverage({ camera, time, bucket }: MinuteCoverageProps) {
  const hour = pad(time.hour);
  const completeness = formatPercent(bucket.completeness[camera]);
  const captures = formatCount(bucket.counts[camera] ?? 0);

  return (
    <aside
      className="panel p-4 text-sm text-slate-400 min-[1060px]:sticky min-[1060px]:top-4 sm:p-5"
      aria-live="polite"
    >
      <h3 className="mb-1 text-xl font-semibold tracking-tight text-slate-100">
        {pad(time.day)} {monthNames[time.month - 1]} · {hour}:00–{hour}:59
      </h3>
      <p>
        {completeness} coverage · {captures} captures
      </p>
      <MinuteGrid camera={camera} time={time} />
    </aside>
  );
}

const digits = Array.from({ length: 10 }, (_, digit) => digit);

function MinuteGrid({ camera, time }: { camera: string; time: Hour }) {
  const query = useGetHourCoverageQuery({ path: time, query: { camera: [camera] } });

  if (query.isError) return <Failure retry={query.refetch} />;
  if (query.isPending) return <p>Loading minutes…</p>;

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
