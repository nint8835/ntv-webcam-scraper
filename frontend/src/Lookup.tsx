import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import type { CameraSummary } from './api';
import { pad, type groupCameras } from './coverage';

type Props = {
  groups: ReturnType<typeof groupCameras>;
  camera?: CameraSummary;
  date?: string;
  hour?: number;
};

export function Lookup({ groups, camera, date = '', hour }: Props) {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(date);
  const [selectedHour, setSelectedHour] = useState(hour?.toString() ?? '');
  function showCoverage(slug: string) {
    const [year, month, day] = selectedDate.split('-');
    void navigate({
      to: '/cameras/$camera/$year/$month',
      resetScroll: false,
      params: { camera: slug, year, month },
      search: { day: Number(day), hour: selectedHour === '' ? undefined : Number(selectedHour) },
    });
  }
  const options = (cameras: CameraSummary[]) =>
    cameras.map((item) => (
      <option key={item.camera} value={item.camera}>
        {item.display_name}
      </option>
    ));
  return (
    <form
      className="lookup"
      aria-label="Find coverage"
      onSubmit={(event) => {
        event.preventDefault();
        if (camera && selectedDate) showCoverage(camera.camera);
      }}
    >
      <label>
        Camera
        <select
          value={camera?.camera ?? ''}
          onChange={(event) => {
            const slug = event.target.value;
            if (slug && selectedDate) return showCoverage(slug);
            setSelectedDate('');
            setSelectedHour('');
            void navigate({ to: '/', search: slug ? { camera: slug } : {}, resetScroll: false });
          }}
        >
          <option value="">All cameras</option>
          {groups.active.length > 0 && <optgroup label="Active cameras">{options(groups.active)}</optgroup>}
          {groups.historical.length > 0 && <optgroup label="Historical cameras">{options(groups.historical)}</optgroup>}
        </select>
      </label>
      {camera && (
        <>
          <label>
            Date
            <input
              type="date"
              required
              min="0001-01-01"
              max="9998-12-31"
              value={selectedDate}
              onChange={(event) => {
                setSelectedDate(event.target.value);
                if (!event.target.value) setSelectedHour('');
              }}
            />
          </label>
          <label>
            Hour · Newfoundland
            <select
              disabled={!selectedDate}
              value={selectedHour}
              onChange={(event) => setSelectedHour(event.target.value)}
            >
              <option value="">All hours</option>
              {Array.from({ length: 24 }, (_, i) => (
                <option key={i} value={i}>
                  {pad(i)}:00
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-3">
            {selectedDate && (
              <button
                type="button"
                className="archive-link min-h-11"
                onClick={() => {
                  setSelectedDate('');
                  setSelectedHour('');
                  if (date) void navigate({ to: '/', search: { camera: camera.camera } });
                }}
              >
                Clear date
              </button>
            )}
            <button
              disabled={!selectedDate}
              className="min-h-11 grow rounded-lg bg-sky-300 px-5 font-semibold text-slate-950 enabled:cursor-pointer enabled:hover:bg-sky-200 disabled:opacity-50"
            >
              Show coverage
            </button>
          </div>
        </>
      )}
    </form>
  );
}
