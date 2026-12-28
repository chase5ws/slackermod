import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const pipSrc = readFileSync(new URL("src/pip.js", root), "utf8");
const manifest = JSON.parse(readFileSync(new URL("manifest.json", root), "utf8"));

function makeVideo(opts = {}) {
  const listeners = new Map();
  const attrs = new Set(opts.attrs || []);
  const v = {
    readyState: opts.readyState ?? 2,
    paused: opts.paused ?? false,
    ended: opts.ended ?? false,
    disablePictureInPicture: opts.disablePictureInPicture ?? false,
    _inInbox: Boolean(opts.inInbox),
    _rect: opts.rect || { width: 320, height: 180 },
    closest(sel) {
      return sel === "#ols-inbox" && this._inInbox ? {} : null;
    },
    getBoundingClientRect() {
      return this._rect;
    },
    removeAttribute(name) {
      attrs.delete(name);
    },
    hasAttribute(name) {
      return attrs.has(name);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type) {
      const fns = listeners.get(type) || [];
      listeners.delete(type);
      for (const fn of fns) fn();
    },
    requestPictureInPicture: opts.requestPictureInPicture || (async () => {
      if (opts.doc) opts.doc.pictureInPictureElement = v;
    })
  };
  return v;
}

function makeDoc(opts = {}) {
  const videos = opts.videos || [];
  const iframes = opts.iframes || [];
  const listeners = new Map();
  const doc = {
    pictureInPictureElement: opts.pictureInPictureElement ?? null,
    exitPictureInPicture: opts.exitPictureInPicture || (async () => {
      doc.pictureInPictureElement = null;
    }),
    querySelectorAll(sel) {
      if (sel === "video") return videos;
      if (sel === "iframe") return iframes;
      return [];
    },
    addEventListener(type, fn, cap) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ fn, cap });
    },
    _listeners: listeners
  };
  return doc;
}

function loadPip(doc, skinOn = true) {
  const win = { OfficeSkin: { isOn: () => skinOn } };
  const ctx = vm.createContext({ window: win, document: doc });
  vm.runInContext(pipSrc, ctx);
  return win.OfficePip;
}

test("toggle turns PiP on and removes disablePictureInPicture", async () => {
  let called = false;
  const doc = makeDoc();
  const v = makeVideo({
    doc,
    attrs: ["disablePictureInPicture"],
    disablePictureInPicture: true,
    requestPictureInPicture() {
      called = true;
      assert.equal(v.hasAttribute("disablePictureInPicture"), false);
      assert.equal(v.disablePictureInPicture, false);
      doc.pictureInPictureElement = v;
      return Promise.resolve();
    }
  });
  doc.querySelectorAll = (sel) => (sel === "video" ? [v] : []);
  const pip = loadPip(doc);
  assert.equal(await pip.toggle(), "on");
  assert.equal(called, true);
  assert.equal(pip.active(), true);
});

test("toggle turns PiP off when active in document or same-origin iframe", async () => {
  const frameDoc = makeDoc();
  const v = makeVideo({ doc: frameDoc });
  frameDoc.pictureInPictureElement = v;
  let exited = 0;
  frameDoc.exitPictureInPicture = () => {
    exited++;
    frameDoc.pictureInPictureElement = null;
    return Promise.resolve();
  };
  const frame = { contentDocument: frameDoc, closest: () => null };
  const doc = makeDoc({ iframes: [frame] });
  const pip = loadPip(doc);
  assert.equal(pip.active(), true);
  assert.equal(await pip.toggle(), "off");
  assert.equal(exited, 1);
  assert.equal(pip.active(), false);
});

test("toggle returns none when no ready video exists", async () => {
  const doc = makeDoc({ videos: [makeVideo({ readyState: 0 })] });
  const pip = loadPip(doc);
  assert.equal(await pip.toggle(), "none");
});

test("toggle returns fail when requestPictureInPicture rejects or throws", async () => {
  const v1 = makeVideo({ requestPictureInPicture: () => Promise.reject(new Error("denied")) });
  const pip1 = loadPip(makeDoc({ videos: [v1] }));
  assert.equal(await pip1.toggle(), "fail");

  const v2 = makeVideo({
    requestPictureInPicture() {
      throw new Error("boom");
    }
  });
  const pip2 = loadPip(makeDoc({ videos: [v2] }));
  assert.equal(await pip2.toggle(), "fail");
});

