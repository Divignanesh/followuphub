/**
 * Builds the small business site (smb/) and publishes it at
 * followuphub.ai/small-business by copying its output into dist/small-business.
 *
 * smb/ is its own Vite app with its own dependencies, so it is installed and
 * built in its own folder. Vercel only installs the root package, which is
 * why this installs smb/'s dependencies when they are missing. smb/ builds
 * with base "/small-business/" (smb/vite.config.ts), so every asset, link and
 * image in its output already points into that folder.
 */
import { execSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const smb = resolve(root, "smb");
const out = resolve(root, "dist", "small-business");
const run = (cmd) => execSync(cmd, { cwd: smb, stdio: "inherit" });

if (!existsSync(resolve(smb, "node_modules"))) run("npm ci --include=dev --no-audit --no-fund");
run("npm run build");

rmSync(out, { recursive: true, force: true });
cpSync(resolve(smb, "dist"), out, { recursive: true });
console.log("  copied       smb/dist -> dist/small-business");
