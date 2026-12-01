import { describe, it, expect, vi } from "vitest";
import { buildContext, executeAI } from "../lib/ai-service.server";
import type { AIInfrastructure } from "../lib/ai-service.server";
import { requestSchema } from "../lib/ai-contract";
const request = {
  operation: "messages",
  requestId: "123e4567-e89b-42d3-a456-426614174000",
  brief: "Divulgar agenda",
  productIds: [],
};
describe("AI integration safety", () => {
  it("blocks unconfigured and anonymous requests", async () => {
    expect((await executeAI("owner", request, "", null)).status).toBe("unavailable");
    expect((await executeAI("", request, "", null)).status).toBe("denied");
  });
  it("never calls provider when quota reservation is denied", async () => {
    const infra: AIInfrastructure = {
      reserve: vi.fn(async () => null),
      generate: vi.fn(),
      complete: vi.fn(),
      markUncertain: vi.fn(),
    };
    expect((await executeAI("owner", request, "", infra)).status).toBe("denied");
    expect(infra.generate).not.toHaveBeenCalled();
  });
  it("denies invalid requests and fails closed when reservation fails", async () => {
    const infra: AIInfrastructure = {
      reserve: vi.fn(async () => {
        throw Error("offline");
      }),
      generate: vi.fn(),
      complete: vi.fn(),
      markUncertain: vi.fn(),
    };
    expect((await executeAI("owner", request, "", infra)).status).toBe("unavailable");
    expect((await executeAI("owner", { ...request, owner: "other" }, "", infra)).status).toBe(
      "denied",
    );
    expect(infra.generate).not.toHaveBeenCalled();
  });
  it("selects only requested products and excludes personal fields", () => {
    const context = JSON.parse(
      buildContext(
        { business: "Teste", email: "private@example.com" },
        [
          { id: "a", name: "Agenda", cost: "10" },
          { id: "b", name: "Caixa" },
        ],
        ["a"],
      ),
    );
    expect(context.business.email).toBeUndefined();
    expect(context.products).toEqual([{ id: "a", name: "Agenda" }]);
  });
  it("rejects image editing without original and unknown owner fields", () => {
    expect(
      requestSchema.safeParse({ ...request, operation: "image-edit", width: 1080, height: 1080 })
        .success,
    ).toBe(false);
    expect(requestSchema.safeParse({ ...request, owner: "other" }).success).toBe(false);
  });
});
