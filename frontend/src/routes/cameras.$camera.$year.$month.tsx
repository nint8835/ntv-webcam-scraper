import { createFileRoute } from '@tanstack/react-router';
import { CameraPage } from '../CameraPage';

export const Route = createFileRoute('/cameras/$camera/$year/$month')({
  validateSearch: (input): { day?: number; hour?: number } => {
    const { day, hour } = input;
    return typeof day === 'number' &&
      typeof hour === 'number' &&
      Number.isInteger(day) &&
      Number.isInteger(hour) &&
      hour >= 0 &&
      hour < 24 &&
      day >= 1 &&
      day <= 31
      ? { day, hour }
      : {};
  },
  component: CameraPage,
});
