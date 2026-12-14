import { afterEach, describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BarChart } from './BarChart';

/**
 * The split chart block stacks at narrow CONTAINER widths (#3511). The
 * @container rule only matches against a real laid-out ancestor, so this reads
 * getComputedStyle on a mounted block inside a host of a known pixel width.
 * The 640px threshold is the one named in Chart.mdx.
 */

let host: HTMLDivElement;
let root: Root;

async function mount(width: number) {
  host = document.createElement('div');
  host.style.width = `${width}px`;
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      React.createElement(BarChart, {
        title: 'Hours',
        data: [{ service: 'Design', hours: 4 }],
        categoryKey: 'service',
        series: [{ key: 'hours', label: 'Hours' }],
        arrangement: 'split',
        aside: 'Side',
      }),
    );
  });
  return host.querySelector('.bds-chart__split') as HTMLElement;
}

const tracks = (el: HTMLElement) => getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length;

afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  host?.remove();
});

describe('split chart block steps with container width (#3511)', () => {
  it.each([
    [900, 2],
    [640, 2],
    [639, 1],
    [320, 1],
  ])('a %ipx block has %i column(s)', async (width, expected) => {
    expect(tracks(await mount(width))).toBe(expected);
  });
});
