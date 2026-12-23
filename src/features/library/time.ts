import type { IntlShape } from "react-intl";

/** A time in a recording as a player writes it, "4:05" or "1:02:03", in the interface's digits. */
export function clock(intl: IntlShape, seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const two = (value: number) =>
    intl.formatNumber(value, { minimumIntegerDigits: 2, useGrouping: false });
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = two(whole % 60);
  return hours === 0
    ? `${intl.formatNumber(minutes)}:${rest}`
    : `${intl.formatNumber(hours, { useGrouping: false })}:${two(minutes)}:${rest}`;
}

/** Whether a file is a recording, which is played rather than opened. */
export function isRecording(mime: string | null): boolean {
  return mime !== null && /^(?:audio|video)\//u.test(mime);
}
