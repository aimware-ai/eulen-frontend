import type { ReactNode } from "react";
import { cssVariables } from "../../../src/lib/layout/css-variables";
import { useT } from "../lib/t";
import { MARK, marksPath, planHall } from "./hall";
import "./seat-hall.css";

export interface SeatHallProps {
  /** Seats there are now. */
  seats: number;
  /** How many of them someone has taken. */
  taken: number;
  /** Seats being written, not there yet: drawn behind the rest in Eulen's color. */
  planned?: number;
  /** The most marks before one stands for several seats. */
  most?: number;
  /** Nobody can take a seat here now. */
  lapsed?: boolean;
  /** What stands at the front: Eulen, on the page the hall is the subject of. */
  children?: ReactNode;
}

/**
 * The hall is a picture of numbers the page says in words, so it is hidden from assistive technology.
 * Taken seats are filled and open ones are rings: never told apart by color alone.
 */
export function SeatHall({
  seats,
  taken,
  planned = 0,
  most = 320,
  lapsed = false,
  children,
}: SeatHallProps) {
  const t = useT();
  const { places, each, width, height, front } = planHall(seats + planned, most);
  // One seat taken shows as one mark, and a hall shows as full only when it is.
  const filled =
    taken === seats
      ? Math.ceil(seats / each)
      : Math.min(Math.ceil(taken / each), Math.ceil(seats / each) - 1);
  const there = Math.ceil(seats / each);
  return (
    <figure className="admin-hall" data-lapsed={lapsed ? "" : undefined}>
      <div className="admin-hall-room" aria-hidden="true">
        <svg viewBox={`${-width / 2} ${-height} ${width} ${height}`}>
          <path className="admin-hall-taken" d={marksPath(places.slice(0, filled), MARK)} />
          <path
            className="admin-hall-open"
            d={marksPath(places.slice(filled, there), MARK - 0.04)}
          />
          <path className="admin-hall-planned" d={marksPath(places.slice(there), MARK)} />
        </svg>
        {children === undefined ? null : (
          <div className="admin-hall-front" style={cssVariables({ "--hall-front": front / width })}>
            {children}
          </div>
        )}
      </div>
      {each > 1 && children !== undefined ? (
        <figcaption>{t("hall.each", { count: each })}</figcaption>
      ) : null}
    </figure>
  );
}
