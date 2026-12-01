import { describe, it, expect } from "vitest";
import {
  emptyProfile,
  parseProfile,
  readProfile,
  saveProfile,
  communicationContext,
  PROFILE_KEY,
} from "../lib/profile";
describe("Minha Conta", () => {
  it("starts empty", () => expect(parseProfile(null)).toEqual(emptyProfile));
  it("persists and restores profile", () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };
    const p = {
      ...emptyProfile,
      name: "Ana",
      business: "Ateliê",
      tone: "Acolhedor",
      logo: "data:image/png;base64,AA",
    };
    saveProfile(storage, p);
    expect(map.has(PROFILE_KEY)).toBe(true);
    expect(readProfile(storage)).toEqual(p);
  });
  it("excludes personal contact and photos from AI context", () => {
    const context = communicationContext({
      ...emptyProfile,
      email: "ana@example.com",
      business: "Ateliê",
      tone: "Objetivo",
    });
    expect(context.business).toBe("Ateliê");
    expect(context.tone).toBe("Objetivo");
    expect(context).not.toHaveProperty("email");
    expect(context).not.toHaveProperty("photo");
  });
  it("ignores unknown or invalid fields", () =>
    expect(parseProfile('{"name":12,"business":"Ateliê","unknown":true}')).toEqual({
      ...emptyProfile,
      business: "Ateliê",
    }));
});
