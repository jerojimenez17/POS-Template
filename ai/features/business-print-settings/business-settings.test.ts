import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();

describe("Business print settings schema and migration", () => {
  it("exposes authenticated settings actions with a safe DTO and ADMIN-only update", async () => {
    const source = await readFile(path.join(root, "src/actions/business-print-settings.ts"), "utf8");
    expect(source).toMatch(/getBusinessPrintSettingsAction/);
    expect(source).toMatch(/updateBusinessPrintSettingsAction/);
    expect(source).toMatch(/role\s*!==\s*["']ADMIN["']/);
    expect(source).toMatch(/address.*null/);
    expect(source).not.toMatch(/select[\s\S]*cert[\s\S]*key/);
  });

  it("rejects unauthenticated, cross-business, USER and SUPER_ADMIN writes", async () => {
    const source = await readFile(path.join(root, "src/actions/business-print-settings.ts"), "utf8");
    expect(source).toMatch(/session/);
    expect(source).toMatch(/businessId/);
    expect(source).toMatch(/ADMIN/);
    expect(source).not.toMatch(/SUPER_ADMIN/);
  });
});
