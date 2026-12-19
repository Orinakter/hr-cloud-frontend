import type { Transition, Variants } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as [number, number, number, number];

export const transitions = {
  fast: { duration: 0.16, ease: EASE },
  base: { duration: 0.22, ease: EASE },
  slow: { duration: 0.32, ease: EASE },
  spring: { type: "spring", stiffness: 420, damping: 34, mass: 0.7 },
} satisfies Record<string, Transition>;

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: transitions.base },
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: transitions.slow },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.97 },
  visible: { opacity: 1, scale: 1, transition: transitions.base },
};

export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.04,
    },
  },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: transitions.slow },
};

export const pageTransition: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.26, ease: EASE } },
};

export const viewportOnce = { once: true, amount: 0.2 } as const;
