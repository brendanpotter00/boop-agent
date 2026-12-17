import { spawn, spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script, no type declarations
import { isTunnelCommand, isTunnelRunning } from "../scripts/tunnel-process.mjs";

describe("isTunnelCommand", () => {
  it("matches cloudflared running the named tunnel", () => {
    expect(isTunnelCommand("cloudflared tunnel run boop", "boop")).toBe(true);
    expect(isTunnelCommand("/opt/homebrew/bin/cloudflared tunnel run boop\n", "boop")).toBe(true);
    expect(
      isTunnelCommand("cloudflared tunnel --config /tmp/c.yml run --protocol quic boop", "boop"),
    ).toBe(true);
  });

  it("ignores other tunnels and other cloudflared commands", () => {
    expect(isTunnelCommand("cloudflared tunnel run other", "boop")).toBe(false);
    expect(isTunnelCommand("cloudflared tunnel run boop-staging", "boop")).toBe(false);
    expect(isTunnelCommand("cloudflared tunnel --url http://localhost:3456", "boop")).toBe(false);
    expect(isTunnelCommand("cloudflared access login boop", "boop")).toBe(false);
  });

  it("ignores shells whose text only mentions the tunnel", () => {
    expect(
      isTunnelCommand(
        'zsh -c pgrep -f "cloudflared tunnel run boop"; curl https://boop.example.com/health',
        "boop",
      ),
    ).toBe(false);
    expect(isTunnelCommand("/bin/sh -c cloudflared tunnel run boop", "boop")).toBe(false);
    expect(isTunnelCommand("", "boop")).toBe(false);
  });
});

describe("isTunnelRunning", () => {
  it("is not fooled by a live process whose command line mentions the tunnel", async () => {
    const name = `decoy-${process.pid}`;
    // A node process whose argv carries the words, like an agent's shell would.
    const decoy = spawn(process.execPath, [
      "-e",
      "setTimeout(() => {}, 30000)",
      "cloudflared",
      "tunnel",
      "run",
      name,
    ]);
    try {
      await new Promise((r) => setTimeout(r, 300));
      // The old `pgrep -f` check sees the decoy, so this test means something.
      const oldCheck = spawnSync("pgrep", ["-f", `cloudflared.*tunnel.*run.*${name}`]);
      expect(oldCheck.status).toBe(0);
      expect(await isTunnelRunning(name)).toBe(false);
    } finally {
      decoy.kill();
    }
  });
});
