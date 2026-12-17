// Detects an already-running named Cloudflare tunnel, so dev.mjs reuses it
// instead of starting a second one.
//
// Only real cloudflared processes count. A plain `pgrep -f` on the command
// line also matched any shell whose text happened to mention cloudflared,
// "tunnel", "run" and the tunnel name, such as a script that restarts boop and
// then checks its public URL. dev.mjs then skipped the tunnel and iMessage
// went dark.
import { execFile } from "node:child_process";

// True if `args` (a `ps -o args=` line) runs `cloudflared ... tunnel ... run <name>`.
export function isTunnelCommand(args, name) {
  const words = args.trim().split(/\s+/);
  if (!/(^|\/)cloudflared$/.test(words[0] ?? "")) return false;
  const tunnelAt = words.indexOf("tunnel");
  const runAt = words.indexOf("run", tunnelAt + 1);
  return tunnelAt > 0 && runAt > tunnelAt && words.slice(runAt + 1).includes(name);
}

function output(cmd, argv) {
  return new Promise((ok) => {
    execFile(cmd, argv, (err, stdout) => ok(err ? "" : stdout));
  });
}

// True if a cloudflared process is running the named tunnel. pgrep and ps are
// mac/linux only, so this is always false on Windows.
export async function isTunnelRunning(name) {
  if (process.platform === "win32") return false;
  const pids = (await output("pgrep", ["-x", "cloudflared"])).split("\n").filter(Boolean);
  for (const pid of pids) {
    const args = await output("ps", ["-o", "args=", "-p", pid]);
    if (isTunnelCommand(args, name)) return true;
  }
  return false;
}
