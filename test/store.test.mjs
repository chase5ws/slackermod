import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildStore } from "../scripts/build-store.mjs";

test("store build has no fake system update screens and stays loadable", () => {
  const dir = mkdtempSync(join(tmpdir(), "slackermod-test-"));
  try {
    buildStore(dir);
    const m = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    assert.deepEqual(m.permissions, ["storage"]);
    for (const f of m.content_scripts.flatMap((c) => [...c.js, ...c.css])) assert.ok(existsSync(join(dir, f)), f);
    const files = readdirSync(join(dir, "src"), { recursive: true }).filter((f) => /\.(js|css|html)$/.test(f));
    for (const f of files) {
      const body = readFileSync(join(dir, "src", f), "utf8");
      assert.doesNotMatch(body, /macOS|Windows|Working on updates|ols-dg|outlook/i, f);
      if (f.endsWith(".js")) execFileSync(process.execPath, ["--check", join(dir, "src", f)]);
      if (f.endsWith(".css")) assert.equal(body.split("{").length, body.split("}").length, f);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
