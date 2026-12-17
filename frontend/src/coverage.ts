import type { Bucket, CameraSummary } from './api';

export type ArchiveMonth = { year: number; month: number };
export const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const hours = Array.from({ length: 24 }, (_, hour) => hour);
export const pad = (value: number) => String(value).padStart(2, '0');
export const formatCount = (count: number) => count.toLocaleString('en-CA');

export function formatCaptures(count: number) {
  return `${formatCount(count)} ${count === 1 ? 'capture' : 'captures'}`;
}

export function formatLocalDay(timestamp: string) {
  const [year, month, day] = timestamp.slice(0, 10).split('-');
  return `${day} ${monthNames[Number(month) - 1]} ${year}`;
}

export function formatPercent(value: number) {
  // Rounding must never turn partial coverage into a gap or a full period.
  if (value > 0 && value < 0.1) return '<0.1%';
  if (value > 99.9 && value < 100) return '>99.9%';
  return Number(value.toFixed(1)) + '%';
}

const outsideRange = { label: 'Outside range', color: 'outside-range' };
const complete = { label: '100%', color: 'bg-sky-300' };
const partialBands = [
  { max: 0, label: '0%', color: 'bg-orange-400' },
  { max: 25, label: '>0–25%', color: 'bg-sky-900' },
  { max: 50, label: '>25–50%', color: 'bg-sky-700' },
  { max: 75, label: '>50–75%', color: 'bg-sky-600' },
  { max: 100, label: '>75–<100%', color: 'bg-sky-400' },
];
export const coverageBands = [...partialBands, complete, outsideRange];

export function coverageCell(period: string, bucket: Bucket, camera: string) {
  const value = bucket.completeness[camera];
  function cell(color: string, description: string) {
    const title = `${period} · ${description}`;
    return { title, 'aria-label': title, className: `coverage-cell ${color}` };
  }
  if (value === undefined) return cell(outsideRange.color, 'Outside recorded range');
  const band = value >= 100 ? complete : partialBands.find(({ max }) => value <= max)!;
  return cell(band.color, `${formatPercent(value)} · ${formatCaptures(bucket.counts[camera] ?? 0)}`);
}

const sevenDays = 7 * 24 * 60 * 60 * 1000;

export type CameraGroup = { label: string; active: boolean; cameras: CameraSummary[] };

export function groupCameras(cameras: CameraSummary[], now: number): CameraGroup[] {
  const active: CameraSummary[] = [];
  const historical: CameraSummary[] = [];
  for (const camera of cameras.toSorted((a, b) => a.display_name.localeCompare(b.display_name))) {
    const recent = Date.parse(camera.last_captured_at) >= now - sevenDays;
    (recent ? active : historical).push(camera);
  }
  return [
    { label: 'Active cameras', active: true, cameras: active },
    { label: 'Historical cameras', active: false, cameras: historical },
  ].filter((group) => group.cameras.length > 0);
}

export function parseMonth(year: string, month: string): ArchiveMonth | undefined {
  if (!/^\d{4}$/.test(year) || !/^(0?[1-9]|1[0-2])$/.test(month)) return;
  if (Number(year) < 1 || Number(year) > 9998) return;
  return { year: Number(year), month: Number(month) };
}

export function monthParams({ year, month }: ArchiveMonth) {
  return { year: String(year).padStart(4, '0'), month: pad(month) };
}

export function adjacentMonth({ year, month }: ArchiveMonth, offset: -1 | 1) {
  if (month + offset === 0) return { year: year - 1, month: 12 };
  if (month + offset === 13) return { year: year + 1, month: 1 };
  return { year, month: month + offset };
}
