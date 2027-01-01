import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { analyzeManifest } from "../src/api/audit";
import {
  isBlockedHostname,
  isBlockedIpAddress,
  isSafeTargetHostname,
  validateDomain
} from "../src/api/security";

describe("Security and manifest parser property fuzzing", () => {
  it("never throws on arbitrary hostname and IP inputs and enforces private range blocks", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 256 }), (input) => {
        expect(typeof isBlockedHostname(input)).toBe("boolean");
        expect(typeof isBlockedIpAddress(input)).toBe("boolean");
        expect(typeof isSafeTargetHostname(input)).toBe("boolean");
        const parsed = validateDomain(input);
        expect(typeof parsed.ok).toBe("boolean");
      }),
      { numRuns: 300 }
    );

    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        fc.integer({ min: 0, max: 255 }),
        (b, c, d) => {
          expect(isBlockedIpAddress(`10.${b}.${c}.${d}`)).toBe(true);
          expect(isBlockedIpAddress(`127.${b}.${c}.${d}`)).toBe(true);
          expect(isBlockedIpAddress(`169.254.${c}.${d}`)).toBe(true);
          expect(isBlockedIpAddress(`::ffff:127.${b}.${c}.${d}`)).toBe(true);
        }
      ),
      { numRuns: 150 }
    );
  });

  it("analyzes arbitrary Dockerfile and Compose text safely without throwing", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("dockerfile" as const, "compose" as const),
        fc.string({ maxLength: 2048 }),
        (kind, content) => {
          const report = analyzeManifest(kind, content);
          expect(report.score).toBeGreaterThanOrEqual(0);
          expect(report.score).toBeLessThanOrEqual(100);
          expect(Array.isArray(report.findings)).toBe(true);
        }
      ),
      { numRuns: 200 }
    );
  });
});
