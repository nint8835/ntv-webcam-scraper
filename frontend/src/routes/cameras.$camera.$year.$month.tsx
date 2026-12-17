import { createFileRoute } from '@tanstack/react-router';
import { CameraPage } from '../CameraPage';

function isInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export const Route = createFileRoute('/cameras/$camera/$year/$month')({
  validateSearch: ({ day, hour }): { day?: number; hour?: number } => {
    if (!isInRange(day, 1, 31)) return {};
    if (!isInRange(hour, 0, 23)) return { day };
    return { day, hour };
  },
  component: CameraPage,
});
