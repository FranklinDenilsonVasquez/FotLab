import { describe, expect, it } from "vitest";
import { STAT_BADGES, getPlayerBadges } from "./statBadges";

describe("getPlayerBadges", () => {
  it("returns no badges for a player with nothing notable", () => {
    expect(getPlayerBadges(undefined)).toEqual([]);
    expect(getPlayerBadges({ stats: {} })).toEqual([]);
  });

  it("returns one badge per count, touchdowns before interceptions", () => {
    const badges = getPlayerBadges({
      stats: {
        rushing: { rushing_touchdowns: 2 },
        interception: { total_interceptions: 1 },
      },
    });
    expect(badges.map((b) => b.label)).toEqual([
      "Touchdown",
      "Touchdown",
      "Interception",
    ]);
  });

  it("adds a red thrown-interception badge for a QB pick", () => {
    const badges = getPlayerBadges({
      stats: { passing: { passing_interceptions: 2 } },
    });
    expect(badges.map((b) => b.label)).toEqual([
      "Interception Thrown",
      "Interception Thrown",
    ]);
    expect(badges[0].color).toBe("#dc2626");
  });

  it("keeps a QB's thrown and a defender's interceptions separate", () => {
    const badges = getPlayerBadges({
      stats: {
        interception: { total_interceptions: 1 },
        passing: { passing_interceptions: 1 },
      },
    });
    expect(badges.map((b) => b.label)).toEqual([
      "Interception",
      "Interception Thrown",
    ]);
  });

  it("puts touchdowns on the left and interceptions on the right", () => {
    const badges = getPlayerBadges({
      stats: {
        rushing: { rushing_touchdowns: 1 },
        interception: { total_interceptions: 1 },
        passing: { passing_interceptions: 1 },
      },
    });
    expect(badges.map((b) => [b.label, b.side])).toEqual([
      ["Touchdown", "left"],
      ["Interception", "right"],
      ["Interception Thrown", "right"],
    ]);
  });

  it("gives every badge a unique key and an icon component", () => {
    const badges = getPlayerBadges({
      stats: { interception: { total_interceptions: 3 } },
    });
    expect(new Set(badges.map((b) => b.key)).size).toBe(3);
    badges.forEach((b) => expect(b.Icon).toBeTruthy());
  });

  it("has an icon configured for every badge type", () => {
    STAT_BADGES.forEach((badge) => expect(badge.icon).toBeTruthy());
  });
});
