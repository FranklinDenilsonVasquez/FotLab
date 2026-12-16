import { describe, expect, it } from "vitest";
import { getTouchdownCount, hasTouchdown } from "./hasTouchdown";

describe("getTouchdownCount", () => {
  it("is 0 for no player or no stats", () => {
    expect(getTouchdownCount(undefined)).toBe(0);
    expect(getTouchdownCount({ stats: null })).toBe(0);
    expect(getTouchdownCount({ stats: {} })).toBe(0);
  });

  it("is 0 when every touchdown stat is zero or missing", () => {
    expect(
      getTouchdownCount({
        stats: {
          passing: { passing_touch_downs: 0, passing_yards: 300 },
          rushing: { rushing_touchdowns: null },
          punting: { touchbacks: 2 },
        },
      }),
    ).toBe(0);
  });

  it("counts a single touchdown of each main kind", () => {
    expect(getTouchdownCount({ stats: { passing: { passing_touch_downs: 1 } } })).toBe(1);
    expect(getTouchdownCount({ stats: { rushing: { rushing_touchdowns: 1 } } })).toBe(1);
    expect(getTouchdownCount({ stats: { receiving: { receiving_touchdowns: 1 } } })).toBe(1);
  });

  it("adds different kinds together (QB passing + rushing)", () => {
    expect(
      getTouchdownCount({
        stats: {
          passing: { passing_touch_downs: 3 },
          rushing: { rushing_touchdowns: 2 },
        },
      }),
    ).toBe(5);
  });

  it("does not double count the same touchdown reported in two fields", () => {
    expect(
      getTouchdownCount({
        stats: {
          defense: { interceptions_for_tds: 1 },
          interception: { intercepted_touch_downs: 1 },
        },
      }),
    ).toBe(1);
    expect(
      getTouchdownCount({
        stats: {
          rushing: { kick_return_touchdowns: 1 },
          kick_returns: { kick_return_td: 1 },
        },
      }),
    ).toBe(1);
  });

  it("counts defensive and return touchdowns", () => {
    expect(getTouchdownCount({ stats: { fumbles: { fumble_recovery_td: 1 } } })).toBe(1);
    expect(getTouchdownCount({ stats: { punt_returns: { punt_return_touchdowns: 2 } } })).toBe(2);
  });

  it("ignores expected-return fields", () => {
    expect(getTouchdownCount({ stats: { rushing: { exp_return_touchdowns: 1 } } })).toBe(0);
  });
});

describe("hasTouchdown", () => {
  it("reflects whether the count is above zero", () => {
    expect(hasTouchdown({ stats: { passing: { passing_touch_downs: 2 } } })).toBe(true);
    expect(hasTouchdown({ stats: {} })).toBe(false);
  });
});
