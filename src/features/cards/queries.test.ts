import { QueryObserver } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createQueryClient } from "../../lib/api";
import { refreshCards } from "./queries";

describe("reading the cards again", () => {
  it("drops a deck no screen shows, so no session starts from an old one, and rereads one that is shown", async () => {
    const queryClient = createQueryClient();
    let reads = 0;
    const missed = ["cards", "missed", null];
    const shown = ["cards", "sets"];
    queryClient.setQueryData(missed, { cards: ["removed"], total: 1 });
    queryClient.setQueryData(["me"], { role: "student" });
    const stop = new QueryObserver(queryClient, {
      queryKey: shown,
      queryFn: () => ++reads,
    }).subscribe(() => undefined);
    await queryClient.refetchQueries({ queryKey: shown });
    const before = reads;

    await refreshCards(queryClient);

    expect(queryClient.getQueryData(missed)).toBeUndefined();
    expect(queryClient.getQueryData(shown)).toBe(before + 1);
    expect(queryClient.getQueryData(["me"])).toEqual({ role: "student" });
    stop();
  });
});
