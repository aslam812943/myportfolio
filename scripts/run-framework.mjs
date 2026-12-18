import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readExecutionProfile } from "./execution-profile.mjs";

const [command, ...args] = process.argv.slice(2);
if (!["dev", "build"].includes(command)) throw new Error("Expected dev or build.");
const managedLinux = readExecutionProfile() === "managed-linux";
const sitesPreview = command === "dev" && args[0] === "--sites";
if (sitesPreview) args.shift();
const windowsPreview = command === "dev" && process.platform === "win32" && !managedLinux && !sitesPreview;

if (managedLinux && command === "build") {
  const result = spawnSync("bash", [
    fileURLToPath(new URL("./build-verified.sh", import.meta.url)), ...args,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

// Import in this process so the preview owner retains its PID and signals.
const cli = new URL(windowsPreview
  ? "../node_modules/next/dist/bin/next"
  : managedLinux
  ? "../node_modules/vite/bin/vite.js"
  : "../node_modules/vinext/dist/cli.js", import.meta.url);
process.argv = [process.execPath, fileURLToPath(cli), command,
  ...(windowsPreview ? ["--webpack", "--hostname", "127.0.0.1"] : []),
  ...(!managedLinux && command === "dev" && !args.some(arg => /^(--port|-p)(=|$)/.test(arg))
    ? ["--port", "5173"] : []), ...args];
await import(cli.href);
