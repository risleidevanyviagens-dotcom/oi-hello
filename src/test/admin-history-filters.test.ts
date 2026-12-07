import { describe, expect, it } from "vitest";
import {
  adminHistoryFilterSchema,
  applyHistoryFilters,
  nextCalendarDay,
  type HistoryFilterQuery,
} from "../lib/admin-management";
import { IMAGE_MODEL, TEXT_MODEL } from "../lib/ai-models";

const userId = "123e4567-e89b-12d3-a456-426614174000";

function recordingQuery() {
  const calls: Array<{ method: string; column: string; value: string }> = [];
  const query: HistoryFilterQuery = {
    eq: (column, value) => {
      calls.push({ method: "eq", column, value });
      return query;
    },
    gte: (column, value) => {
      calls.push({ method: "gte", column, value });
      return query;
    },
    lt: (column, value) => {
      calls.push({ method: "lt", column, value });
      return query;
    },
  };
  return { query, calls };
}

describe("admin history filters", () => {
  it("accepts a request without filters", () => {
    expect(adminHistoryFilterSchema.parse({ page: 0 })).toEqual({ page: 0 });
  });

  it("accepts all filters together", () => {
    expect(
      adminHistoryFilterSchema.parse({
        page: 2,
        userId,
        operation: "messages",
        model: TEXT_MODEL,
        startDate: "2026-12-01",
        endDate: "2026-12-07",
      }),
    ).toEqual({
      page: 2,
      userId,
      operation: "messages",
      model: TEXT_MODEL,
      startDate: "2026-12-01",
      endDate: "2026-12-07",
    });
  });

  it.each([
    ["invalid user id", { page: 0, userId: "not-a-uuid" }],
    ["unknown tool", { page: 0, operation: "unknown-tool" }],
    ["unknown model", { page: 0, model: "other/model" }],
    ["bad date format", { page: 0, startDate: "01/12/2026" }],
    ["impossible date", { page: 0, startDate: "2026-02-30" }],
    ["start date after end date", { page: 0, startDate: "2026-12-07", endDate: "2026-12-01" }],
    ["negative page", { page: -1 }],
  ])("rejects %s", (_label, input) => {
    expect(() => adminHistoryFilterSchema.parse(input)).toThrow();
  });

  it("computes the next calendar day across month and year boundaries", () => {
    expect(nextCalendarDay("2026-12-31")).toBe("2027-01-01");
    expect(nextCalendarDay("2026-02-28")).toBe("2026-03-01");
    expect(nextCalendarDay("2024-02-28")).toBe("2024-02-29");
  });

  it("applies no filter when none is given", () => {
    const { query, calls } = recordingQuery();
    expect(applyHistoryFilters(query, { page: 0 })).toBe(query);
    expect(calls).toEqual([]);
  });

  it("applies user, tool, model and date filters", () => {
    const { query, calls } = recordingQuery();
    applyHistoryFilters(query, {
      page: 0,
      userId,
      operation: "offers",
      model: IMAGE_MODEL,
      startDate: "2026-12-01",
      endDate: "2026-12-07",
    });
    expect(calls).toEqual([
      { method: "eq", column: "user_id", value: userId },
      { method: "eq", column: "operation", value: "offers" },
      { method: "eq", column: "model", value: IMAGE_MODEL },
      { method: "gte", column: "created_at", value: "2026-12-01T00:00:00.000Z" },
      { method: "lt", column: "created_at", value: "2026-12-08T00:00:00.000Z" },
    ]);
  });
});
