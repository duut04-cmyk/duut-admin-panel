import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readFile(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function activeEnvLines(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

describe("admin-panel production environment documentation", () => {
  it("documents BACKEND_API_URL as a server-only backend origin without /api/v1", () => {
    const content = readFile(".env.production.example");
    expect(content).toContain("BACKEND_API_URL=");
    expect(content).toContain("server-only");
    expect(content).toContain("never prefix it with NEXT_PUBLIC_");
    expect(content).toContain("without /api/v1");
    expect(content).toContain("http://localhost:5000");

    const activeLines = activeEnvLines(content);
    expect(activeLines).toEqual(["BACKEND_API_URL=https://your-backend.example.com"]);
    expect(activeLines[0]).not.toContain("/api/v1");
  });

  it("matches the variable consumed by the Admin backend client", () => {
    const source = readFile("src/lib/backendClient.ts");
    expect(source).toContain("process.env.BACKEND_API_URL");
    const content = readFile(".env.production.example");
    expect(content).not.toContain("NEXT_PUBLIC_BACKEND_API_URL");
    expect(content).not.toContain("BACKEND_API_URL=" + "http://localhost:5000");
  });
});
