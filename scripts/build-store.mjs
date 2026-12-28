import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const COVER_TEXT = /^\s*"(偽裝畫面|會議紀錄|專案文件|報表|客戶往來|點畫面或按 Esc 離開|(macOS|Windows) 更新 · \d 小時|正在處理更新|完成|請勿關閉電腦。這可能需要一段時間。)":/;
const dropLines = (text, re) => text.split("\n").filter((l) => !re.test(l)).join("\n");

export function buildStore(dir) {
  for (const p of ["manifest.json", "src", "icons", "_locales", "LICENSE"]) cpSync(join(root, p), join(dir, p), { recursive: true });
  const edit = (p, fn) => writeFileSync(join(dir, p), fn(readFileSync(join(dir, p), "utf8")));
  rmSync(join(dir, "src/disguise.js"));
  edit("manifest.json", (s) => {
    const m = JSON.parse(s);
    delete m.version_name;
    for (const c of m.content_scripts) c.js = c.js.filter((f) => f !== "src/disguise.js");
    return JSON.stringify(m, null, 2) + "\n";
  });
  edit("src/frame.css", (s) => dropLines(s, /ols-dg|ols-disguise/));
  edit("src/i18n.js", (s) => dropLines(s, COVER_TEXT).replace(/,(\n\s*\};)/, "$1"));
  return dir;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = resolve(process.argv[2] || join(root, "slackermod-store.zip"));
  const dir = mkdtempSync(join(tmpdir(), "slackermod-"));
  try {
    buildStore(dir);
    rmSync(out, { force: true });
    execFileSync("zip", ["-qrX", out, "."], { cwd: dir });
    console.log(out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
