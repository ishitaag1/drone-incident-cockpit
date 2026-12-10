import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SafeMap } from './SafeMap';

afterEach(cleanup);

/** Stand-in for the map: the real one needs WebGL. */
const FakeMap = () => <div data-testid="fake-map">map</div>;

describe('SafeMap', () => {
  it('when the map fails to load, the rest of the page stays and a retry loads it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the caught error
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let calls = 0;
    const loader = vi.fn(() => (++calls === 1 ? Promise.reject(new TypeError('Failed to fetch dynamically imported module')) : Promise.resolve({ default: FakeMap })));

    render(
      <div>
        <h1>Incident header</h1>
        <SafeMap loader={loader} />
        <p>Chat panel</p>
      </div>,
    );

    expect(await screen.findByTestId('map-load-error')).toHaveTextContent('could not be loaded');
    expect(screen.getByText('Incident header')).toBeInTheDocument();
    expect(screen.getByText('Chat panel')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('map-load-retry'));
    expect(await screen.findByTestId('fake-map')).toBeInTheDocument();
    expect(screen.queryByTestId('map-load-error')).toBeNull();
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('a map that crashes while drawing is contained too', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const Broken = () => {
      throw new Error('DeveloperError');
    };
    render(
      <div>
        <SafeMap loader={() => Promise.resolve({ default: Broken })} />
        <p>Drone list</p>
      </div>,
    );
    expect(await screen.findByTestId('map-load-error')).toBeInTheDocument();
    expect(screen.getByText('Drone list')).toBeInTheDocument();
  });
});
