import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render } from '@testing-library/react';
import AppScreen from '../screens/AppScreen';
import PortalScreen from '../screens/PortalScreen';
import { playShot } from '../screens/shot';
import { playPortal } from '../screens/portal';
import { APP_SHOTS, PORTAL_SHOTS } from '../config';

// A timeline stand-in that records what was added to it.
function fakeTimeline() {
  const calls = [];
  const tl = {};
  ['to', 'fromTo'].forEach((method) => {
    tl[method] = vi.fn((...args) => { calls.push({ method, args }); return tl; });
  });
  tl.calls = calls;
  return tl;
}

const mount = (Screen, props) => render(<Screen {...props} />).container.firstChild;

describe('the app screens (real captures of the driver app)', () => {
  it('shows each capture as a picture that fills the phone, with a description of what it is', () => {
    APP_SHOTS.forEach((shot, i) => {
      const root = mount(AppScreen, { shot: i });
      const img = root.querySelector('img[data-app-shot]');

      expect(img).toHaveAttribute('src', shot.src);
      expect(img.alt).toBe(shot.alt);
      expect(img.alt.length).toBeGreaterThan(20);
      expect(img).toHaveAttribute('draggable', 'false');
      expect(root.querySelector('[class*="top-[26px]"]')).not.toBeNull(); // sits below the camera notch
      expect(root.style.backgroundColor).not.toBe(''); // the strip above it takes the picture's own colour
    });
  });

  it('has three captures: the home screen, the profile with the enrollment key, and the riders', () => {
    expect(APP_SHOTS.map((s) => s.key)).toEqual(['home', 'profile', 'riders']);
    APP_SHOTS.forEach((s) => expect(s.src).toMatch(/^\/landing\/app-[a-z]+\.webp$/));
  });

  it('pushes the picture in a very little while its chapter plays, so the bottom bar stays in view', () => {
    const root = mount(AppScreen, { shot: 1 });
    const tl = fakeTimeline();
    playShot(tl, root, 1.2, 0.6);

    const [target, from, to] = tl.calls[0].args;
    expect(target).toBe(root.querySelector('[data-app-shot]'));
    expect(from.scale).toBe(1);
    expect(to.scale).toBeGreaterThan(1);
    expect(to.scale).toBeLessThanOrEqual(1.03);
    expect(to.duration).toBe(0.6);
    expect(tl.calls[0].args[3]).toBe(1.2);
  });

  it('does nothing for a screen that has no picture', () => {
    const tl = fakeTimeline();
    playShot(tl, document.createElement('div'), 0, 1);
    expect(tl.calls).toHaveLength(0);
  });
});

describe('the manager portal', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('cycles the pages on its own by default', () => {
    vi.useFakeTimers();
    const { container } = render(<PortalScreen />);
    const visible = () => Array.from(container.querySelectorAll('img')).findIndex((img) => img.className.includes('opacity-100'));

    expect(visible()).toBe(0);
    act(() => { vi.advanceTimersByTime(3700); });
    expect(visible()).toBe(1);
  });

  it('holds still when the film is playing it, with a toast waiting to be shown', () => {
    vi.useFakeTimers();
    const { container } = render(<PortalScreen scrubbed />);
    const classes = () => Array.from(container.querySelectorAll('img')).map((img) => img.className);
    const before = classes();

    act(() => { vi.advanceTimersByTime(20000); });

    expect(classes()).toEqual(before);
    expect(container.querySelector('[data-toast]')).toHaveTextContent(/join request approved/i);
    expect(container.querySelector('[data-toast]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('has no toast when it is not being played by the film', () => {
    const { container } = render(<PortalScreen />);
    expect(container.querySelector('[data-toast]')).toBeNull();
  });

  it('fades each page in over the last, one slice of the chapter apart, and ends on the toast', () => {
    const { container } = render(<PortalScreen scrubbed />);
    const root = container.firstChild;
    const tl = fakeTimeline();

    playPortal(tl, root, 3, 1);

    const shots = Array.from(root.querySelectorAll('[data-shot]'));
    const fades = shots.slice(1).map((shot) => tl.calls.find((c) => c.args[0] === shot));
    expect(fades).toHaveLength(PORTAL_SHOTS.length - 1);
    const starts = fades.map((c) => c.args[3]);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
    expect(new Set(starts).size).toBe(starts.length);

    const toast = tl.calls.find((c) => c.args[0] === root.querySelector('[data-toast]'));
    expect(toast.args[3]).toBeGreaterThan(starts.at(-1));
  });
});
