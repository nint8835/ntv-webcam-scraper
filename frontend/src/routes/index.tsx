import { createFileRoute } from '@tanstack/react-router';
import { Home } from '../Home';

export const Route = createFileRoute('/')({
  validateSearch: ({ camera }): { camera?: string } => (typeof camera === 'string' ? { camera } : {}),
  component: Home,
});
