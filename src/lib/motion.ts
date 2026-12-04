import type { Transition, Variants } from 'motion/react';

export const EASINGS = {
  outExpo: [0.23, 1, 0.32, 1] as const,
  inOutStrong: [0.77, 0, 0.175, 1] as const,
  drawer: [0.32, 0.72, 0, 1] as const,
};

export const DURATIONS = {
  press: 0.1,
  icon: 0.15,
  hover: 0.2,
  popup: 0.22,
  glass: 0.28,
  page: 0.28,
  shared: 0.42,
  heroCrossfade: 0.7,
} as const;

export const SPRINGS = {
  snappy: { type: 'spring', duration: 0.3, bounce: 0 } satisfies Transition,
  tabIndicator: { type: 'spring', duration: 0.38, bounce: 0.14 } satisfies Transition,
  sheet: { type: 'spring', duration: 0.42, bounce: 0.12 } satisfies Transition,
  sharedArtwork: { type: 'spring', duration: 0.45, bounce: 0.08 } satisfies Transition,
  control: { type: 'spring', duration: 0.26, bounce: 0.15 } satisfies Transition,
} as const;

export const PAGE_VARIANTS: Variants = {
  initial: { opacity: 0, transform: 'translateY(8px)' },
  animate: {
    opacity: 1,
    transform: 'translateY(0px)',
    transition: { duration: DURATIONS.page, ease: EASINGS.outExpo },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.08, ease: EASINGS.outExpo },
  },
};

export const POPUP_VARIANTS: Variants = {
  initial: { opacity: 0, transform: 'scale(0.95) translateY(6px)' },
  animate: {
    opacity: 1,
    transform: 'scale(1) translateY(0px)',
    transition: { duration: DURATIONS.popup, ease: EASINGS.outExpo },
  },
  exit: {
    opacity: 0,
    transform: 'scale(0.96) translateY(4px)',
    transition: { duration: 0.16, ease: EASINGS.outExpo },
  },
};

export const HERO_TINTS: Record<string, string> = {
  dune: '186, 134, 88',
  interstellar: '112, 152, 198',
  bladerunner: '196, 88, 162',
};
