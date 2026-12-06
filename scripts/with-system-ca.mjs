/**
 * Run a command with Node trusting the operating system's certificate store.
 *
 * Some antivirus tools and office proxies re-sign HTTPS with their own root
 * certificate. Browsers trust it because it is in the system store; Node does
 * not look there by default, so calls to the model API fail with a
 * certificate error. This starts the command with `--use-system-ca`.
 *
 *   node scripts/with-system-ca.mjs next dev
 */
import { spawn } from "node:child_process";

const FLAG = "--use-system-ca";
const [command, ...args] = process.argv.slice(2);

if (!command) {
  console.error("Usage: node scripts/with-system-ca.mjs <command> [...args]");
  process.exit(2);
}
if (!process.allowedNodeEnvironmentFlags.has(FLAG)) {
  console.error(`This Node (${process.version}) has no ${FLAG}. Use Node 22.15 or newer, or set NODE_EXTRA_CA_CERTS to the certificate file.`);
  process.exit(2);
}

const current = process.env.NODE_OPTIONS ?? "";
const env = { ...process.env, NODE_OPTIONS: current.includes(FLAG) ? current : `${current} ${FLAG}`.trim() };

// npm puts node_modules/.bin on PATH; a shell is needed to find the .cmd shims on Windows.
const child = spawn([command, ...args].join(" "), { stdio: "inherit", shell: true, env });
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
