import { describe, expect, it } from "vitest";
import { goalKey, keyBelongsTo, memberPrefix, photoKey, squadPrefix } from "./keys";
import { sniffImageType } from "./image";

const SQUAD_A = "11111111-1111-4111-8111-111111111111";
const SQUAD_B = "22222222-2222-4222-8222-222222222222";
const USER = "33333333-3333-4333-8333-333333333333";
const OTHER = "44444444-4444-4444-8444-444444444444";

describe("storage keys", () => {
  it("nests every photo under its squad and member", () => {
    const key = photoKey(SQUAD_A, USER, "2026-09-27", "front", "image/jpeg");
    expect(key.startsWith(`squads/${SQUAD_A}/${USER}/2026-09-27/front-`)).toBe(true);
    expect(key.endsWith(".jpg")).toBe(true);
  });

  it("gives each upload a fresh key", () => {
    expect(photoKey(SQUAD_A, USER, "2026-09-27", "front", "image/jpeg")).not.toBe(
      photoKey(SQUAD_A, USER, "2026-09-27", "front", "image/jpeg"),
    );
  });

  it("recognises a key only inside its own squad and member prefix", () => {
    const key = photoKey(SQUAD_A, USER, "2026-09-27", "side", "image/webp");
    expect(keyBelongsTo(key, SQUAD_A, USER)).toBe(true);
    expect(keyBelongsTo(key, SQUAD_B, USER)).toBe(false);
    expect(keyBelongsTo(key, SQUAD_A, OTHER)).toBe(false);
    expect(keyBelongsTo(`${memberPrefix(SQUAD_A, USER)}../${OTHER}/x.jpg`, SQUAD_A, USER)).toBe(false);
  });

  it("files a goal photo under its squad and member, so leaving takes it", () => {
    const key = goalKey(SQUAD_A, USER, "image/jpeg");
    expect(key.startsWith(`squads/${SQUAD_A}/${USER}/goal/goal-`)).toBe(true);
    expect(keyBelongsTo(key, SQUAD_A, USER)).toBe(true);
    expect(keyBelongsTo(key, SQUAD_B, USER)).toBe(false);
    expect(goalKey(SQUAD_A, USER, "image/jpeg")).not.toBe(key);
  });

  it("keeps squad prefixes disjoint", () => {
    expect(squadPrefix(SQUAD_A).endsWith("/")).toBe(true);
    expect(memberPrefix(SQUAD_A, USER).startsWith(squadPrefix(SQUAD_A))).toBe(true);
    expect(memberPrefix(SQUAD_A, USER).startsWith(squadPrefix(SQUAD_B))).toBe(false);
  });

  it("rejects unsupported types", () => {
    expect(() => photoKey(SQUAD_A, USER, "2026-09-27", "back", "image/gif")).toThrow();
  });
});

describe("sniffImageType", () => {
  const bytes = (...xs: number[]) => new Uint8Array([...xs, ...new Array(12).fill(0)]);
  it("reads magic bytes, not the claimed type", () => {
    expect(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffImageType(bytes(0x89, 0x50, 0x4e, 0x47))).toBe("image/png");
    expect(sniffImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(sniffImageType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'>"))).toBeNull();
  });
});
