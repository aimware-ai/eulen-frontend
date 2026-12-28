import { useEffect, useState } from "react";
import type { Pose } from "../../../../src/components/eulen-character/states";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import { EyeRig } from "./rig";

/** A pair of eyes for a scene to direct, following the visitor's motion setting. */
export function useEyes(pose?: Partial<Pose>): EyeRig {
  const [rig] = useState(() => new EyeRig(pose));
  const reduced = useReducedMotion();
  useEffect(() => rig.setMotion(reduced), [rig, reduced]);
  return rig;
}
