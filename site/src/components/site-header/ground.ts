/*
 * The ground a floating part of the site stands on, read from what is drawn under it, so it follows every
 * section without any section having to say what it is.
 */

/** Below this relative luminance a ground is dark, and what stands on it takes Ivory. */
const DARK_GROUND = 0.18;

export function isDark(light: number): boolean {
  return light < DARK_GROUND;
}

/** The relative luminance of an `rgb()` or `rgba()` color; `null` for another form or a see-through one. */
export function luminance(color: string): number | null {
  const inside = /^rgba?\(([^)]+)\)$/.exec(color)?.[1];
  if (inside === undefined) return null;
  const parts = inside
    .split(/[\s,/]+/)
    .filter((part) => part !== "")
    .map(Number);
  if (parts.length < 3 || parts.some(Number.isNaN) || (parts[3] ?? 1) < 0.5) return null;
  const linear = parts.slice(0, 3).map((value) => {
    const channel = value / 255;
    return channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

export interface Ground {
  color: string;
  dark: boolean;
}

/**
 * What `part` stands on: the color of the first thing under its middle that is large enough to be a ground
 * and not a word or a button on one, whether painted (`background-color`) or drawn (`fill`).
 */
export function groundUnder(part: HTMLElement): Ground | null {
  const box = part.getBoundingClientRect();
  const under = document.elementsFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  for (const element of under) {
    if (part.contains(element)) continue;
    const { width, height } = element.getBoundingClientRect();
    if (width < box.width * 1.5 || height < box.height * 1.5) continue;
    const style = getComputedStyle(element);
    const color = element instanceof SVGGeometryElement ? style.fill : style.backgroundColor;
    const light = luminance(color);
    if (light !== null) return { color, dark: isDark(light) };
  }
  return null;
}
