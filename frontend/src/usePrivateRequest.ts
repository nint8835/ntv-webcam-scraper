import { useEffect, useState } from 'react';
import { invalidKey, useImageAccess } from './useImageAccess';

export type PrivateOptions = {
  auth: string;
  signal: AbortSignal;
  cache: 'no-store';
  redirect: 'error';
};

export function requireData<T>({ data, response }: { data?: T; response?: Response }): T {
  if (data === undefined) throw response ?? new Error('Request failed');
  return data;
}

// Keep credentials and private responses out of the shared query cache.
export function usePrivateRequest<T>(load: (options: PrivateOptions) => Promise<T>) {
  const { token, setToken } = useImageAccess();
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    load({ auth: token, signal, cache: 'no-store', redirect: 'error' })
      .then((result) => {
        if (!signal.aborted) setData(result);
      })
      .catch((error) => {
        if (signal.aborted) return;
        if (error instanceof Response && (error.status === 401 || error.status === 403)) {
          setToken(
            '',
            error.status === 401 ? invalidKey : 'This key doesn’t have access to captures. Use an authorized key.',
          );
        } else {
          setFailed(true);
        }
      });
    return () => controller.abort();
  }, [load, token, setToken, attempt]);

  function retry() {
    setData(undefined);
    setFailed(false);
    setAttempt((value) => value + 1);
  }

  return { data, failed, retry, fail: () => setFailed(true) };
}
