/**
 * The field's motion as pure functions, kept apart from the page so they can be tested: a critically
 * damped spring for the pointer's pull and place, the arrival's easing, and durations read from tokens.
 */

/** A value moving toward a target, with the speed it has. */
export interface Spring {
  value: number;
  velocity: number;
}

/** Below this, a spring and its target count as one, and it has stopped. */
const AT_REST = 1e-3;

/**
 * One step of a critically damped spring (no overshoot): `omega` sets how quickly it closes on its
 * target. Long steps are taken in pieces, so a slow frame never throws the value past its target.
 */
export function stepSpring(spring: Spring, target: number, omega: number, seconds: number): void {
  let left = Math.max(seconds, 0);
  while (left > 0) {
    const dt = Math.min(left, 1 / 120);
    const acceleration = omega * omega * (target - spring.value) - 2 * omega * spring.velocity;
    spring.velocity += acceleration * dt;
    spring.value += spring.velocity * dt;
    left -= dt;
  }
}

/** Whether a spring has come to rest on its target (scaled by `unit`, the value's own size). */
export function springAtRest(spring: Spring, target: number, unit = 1): boolean {
  return (
    Math.abs(target - spring.value) < AT_REST * unit && Math.abs(spring.velocity) < AT_REST * unit
  );
}

/**
 * The arrival's progress at `t` (0 to 1): quick at first and settling into place, like a ring spreading
 * on still water.
 */
export function easeArrival(t: number): number {
  const clamped = Math.min(Math.max(t, 0), 1);
  return 1 - (1 - clamped) ** 3;
}

/**
 * A duration token's value in milliseconds: `1800ms` or `1.8s`. Anything else is `fallback`, so a token
 * that is missing or malformed never stalls the page.
 */
export function durationMs(value: string, fallback: number): number {
  const match = /^\s*(\d*\.?\d+)\s*(ms|s)\s*$/i.exec(value);
  if (match === null) return fallback;
  const amount = Number(match[1]);
  return match[2]?.toLowerCase() === "s" ? amount * 1000 : amount;
}
