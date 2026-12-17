import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { getImage, listImages, type Bucket, type CameraSummary, type ImageSummary } from './api';
import { useImageAccess } from './useImageAccess';
import { formatLocalDay } from './coverage';

type ViewerProps = { summary: CameraSummary; bucket: Bucket };

export function ImageViewer({
  children,
  backToHour,
  ...props
}: ViewerProps & {
  children: (open: (minute: string) => void) => ReactNode;
  backToHour: () => void;
}) {
  const { token, setToken } = useImageAccess();
  const dialog = useRef<HTMLDialogElement>(null);
  // null closes the viewer, an empty string opens the whole hour.
  const [target, setTarget] = useState<string | null>(null);
  const [lastCapture, setLastCapture] = useState('');
  if (!token && lastCapture) setLastCapture('');

  useLayoutEffect(() => {
    if (target !== null) dialog.current?.showModal();
  }, [target]);

  return (
    <>
      {children(setTarget)}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="archive-link flex min-h-10 items-center gap-2 text-slate-300"
          aria-haspopup="dialog"
          title={token ? undefined : 'API key required'}
          onClick={() => setTarget(lastCapture)}
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="4" y="10" width="16" height="12" rx="3" />
            <path d={token ? 'M7 10V7a5 5 0 0 1 10 0' : 'M7 10V7a5 5 0 0 1 10 0v3'} />
          </svg>
          {lastCapture ? `Resume at ${lastCapture.slice(11, 19)}` : 'View captures'}
        </button>
        {token && (
          <button className="archive-link min-h-10" onClick={() => setToken('')}>
            Forget key
          </button>
        )}
      </div>
      <dialog
        ref={dialog}
        onClose={() => setTarget(null)}
        aria-labelledby="viewer-title"
        className="panel m-auto w-[calc(100%-2rem)] max-w-md text-slate-100 backdrop:bg-slate-950/85 has-[figure]:max-w-5xl"
      >
        {target !== null && (
          <Session
            key={token ? 'viewer' : 'prompt'}
            {...props}
            target={target}
            remember={setLastCapture}
            close={() => dialog.current?.close()}
            backToHour={() => {
              dialog.current?.close();
              backToHour();
            }}
          />
        )}
      </dialog>
    </>
  );
}

// Keep credentials and private responses out of the shared query cache.
function requestOptions(auth: string, signal: AbortSignal) {
  return { auth, signal, cache: 'no-store', redirect: 'error' } as const;
}

