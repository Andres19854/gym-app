import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { RestTimerProvider } from '../features/workout/RestTimerProvider';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

export function renderAt(path: string, routes: Record<string, ReactElement>) {
  const user = userEvent.setup();
  const utils = render(
    <MemoryRouter initialEntries={[path]}>
      <RestTimerProvider>
        <Routes>
          {Object.entries(routes).map(([p, element]) => (
            <Route key={p} path={p} element={element} />
          ))}
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </RestTimerProvider>
    </MemoryRouter>,
  );
  return { user, ...utils };
}
