import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
  component: () => (
    <main>
      <h1>NTV Webcam Scraper</h1>
      <p>Explore the API for webcam snapshots and capture history.</p>
      <a href="/docs">View API documentation →</a>
    </main>
  ),
});
