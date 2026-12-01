'use client';

import Image, { type ImageProps } from 'next/image';
import { useSyncExternalStore } from 'react';

/** Grace period after `load` before below-the-fold images start downloading. */
const AFTER_LOAD_MS = 1500;

/** Real input only. Not `scroll`: the page fires programmatic scroll events while loading. */
const INPUT_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

let settled = false;
let armed = false;
const listeners = new Set<() => void>();

function settle() {
  if (settled) return;
  settled = true;
  INPUT_EVENTS.forEach((e) => window.removeEventListener(e, settle));
  listeners.forEach((fn) => fn());
}

/** Starts the triggers once per page, on the first subscriber. */
function arm() {
  if (armed) return;
  armed = true;
  INPUT_EVENTS.forEach((e) => window.addEventListener(e, settle, { once: true, passive: true }));
  const afterLoad = () => window.setTimeout(settle, AFTER_LOAD_MS);
  if (document.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad, { once: true });
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  arm();
  return () => {
    listeners.delete(onChange);
  };
}

/**
 * True once the page has settled: the first wheel / touch / pointer / key input,
 * or {@link AFTER_LOAD_MS} after `load`, whichever comes first. Shared by every
 * caller, so all deferred images start together. Server and hydration render
 * read `false`, so the first client render always matches the server HTML.
 */
export function usePageSettled() {
  return useSyncExternalStore(
    subscribe,
    () => settled,
    () => false,
  );
}

/**
 * `next/image` for below-the-fold pictures that must not compete with the
 * hero for bandwidth on first load. Renders nothing until the page settles;
 * the parent box must reserve the space (aspect-ratio or fixed size), so
 * nothing shifts when the image appears.
 */
export function DeferredImage(props: ImageProps) {
  const ready = usePageSettled();
  if (!ready) return null;

  const isContain =
    props.fill &&
    typeof props.className === 'string' &&
    props.className.split(/\s+/).includes('object-contain');

  const mergedStyle = isContain
    ? { objectFit: 'contain' as const, ...props.style }
    : props.style;

  // vinext's Image shim passes width=0 when fill+loader are combined and omits srcSet;
  // provide the static WebP srcSet directly so desktop screens get crisp 1080w/1800w assets.
  const srcSet =
    props.loader && typeof props.src === 'string' && props.src.endsWith('.webp')
      ? `${props.loader({ src: props.src, width: 640 })} 640w, ${props.loader({ src: props.src, width: 1080 })} 1080w, ${props.loader({ src: props.src, width: 1800 })} 1800w`
      : undefined;

  // eslint-disable-next-line jsx-a11y/alt-text -- alt is passed through in props
  return <Image {...props} style={mergedStyle} {...(srcSet ? { srcSet } : {})} />;
}
