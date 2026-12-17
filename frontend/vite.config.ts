import { heyApiPlugin } from '@hey-api/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';
import { defineConfig } from 'vite';

// Drop the path and HTTP method appended by FastAPI to each operation ID.
const operationName = (id: string) => id.replace(/(_api_|Api[A-Z]).*$/, '');

export default defineConfig(({ command, isPreview }) => ({
  plugins: [
    command === 'serve' &&
      !isPreview &&
      heyApiPlugin({
        config: {
          input: JSON.parse(
            execFileSync('uv', ['run', '--frozen', 'python', '-m', 'ntvwebcamscraper.web.openapi'], {
              cwd: import.meta.dirname + '/..',
              encoding: 'utf8',
            }),
          ),
          output: { path: 'src/api', postProcess: ['prettier'] },
          plugins: [
            '@hey-api/typescript',
            { name: '@hey-api/client-fetch', baseUrl: '/' },
            { name: '@hey-api/sdk', operations: { methodName: operationName } },
            {
              name: '@tanstack/react-query',
              includeInEntry: true,
              useQuery: (id) => `use_${operationName(id)}_query`,
              useMutation: (id) => `use_${operationName(id)}_mutation`,
              queryKeys: (id) => `${operationName(id)}_query_key`,
              queryOptions: (id) => `${operationName(id)}_options`,
              infiniteQueryKeys: (id) => `${operationName(id)}_infinite_query_key`,
              infiniteQueryOptions: (id) => `${operationName(id)}_infinite_options`,
              mutationKeys: (id) => `${operationName(id)}_mutation_key`,
              mutationOptions: (id) => `${operationName(id)}_mutation`,
            },
          ],
        },
      }),
    tailwindcss(),
    tanstackRouter({ autoCodeSplitting: true }),
    react(),
  ],
  server: {
    proxy: {
      '^/(api|docs|openapi\\.json)(/|$)': 'http://127.0.0.1:8000',
    },
  },
}));
