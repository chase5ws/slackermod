(() => {
  const listened = new WeakSet();
  let parked = null;

  function collectDocs(doc, inInbox, out, seen) {
    if (!doc || seen.has(doc)) return;
    seen.add(doc);
    out.push({ doc, inInbox });
    let frames = [];
    try {
      frames = [...doc.querySelectorAll("iframe")];
    } catch {
      return;
    }
    for (const f of frames) {
      let child = null;
      try {
        child = f.contentDocument;
      } catch {
        continue;
      }
      if (!child) continue;
      const inside = inInbox || Boolean(f.closest && f.closest("#ols-inbox"));
      collectDocs(child, inside, out, seen);
    }
  }

  function allDocs() {
    const out = [];
    if (typeof document !== "undefined") collectDocs(document, false, out, new Set());
    return out;
  }

  function findActiveDoc() {
    for (const { doc } of allDocs()) {
      try {
        if (doc.pictureInPictureElement) return doc;
      } catch {}
    }
    return null;
  }

  function areaOf(v) {
    try {
      const r = v.getBoundingClientRect();
      return Math.max(0, r.width) * Math.max(0, r.height);
    } catch {
      return 0;
    }
  }

  function pickVideo() {
    let best = null;
    for (const { doc, inInbox } of allDocs()) {
      let vids = [];
      try {
        vids = [...doc.querySelectorAll("video")];
      } catch {
        continue;
      }
      for (const v of vids) {
        if (!(v.readyState > 0)) continue;
        const inbox = inInbox || Boolean(v.closest && v.closest("#ols-inbox"));
        const playing = !v.paused && !v.ended;
        const area = areaOf(v);
        if (
          !best ||
          (inbox !== best.inbox ? inbox : playing !== best.playing ? playing : area > best.area)
        ) {
          best = { v, inbox, playing, area };
        }
      }
    }
    return best ? best.v : null;
  }

  function active() {
    return Boolean(findActiveDoc());
  }

  function exit() {
    const jobs = [];
    for (const { doc } of allDocs()) {
      try {
        if (doc.pictureInPictureElement && typeof doc.exitPictureInPicture === "function") {
          jobs.push(Promise.resolve(doc.exitPictureInPicture()).catch(() => {}));
        }
      } catch {}
    }
    return Promise.all(jobs).then(() => {});
  }

  function videoIn(frame) {
    try {
      return [...frame.contentDocument.querySelectorAll("video")].filter((v) => v.readyState > 0).sort((a, b) => areaOf(b) - areaOf(a))[0] || null;
    } catch {
      return null;
    }
  }

  function toggle(frame) {
    const own = frame ? videoIn(frame) : null;
    const activeDoc = findActiveDoc();
    if (activeDoc && (!own || own === activeDoc.pictureInPictureElement)) {
      try {
        if (typeof activeDoc.exitPictureInPicture !== "function") return Promise.resolve("fail");
        return Promise.resolve(activeDoc.exitPictureInPicture()).then(
          () => "off",
          () => "fail"
        );
      } catch {
        return Promise.resolve("fail");
      }
    }
    const v = own || pickVideo();
    if (!v) return Promise.resolve("none");
    try {
      if (typeof v.removeAttribute === "function") v.removeAttribute("disablePictureInPicture");
    } catch {}
    try {
      v.disablePictureInPicture = false;
    } catch {}
    if (typeof v.requestPictureInPicture !== "function") return Promise.resolve("fail");
    try {
      return Promise.resolve(v.requestPictureInPicture()).then(
        () => "on",
        () => "fail"
      );
    } catch {
      return Promise.resolve("fail");
    }
  }

  function park(frame, host) {
    if (!frame || !host || typeof host.moveBefore !== "function") return false;
    let doc = null;
    try {
      doc = frame.contentDocument;
    } catch {
      return false;
    }
    const vid = doc && doc.pictureInPictureElement;
    if (!vid) return false;
    if (frame.parentNode === host) return true;
    if (parked && parked !== frame) {
      try {
        parked.remove();
      } catch {}
      parked = null;
    }
    try {
      host.moveBefore(frame, null);
    } catch {
      return false;
    }
    parked = frame;
    const onLeave = () => {
      if (parked === frame) parked = null;
      try {
        frame.remove();
      } catch {}
    };
    try {
      vid.addEventListener("leavepictureinpicture", onLeave, { once: true });
    } catch {}
    return true;
  }

  function onKey(e) {
    if (!e.altKey || e.shiftKey || e.ctrlKey || e.metaKey || e.code !== "KeyP") return;
    if (window.OfficeSkin && !window.OfficeSkin.isOn()) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    toggle();
  }

  function listen(doc) {
    if (!doc || listened.has(doc) || typeof doc.addEventListener !== "function") return;
    listened.add(doc);
    doc.addEventListener("keydown", onKey, true);
  }

  if (typeof document !== "undefined") listen(document);

  window.OfficePip = { toggle, exit, active, park, listen };
})();