test("cross-origin iframe throwing on contentDocument is skipped", async () => {
  let picked = false;
  const badFrame = {
    get contentDocument() {
      throw new Error("SecurityError");
    },
    closest: () => null
  };
  const goodDoc = makeDoc();
  const goodVideo = makeVideo({
    doc: goodDoc,
    requestPictureInPicture() {
      picked = true;
      goodDoc.pictureInPictureElement = goodVideo;
      return Promise.resolve();
    }
  });
  goodDoc.querySelectorAll = (sel) => (sel === "video" ? [goodVideo] : []);
  const goodFrame = { contentDocument: goodDoc, closest: (s) => (s === "#ols-inbox" ? {} : null) };
  const doc = makeDoc({ iframes: [badFrame, goodFrame] });
  const pip = loadPip(doc);
  assert.equal(await pip.toggle(), "on");
  assert.equal(picked, true);
});

test("playing video and #ols-inbox player take priority over page videos", async () => {
  let chosen = "";
  const pagePlayingBig = makeVideo({
    paused: false,
    inInbox: false,
    rect: { width: 1200, height: 800 },
    requestPictureInPicture: async () => {
      chosen = "page";
    }
  });
  const inboxPausedBig = makeVideo({
    paused: true,
    inInbox: true,
    rect: { width: 800, height: 600 },
    requestPictureInPicture: async () => {
      chosen = "inboxPaused";
    }
  });
  const inboxPlayingSmall = makeVideo({
    paused: false,
    inInbox: true,
    rect: { width: 300, height: 200 },
    requestPictureInPicture: async () => {
      chosen = "inboxPlaying";
    }
  });
  const doc = makeDoc({ videos: [pagePlayingBig, inboxPausedBig, inboxPlayingSmall] });
  const pip = loadPip(doc);
  assert.equal(await pip.toggle(), "on");
  assert.equal(chosen, "inboxPlaying");

  chosen = "";
  const doc2 = makeDoc({ videos: [pagePlayingBig, inboxPausedBig] });
  const pip2 = loadPip(doc2);
  assert.equal(await pip2.toggle(), "on");
  assert.equal(chosen, "inboxPaused");
});

test("park moves active PiP iframe with moveBefore, keeps at most one, and removes on leavepictureinpicture", () => {
  const pip = loadPip(makeDoc());
  const moved = [];
  const host = {
    moveBefore(node, ref) {
      moved.push([node, ref]);
      node.parentNode = host;
    }
  };

  const idleDoc = makeDoc();
  const idleFrame = { contentDocument: idleDoc, parentNode: {}, remove() {} };
  assert.equal(pip.park(idleFrame, host), false);
  assert.equal(moved.length, 0);

  const v1 = makeVideo();
  const doc1 = makeDoc({ pictureInPictureElement: v1 });
  let removed1 = 0;
  const f1 = {
    contentDocument: doc1,
    parentNode: {},
    remove() {
      removed1++;
      this.parentNode = null;
    }
  };
  assert.equal(pip.park(f1, {}), false);
  assert.equal(pip.park(f1, host), true);
  assert.deepEqual(moved[0], [f1, null]);

  const v2 = makeVideo();
  const doc2 = makeDoc({ pictureInPictureElement: v2 });
  let removed2 = 0;
  const f2 = {
    contentDocument: doc2,
    parentNode: {},
    remove() {
      removed2++;
      this.parentNode = null;
    }
  };
  assert.equal(pip.park(f2, host), true);
  assert.equal(removed1, 1);
  assert.equal(removed2, 0);

  v2.dispatch("leavepictureinpicture");
  assert.equal(removed2, 1);
});

test("manifest loads src/pip.js before src/shell.js and keeps permissions unchanged", () => {
  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts.length, 2);
  for (const c of manifest.content_scripts) {
    assert.equal(c.all_frames, undefined);
    const pipIdx = c.js.indexOf("src/pip.js");
    const shellIdx = c.js.indexOf("src/shell.js");
    assert.ok(pipIdx > 0, "src/pip.js present");
    assert.ok(pipIdx < shellIdx, "src/pip.js before src/shell.js");
  }
});

test("toggle(frame) switches to that frame's video while another one is popped out", async () => {
  const docA = makeDoc();
  const a = makeVideo({ doc: docA, inInbox: true });
  docA.querySelectorAll = (s) => (s === "video" ? [a] : []);
  docA.pictureInPictureElement = a;
  const docB = makeDoc();
  const b = makeVideo({ doc: docB, inInbox: true });
  docB.querySelectorAll = (s) => (s === "video" ? [b] : []);
  const frameA = { contentDocument: docA, closest: () => ({}) };
  const frameB = { contentDocument: docB, closest: () => ({}) };
  const pip = loadPip(makeDoc({ iframes: [frameA, frameB] }));
  assert.equal(await pip.toggle(frameB), "on");
  assert.equal(docB.pictureInPictureElement, b);
  assert.equal(await pip.toggle(frameA), "off");
});
