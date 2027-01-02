import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { CrowdLevelInfo } from '../src/components/CrowdLevelInfo';
import { SmartShiftCard } from '../src/components/SmartShiftCard';

function setup(t: TestContext, element: React.ReactElement = React.createElement(CrowdLevelInfo)) {
  const dom = new JSDOM('<div id="root"></div><button id="outside" type="button">outside</button>', {
    url: 'https://example.org',
  });
  const { document } = dom.window;
  const globals = globalThis as unknown as Record<string, unknown>;
  const previous = new Map<string, PropertyDescriptor | undefined>();
  for (const [key, value] of Object.entries({
    window: dom.window,
    document,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    previous.set(key, Object.getOwnPropertyDescriptor(globals, key));
    Object.defineProperty(globals, key, { configurable: true, value });
  }
  const root = createRoot(document.getElementById('root')!);
  t.after(() => {
    act(() => root.unmount());
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globals, key, descriptor);
      else delete globals[key];
    }
    dom.window.close();
  });
  act(() => root.render(element));

  const trigger = () =>
    document.querySelector<HTMLButtonElement>(
      'button[aria-label="Crowd level legend and methodology"]',
    )!;
  const dialog = () => document.querySelector('[role="dialog"]');
  const fire = (target: Element, event: Event) => act(() => target.dispatchEvent(event));
  return { dom, document, trigger, dialog, fire };
}

test('legend explains every level and the real methodology, with no invented inputs', (t) => {
  const { trigger, dialog } = setup(t);
  assert.equal(trigger().getAttribute('aria-expanded'), 'false');
  assert.equal(dialog(), null);

  act(() => trigger().focus());
  assert.equal(trigger().getAttribute('aria-expanded'), 'true');
  const text = dialog()!.textContent ?? '';
  for (const expected of [
    'Crowd level legend & methodology',
    'not live crowd data',
    'no live sensor feed',
    'no Critical crowd level',
    'Low',
    'Off-peak departure window',
    'Moderate',
    'weekend peak-direction',
    'unparsable departure time',
    'High',
    '08:00–11:00 IST',
    '17:30–21:00 IST',
    'same Central, Western, or Harbour corridor',
    'does not change the level',
    'do not add a penalty to this badge',
  ]) {
    assert.ok(text.includes(expected), `missing: ${expected}`);
  }
  // Dark glassmorphism styling from the acceptance criteria.
  assert.match(dialog()!.className, /bg-slate-950\/85/);
  assert.match(dialog()!.className, /backdrop-blur-xl/);
  assert.match(dialog()!.className, /border-white\/15/);
});

test('Escape closes, stays closed while focused, and refocus after blur reopens', (t) => {
  const { dom, document, trigger, dialog, fire } = setup(t);
  act(() => trigger().focus());
  assert.ok(dialog());

  fire(trigger(), new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(dialog(), null);
  assert.equal(trigger().getAttribute('aria-expanded'), 'false');
  assert.equal(document.activeElement, trigger());

  act(() => document.getElementById('outside')!.focus());
  act(() => trigger().focus());
  assert.ok(dialog(), 'focus after blur should reopen');
});

test('a mouse press opens on focus and its click does not toggle it shut', (t) => {
  const { dom, trigger, dialog, fire } = setup(t);
  // Browser order for a mouse click on an unfocused button.
  fire(trigger(), new dom.window.MouseEvent('pointerdown', { bubbles: true }));
  act(() => trigger().focus());
  fire(trigger(), new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
  assert.ok(dialog(), 'first mouse click should leave the popover open');

  // A second, deliberate click closes it.
  fire(trigger(), new dom.window.MouseEvent('pointerdown', { bubbles: true }));
  fire(trigger(), new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
  assert.equal(dialog(), null);
});

test('Enter toggles the popover closed and open again', (t) => {
  const { trigger, dialog } = setup(t);
  act(() => trigger().focus());
  assert.ok(dialog());
  // Keyboard activation of a button fires click with detail 0.
  act(() => trigger().click());
  assert.equal(dialog(), null);
  act(() => trigger().click());
  assert.ok(dialog());
});

test('outside pointer press and the close button both dismiss the popover', (t) => {
  const { dom, document, trigger, dialog, fire } = setup(t);
  act(() => trigger().focus());
  assert.ok(dialog());
  fire(
    document.getElementById('outside')!,
    new dom.window.MouseEvent('pointerdown', { bubbles: true }),
  );
  assert.equal(dialog(), null);

  act(() => document.getElementById('outside')!.focus());
  act(() => trigger().focus());
  assert.ok(dialog());
  const closeButton = document.querySelector<HTMLButtonElement>(
    'button[aria-label="Close crowd level legend"]',
  )!;
  act(() => closeButton.click());
  assert.equal(dialog(), null);
  assert.equal(document.activeElement, trigger(), 'focus returns to the trigger');
});

test('the smart shift estimated crowd label carries the same info popover', (t) => {
  const { trigger, dialog } = setup(
    t,
    React.createElement(SmartShiftCard, {
      travelTime: '08:45 AM',
      suggestion: {
        offsetMinutes: -30,
        departureTime: '08:15 AM',
        from: 'High',
        to: 'Moderate',
      },
      onShift: () => {},
    }),
  );
  assert.ok(trigger(), 'info button next to estimated crowd label');
  act(() => trigger().focus());
  assert.ok(dialog());
});
