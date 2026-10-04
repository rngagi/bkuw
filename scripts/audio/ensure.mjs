import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
const output = join(root, "src-tauri", "resources", "audio");
const target = process.platform === "darwin" && process.arch === "arm64" ? "aarch64-apple-darwin"
  : process.platform === "win32" && process.arch === "x64" ? "x86_64-pc-windows-msvc" : null;
if (!target) throw new Error("Audio tools support macOS Apple Silicon and Windows x64.");
const suffix = process.platform === "win32" ? ".exe" : "";
// Tools are rebuilt when the target or build recipe changes. Pinned sources are
// verified by prepare.sh at download time, so this fast path only checks presence.
let ready = false;
try {
  const manifest = JSON.parse(readFileSync(join(output, "manifest.json"), "utf8"));
  const recipe = createHash("sha256").update(readFileSync(new URL("./prepare.sh", import.meta.url))).digest("hex");
  ready = manifest.target === target && manifest.recipeSha256 === recipe && [
    `ffmpeg${suffix}`, `ffprobe${suffix}`, "FFmpeg-LICENSE.txt", "Opus-LICENSE.txt",
    "sources/ffmpeg-8.0.1.tar.xz", "sources/opus-1.6.1.tar.gz", "sources/prepare.sh",
  ].every((file) => existsSync(join(output, file)));
} catch { /* A clean checkout builds its pinned tools once. */ }
if (!ready) {
  const msys2Root = process.env.BKUW_MSYS2_LOCATION ?? "C:/msys64";
  const command = process.platform === "win32" ? join(msys2Root, "usr", "bin", "bash.exe") : "bash";
  const args = process.platform === "win32" ? ["-lc", 'cd "$(cygpath -u "$BKUW_AUDIO_ROOT")" && bash scripts/audio/prepare.sh'] : ["scripts/audio/prepare.sh"];
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", env: { ...process.env, BKUW_AUDIO_ROOT: root, MSYSTEM: "MINGW64", CHERE_INVOKING: "1" } });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
