import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
  component: () => (
    <main className="p-8">
      <h1>NTV Webcam Scraper</h1>
      <p className="my-[1em]">Explore the API for webcam snapshots and capture history.</p>
      <a href="/docs">View API documentation →</a>
    </main>
  ),
});
