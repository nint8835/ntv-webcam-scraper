import type { Bucket, CameraSummary } from './api';

export type ArchiveMonth = { year: number; month: number };
export const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const pad = (value: number) => String(value).padStart(2, '0');
export const formatCount = (count: number) => count.toLocaleString('en-CA');

const captureDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'America/St_Johns',
});

export function formatDate(timestamp: string) {
  return captureDate.format(new Date(timestamp));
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

export function coverageLabel(period: string, bucket: Bucket, camera: string) {
  const value = bucket.completeness[camera];
  if (value === undefined) return `${period} · Outside recorded range`;

  const count = formatCount(bucket.counts[camera] ?? 0);
  return `${period} · ${formatPercent(value)} · ${count} captures`;
}

export function coverageColor(value: number | undefined) {
  if (value === undefined) return 'outside-range';
  if (value === 0) return 'bg-orange-400';
  if (value <= 25) return 'bg-sky-900';
  if (value <= 50) return 'bg-sky-700';
  if (value <= 75) return 'bg-sky-600';
  if (value < 100) return 'bg-sky-400';
  return 'bg-sky-300';
}

const sevenDays = 7 * 24 * 60 * 60 * 1000;

export function groupCameras(cameras: CameraSummary[], now: number) {
  const active: CameraSummary[] = [];
  const historical: CameraSummary[] = [];
  for (const camera of cameras.toSorted((a, b) => a.display_name.localeCompare(b.display_name))) {
    const recent = Date.parse(camera.last_captured_at) >= now - sevenDays;
    (recent ? active : historical).push(camera);
  }
  return { active, historical };
}
