import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { quietStdout } from "../lib/quiet-stdout";

function fakeConsole() {
  return {
    log: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    error: vi.fn(),
  } as unknown as Console;
}

describe("quietStdout", () => {
  it("drops log, info and debug", () => {
    const c = fakeConsole();
    quietStdout(false, c);
    c.log("a");
    c.info("b");
    c.debug("c");
    expect(c.error).not.toHaveBeenCalled();
  });

  it("sends them to stderr in debug mode", () => {
    const c = fakeConsole();
    quietStdout(true, c);
    c.log("a", 1);
    expect(c.error).toHaveBeenCalledWith("a", 1);
  });
});

describe("the stdio server", () => {
  it("writes only JSON-RPC messages to stdout", async () => {
    const root = path.resolve(__dirname, "..");
    const dir = mkdtempSync(path.join(tmpdir(), "willys-stdio-"));
    const child = spawn(
      process.execPath,
      [
        path.join(root, "node_modules/tsx/dist/cli.mjs"),
        path.join(root, "mcp-server.ts"),
      ],
      {
        cwd: dir,
        env: { PATH: process.env.PATH, HOME: dir, NODE_ENV: "test" },
      },
    );
    try {
      let out = "";
      const answered = new Promise<void>((resolve, reject) => {
        child.stdout.on("data", (d) => {
          out += d;
          if (out.includes('"id":1')) resolve();
        });
        child.on("exit", (code) => reject(new Error(`exited ${code}`)));
      });
      child.stdin.write(
        `${JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-06-18",
            capabilities: {},
            clientInfo: { name: "test", version: "1" },
          },
        })}\n`,
      );
      await answered;
      for (const line of out.split("\n").filter(Boolean)) {
        expect(JSON.parse(line).jsonrpc).toBe("2.0");
      }
    } finally {
      child.removeAllListeners("exit");
      child.kill();
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);
});
