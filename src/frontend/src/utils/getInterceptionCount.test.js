import { describe, expect, it } from "vitest";
import {
  getInterceptionCount,
  getThrownInterceptionCount,
} from "./getInterceptionCount";

describe("getInterceptionCount (defensive)", () => {
  it("is 0 for no player, no stats or no interception group", () => {
    expect(getInterceptionCount(undefined)).toBe(0);
    expect(getInterceptionCount({ stats: null })).toBe(0);
    expect(getInterceptionCount({ stats: {} })).toBe(0);
  });

  it("is 0 for zero or null values", () => {
    expect(
      getInterceptionCount({ stats: { interception: { total_interceptions: 0 } } }),
    ).toBe(0);
    expect(
      getInterceptionCount({ stats: { interception: { total_interceptions: null } } }),
    ).toBe(0);
  });

  it("returns the defensive interception total", () => {
    expect(
      getInterceptionCount({ stats: { interception: { total_interceptions: 2 } } }),
    ).toBe(2);
  });

  it("ignores a QB's thrown interceptions", () => {
    expect(
      getInterceptionCount({ stats: { passing: { passing_interceptions: 3 } } }),
    ).toBe(0);
  });
});

describe("getThrownInterceptionCount (QB)", () => {
  it("is 0 for no player, no stats or no passing group", () => {
    expect(getThrownInterceptionCount(undefined)).toBe(0);
    expect(getThrownInterceptionCount({ stats: null })).toBe(0);
    expect(getThrownInterceptionCount({ stats: {} })).toBe(0);
  });

  it("is 0 for zero or null values", () => {
    expect(
      getThrownInterceptionCount({ stats: { passing: { passing_interceptions: 0 } } }),
    ).toBe(0);
    expect(
      getThrownInterceptionCount({ stats: { passing: { passing_interceptions: null } } }),
    ).toBe(0);
  });

  it("returns the interceptions thrown", () => {
    expect(
      getThrownInterceptionCount({ stats: { passing: { passing_interceptions: 2 } } }),
    ).toBe(2);
  });

  it("ignores defensive interceptions", () => {
    expect(
      getThrownInterceptionCount({ stats: { interception: { total_interceptions: 3 } } }),
    ).toBe(0);
  });
});