function Session({
  summary,
  bucket,
  close,
  target,
  remember,
  backToHour,
}: ViewerProps & {
  close: () => void;
  target: string;
  remember: (timestamp: string) => void;
  backToHour: () => void;
}) {
  const { camera, display_name: name } = summary;
  const { start, end } = bucket;
  const { token: key, message, setToken } = useImageAccess();
  const [attempt, setAttempt] = useState(0);
  const [images, setImages] = useState<ImageSummary[]>([]);
  const [error, setError] = useState('');
  const [empty, setEmpty] = useState('');
  const [index, setIndex] = useState(0);
  const reject = useCallback(
    (status: number) => {
      setToken(
        '',
        status === 403
          ? 'This key doesn’t have access to captures. Use an authorized key.'
          : 'Invalid or expired API key. Enter a new key.',
      );
    },
    [setToken],
  );

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const items: ImageSummary[] = [];
      let cursor: string | null = null;
      do {
        const result: Awaited<ReturnType<typeof listImages>> = await listImages({
          ...requestOptions(key, signal),
          query: { camera: [camera], start, end, limit: 1000, cursor },
        });
        if (signal.aborted) return;
        const status = result.response?.status;
        if (status === 401 || status === 403) return reject(status);
        if (!result.data) throw new Error();
        items.push(...result.data.images);
        cursor = result.data.next_cursor;
      } while (cursor);
      if (!items.length) {
        setEmpty('No captures are available for this hour.');
        remember('');
        return;
      }
      const position = items.findIndex((item) =>
        target.length === 5 ? item.captured_at.slice(11, 16) === target : item.captured_at === target,
      );
      if (target && position < 0) {
        setEmpty('The selected capture is no longer available.');
        remember('');
        return;
      }
      setIndex(Math.max(0, position));
      setImages(items);
    }
    load().catch(() => {
      if (signal.aborted) return;
      setError('Couldn’t load captures.');
    });
    return () => controller.abort();
  }, [camera, start, end, key, reject, attempt, target, remember]);

  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (images.length) closeButton.current?.focus();
  }, [images]);
  const current = key && images[index];
  const timestamp = current && current.captured_at;
  useEffect(() => {
    if (timestamp) remember(timestamp);
  }, [timestamp, remember]);
  const minute = (item: ImageSummary) => item.captured_at.slice(11, 16);
  const step = useCallback(
    (delta: number) => {
      setIndex((i) => Math.max(0, Math.min(images.length - 1, i + delta)));
    },
    [images.length],
  );

  useEffect(() => {
    if (!images.length) return;
    function navigate(event: KeyboardEvent) {
      if (event.target instanceof HTMLSelectElement || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        step(event.key === 'ArrowLeft' ? -1 : 1);
      }
    }
    window.addEventListener('keydown', navigate);
    return () => window.removeEventListener('keydown', navigate);
  }, [images, step]);

  return (
    <>
      <header className="flex items-start justify-between gap-3 p-5">
        <div>
          <h2 id="viewer-title" className="text-lg font-semibold wrap-anywhere">
            {name}
          </h2>
          <p className="mt-1 text-slate-400">
            {formatLocalDay(start)} · {start.slice(11, 13)}:00–{start.slice(11, 13)}:59 Newfoundland time
          </p>
        </div>
        <button className="archive-link -my-2 min-h-11" ref={closeButton} onClick={close}>
          Close
        </button>
      </header>
      {current ? (
        <figure>
          <Capture key={current.id} item={current} name={name} token={key} reject={reject} />
          <figcaption className="flex flex-wrap items-center justify-between gap-3 p-4 tabular-nums sm:px-5">
            <div aria-live="polite">
              <time className="text-lg font-semibold" dateTime={current.captured_at}>
                {current.captured_at.slice(11, 19)}
              </time>
              <p className="text-slate-400">
                {index + 1} of {images.length}
              </p>
            </div>
            <label className="flex items-center gap-2 text-slate-300">
              Minute
              <select
                className="viewer-control"
                value={minute(current)}
                onChange={(event) => setIndex(images.findIndex((item) => minute(item) === event.target.value))}
              >
                {images.map((item, i) =>
                  i && minute(images[i - 1]) === minute(item) ? null : <option key={item.id}>{minute(item)}</option>,
                )}
              </select>
            </label>
            <div className="flex grow gap-2 sm:grow-0">
              <button className="viewer-control flex-1" disabled={!index} onClick={() => step(-1)}>
                Previous
              </button>
              <button className="viewer-control flex-1" disabled={index === images.length - 1} onClick={() => step(1)}>
                Next
              </button>
            </div>
          </figcaption>
        </figure>
      ) : empty ? (
        <div className="px-5 pb-5" role="status">
          <p>{empty}</p>
          <button className="archive-link min-h-11" onClick={backToHour}>
            Back to hourly coverage
          </button>
        </div>
      ) : key ? (
        <div className="px-5 pb-5" role="status">
          {error ? (
            <>
              {error}{' '}
              <button
                className="archive-link"
                onClick={() => {
                  setError('');
                  setAttempt(attempt + 1);
                }}
              >
                Try again
              </button>
            </>
          ) : (
            'Loading captures…'
          )}
        </div>
      ) : (
        <form
          className="px-5 pb-5"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            const input = event.currentTarget.querySelector('input')!;
            const value = input.value.trim().replace(/^Bearer\s+/i, '');
            if (!value || key) return;
            input.value = '';
            setToken(value);
          }}
        >
          <p id="key-help" className="mb-4 text-slate-300">
            Archived images aren’t currently available to the public. Enter your API key to view{' '}
            {target.length === 5 ? `captures at ${target}` : 'them'}.
          </p>
          <label className="font-semibold">
            API key
            <input
              type="password"
              required
              pattern=".*\S.*"
              ref={(input) => {
                if (input) input.autofocus = true;
              }}
              autoFocus
              autoComplete="off"
              aria-describedby="key-help key-retention"
              className="viewer-control mt-2 block w-full text-base font-normal"
            />
          </label>
          <p id="key-retention" className="mt-2 text-xs leading-5 text-slate-400">
            This tab remembers your key until it expires, you reload, or you select Forget key.
          </p>
          {message && (
            <p className="mt-3 text-orange-300" role="alert">
              {message}
            </p>
          )}
          <button className="mt-5 min-h-11 w-full rounded-lg bg-sky-300 font-semibold text-slate-950 hover:bg-sky-200 disabled:opacity-70">
            View captures
          </button>
        </form>
      )}
    </>
  );
}

function Capture({
  item,
  name,
  token,
  reject,
}: {
  item: ImageSummary;
  name: string;
  token: string;
  reject: (status: number) => void;
}) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let url: string;
    getImage({ ...requestOptions(token, signal), path: { image_id: item.id }, parseAs: 'blob' })
      .then(({ data, response }) => {
        if (signal.aborted) return;
        if (response?.status === 401 || response?.status === 403) return reject(response.status);
        if (!data) throw new Error();
        url = URL.createObjectURL(data);
        setSrc(url);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [item.id, token, reject, attempt]);
  return (
    <div className="grid aspect-video max-h-[60dvh] w-full place-items-center bg-slate-950">
      {failed ? (
        <p role="alert">
          Couldn’t load this capture.{' '}
          <button
            className="archive-link"
            onClick={() => {
              setFailed(false);
              setSrc('');
              setAttempt(attempt + 1);
            }}
          >
            Try again
          </button>
        </p>
      ) : src ? (
        <img
          className="h-full max-h-[60dvh] w-full object-contain"
          src={src}
          alt={name + ' at ' + item.captured_at.slice(11, 19)}
          onError={() => setFailed(true)}
        />
      ) : (
        <p role="status">Loading image…</p>
      )}
    </div>
  );
}
