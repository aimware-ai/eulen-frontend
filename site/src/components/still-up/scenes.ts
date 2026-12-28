import { later } from "./later";

/*
 * The scenes after the hero: all here for the pre-rendered page, and in the browser each when the visitor
 * nears it (later.tsx).
 */
const all = import.meta.env.SSR ? await import("./all-scenes") : undefined;

export const Show = later(".up-show", all?.Show, async () => (await import("./Show")).Show);
export const Draft = later(".up-draft", all?.Draft, async () => (await import("./Draft")).Draft);
export const Think = later(".up-think", all?.Think, async () => (await import("./Think")).Think);
export const Research = later(
  ".up-research",
  all?.Research,
  async () => (await import("./Research")).Research,
);
export const Library = later(
  ".up-library",
  all?.Library,
  async () => (await import("./Library")).Library,
);
export const Groups = later(
  ".up-groups",
  all?.Groups,
  async () => (await import("./Groups")).Groups,
);
export const Quiz = later(".up-quiz", all?.Quiz, async () => (await import("./Quiz")).Quiz);
export const Council = later(
  ".up-council",
  all?.Council,
  async () => (await import("./Council")).Council,
);
export const Watch = later(".up-watch", all?.Watch, async () => (await import("./Watch")).Watch);
export const Plans = later(".up-plans", all?.Plans, async () => (await import("./Plans")).Plans);
export const Memory = later(
  ".up-memory",
  all?.Memory,
  async () => (await import("./Memory")).Memory,
);
export const No = later(".up-no", all?.No, async () => (await import("./No")).No);
export const Bed = later(".up-bed", all?.Bed, async () => (await import("./Bed")).Bed);
export const SiteFooter = later(
  ".site-footer",
  all?.SiteFooter,
  async () => (await import("../site-footer/SiteFooter")).SiteFooter,
);
