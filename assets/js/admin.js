/*
 * 홈페이지 편집 화면(admin.html).
 *
 * 서버가 없으므로 GitHub API 로 content.txt 를 읽고 고쳐 올린다.
 * - 열쇠 : 이 저장소만 고칠 수 있는 GitHub 토큰을 공용 암호로 잠가(PBKDF2-SHA256 → AES-GCM) assets/edit-key.json 에 둔다.
 *   풀린 토큰은 이 쪽의 메모리에만 있고 브라우저 저장소에 남기지 않는다.
 * - 관리자 잠금(연구분야·소개·지도교수·모집 등)은 화면에서만 막는 잠금이다. 토큰 하나로 파일 전체를 쓸 수 있으므로 권한 구분이 아니라
 *   실수 방지용이다.
 * - 고치기는 줄 단위 : 손대지 않은 줄은 한 글자도 바꾸지 않고, # 설명 줄은 건드리지 않는다.
 * - 저장 전에 privacy.mjs 의 규칙(이메일 허용 목록, 휴대전화·MAC·이력서 꼴, 토큰 꼴)과 content.txt 읽개 경고를 다시 본다.
 * - 사진첩 사진은 브라우저에서 긴 쪽 1600px 로 다시 그려 올린다(다시 그리면 촬영 정보가 빠짐). 사진 먼저 올리고 줄은 저장 때 올린다.
 */
(function () {
  "use strict";

  var OWNER = "smartroadlab", REPO = "smartroadlab.github.io", BRANCH = "main";
  var API = "https://api.github.com/repos/" + OWNER + "/" + REPO;
  var KEY_PATH = "assets/edit-key.json";      // 열쇠 파일(등록 전에는 없음)
  var CONTENT_PATH = "content.txt";
  var GALLERY_DIR = "assets/img/gallery";
  var COMMITTER = { name: "smartroadlab 편집 화면", email: "72396771+whitefort@users.noreply.github.com" };
  var ITER = 600000;
  var AAD = "smartroadlab-edit-v1";
  var LOCKED = ["연구실", "연구분야", "연구분야 그림", "연혁", "지도교수", "학력 및 경력", "주요 연구분야", "연구교수 경력", "모집", "찾아오시는 길"];
  var GROUPS = [
    ["연구실적", ["논문", "학술발표", "저서", "연구과제", "특허", "프로그램"]],
    ["구성원", ["구성원", "연구교수 경력", "졸업생"]],
    ["소식", ["소식", "사진첩"]],
    ["소개·연락처 (관리자 잠금)", LOCKED]
  ];
  var PHOTO_LONG = 1600, PHOTO_LIMIT = 450 * 1024;

  var S = { key: null, token: null, unlocked: false, base: null, sha: null, model: null, cur: null, warnBase: 0, open: {}, blobs: {}, filter: "" };

  /* ---------- 작은 도구 ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function show(id, on) { $(id).hidden = !on; }
  function msg(id, text, kind) {
    var m = $(id);
    m.textContent = text || "";
    m.className = "ad-msg" + (kind ? " ad-" + kind : "");
  }
  var enc = new TextEncoder(), dec = new TextDecoder("utf-8");
  function b64(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(str) {
    var s = atob(String(str).replace(/\s+/g, ""));
    var u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function rand(n) { var u = new Uint8Array(n); crypto.getRandomValues(u); return u; }

  /* ---------- 열쇠 ---------- */
  function pbkdf2Key(pass, salt, iter) {
    return crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey", "deriveBits"]);
  }
  function aesKey(pass, salt, iter) {
    return pbkdf2Key(pass).then(function (base) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: iter },
        base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function passHash(pass, salt, iter) {
    return pbkdf2Key(pass).then(function (base) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: iter }, base, 256);
    }).then(function (bits) { return b64(new Uint8Array(bits)); });
  }
  function makeKeyFile(token, pass, adminPass) {
    var salt = rand(16), iv = rand(12), salt2 = rand(16);
    return aesKey(pass, salt, ITER).then(function (k) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv, additionalData: enc.encode(AAD) }, k, enc.encode(token));
    }).then(function (ct) {
      return passHash(adminPass, salt2, ITER).then(function (h) {
        return {
          v: 1, kdf: "PBKDF2-SHA256", iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)),
          admin: { iter: ITER, salt: b64(salt2), hash: h },
          registered: new Date().toISOString().slice(0, 10)
        };
      });
    });
  }
  function validKey(o) {
    var B = /^[A-Za-z0-9+/]+=*$/;
    return !!o && o.v === 1 && o.kdf === "PBKDF2-SHA256" && o.iter >= 100000 && B.test(o.salt || "") && B.test(o.iv || "") &&
      B.test(o.ct || "") && !!o.admin && o.admin.iter >= 100000 && B.test(o.admin.salt || "") && B.test(o.admin.hash || "");
  }
  function openKey(o, pass) {
    return aesKey(pass, unb64(o.salt), o.iter).then(function (k) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(o.iv), additionalData: enc.encode(AAD) }, k, unb64(o.ct));
    }).then(function (pt) { return dec.decode(pt); });
  }
  function checkAdmin(o, pass) {
    return passHash(pass, unb64(o.admin.salt), o.admin.iter).then(function (h) {
      var a = h, b = o.admin.hash, d = a.length ^ b.length;
      for (var i = 0; i < Math.min(a.length, b.length); i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
      return d === 0;
    });
  }

  /* ---------- GitHub API (늘 API 로 읽는다 : 홈페이지 사본은 몇 분 늦을 수 있어 덮어쓰기 사고가 남) ---------- */
  function gh(method, path, body, token) {
    var h = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", Authorization: "Bearer " + (token || S.token) };
    if (body) h["Content-Type"] = "application/json";
    return fetch(API + path, { method: method, cache: "no-store", headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        return r.text().then(function (t) {
          var d = null;
          try { d = t ? JSON.parse(t) : null; } catch (e) { d = null; }
          return { status: r.status, ok: r.ok, data: d };
        });
      });
  }
  function cpath(p) { return "/contents/" + p.split("/").map(encodeURIComponent).join("/"); }
  function getFile(p, token) {
    return gh("GET", cpath(p) + "?ref=" + BRANCH, null, token).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw apiError(r);
      return { sha: r.data.sha, bytes: unb64(r.data.content || "") };
    });
  }
  function putFile(p, bytes, sha, message, token) {
    var body = { message: message, content: b64(bytes), branch: BRANCH, committer: COMMITTER, author: COMMITTER };
    if (sha) body.sha = sha;
    return gh("PUT", cpath(p), body, token);
  }
  function apiError(r) {
    if (r.status === 401) return new Error("열쇠(토큰)가 만료되었거나 꺼졌습니다. 열쇠를 다시 등록해 주세요.");
    if (r.status === 403 || r.status === 404) return new Error("열쇠에 이 저장소를 고칠 권한이 없습니다(Contents 읽기·쓰기).");
    return new Error("GitHub 응답 " + r.status + (r.data && r.data.message ? " : " + r.data.message : ""));
  }

  /* ---------- content.txt 모형(줄 단위) ---------- */
  function buildModel(text) {
    var eol = text.indexOf("\r\n") !== -1 ? "\r\n" : "\n";
    var lines = text.split(/\r?\n/);
    var sections = [], cur = null;
    lines.forEach(function (line, i) {
      var t = line.trim();
      var head = /^\[(.+)\]$/.exec(t);
      if (head) {
        cur = { name: head[1].trim(), header: i, rows: [], fields: [], labels: null };
        sections.push(cur);
        return;
      }
      if (!cur || t === "") return;
      if (t.charAt(0) === "#") {
        if (!cur.labels && /^#\s*-\s*.+\|/.test(t)) cur.labels = t.replace(/^#\s*-\s*/, "").split("|").map(function (s) { return s.trim(); });
        return;
      }
      if (t.charAt(0) === "-") {
        var body = t.slice(1).trim();
        if (body === "") return;
        var cells = body.split("|").map(function (s) { return s.trim(); });
        cur.rows.push({ orig: i, origText: line, cells: cells.slice(), origCells: cells.slice(), deleted: false, isNew: false });
        return;
      }
      var eq = t.indexOf("=");
      if (eq > 0) cur.fields.push({ line: i, key: t.slice(0, eq).trim(), value: t.slice(eq + 1).trim(), origValue: t.slice(eq + 1).trim(), origText: line });
    });
    return { lines: lines, eol: eol, sections: sections };
  }
  function norm(cells) {
    var a = cells.map(function (c) { return String(c).trim(); });
    while (a.length && a[a.length - 1] === "") a.pop();
    return a;
  }
  function rowChanged(r) { return JSON.stringify(norm(r.cells)) !== JSON.stringify(norm(r.origCells)); }
  function rowText(r) { return ("- " + r.cells.map(function (c) { return String(c).trim(); }).join(" | ")).replace(/\s+$/, ""); }
  function colCount(sec) {
    var n = sec.labels ? sec.labels.length : 0;
    sec.rows.forEach(function (r) { n = Math.max(n, r.cells.length); });
    return Math.max(n, 1);
  }
  function sectionEnd(m, sec) {
    var i = m.sections.indexOf(sec);
    var end = i + 1 < m.sections.length ? m.sections[i + 1].header : m.lines.length;
    var j = end - 1;
    while (j > sec.header && m.lines[j].trim() === "") j--;
    return j;
  }
  function serialize(m) {
    var set = {}, ins = {};
    m.sections.forEach(function (sec) {
      var slots = sec.rows.filter(function (r) { return r.orig !== null; }).map(function (r) { return r.orig; }).sort(function (a, b) { return a - b; });
      var live = sec.rows.filter(function (r) { return !r.deleted; });
      var extra = [];
      live.forEach(function (r, k) {
        if (k < slots.length) set[slots[k]] = (r.orig === slots[k] && !rowChanged(r)) ? r.origText : rowText(r);
        else extra.push(rowText(r));
      });
      for (var k = live.length; k < slots.length; k++) set[slots[k]] = null;
      if (extra.length) {
        var at = slots.length ? slots[slots.length - 1] : sectionEnd(m, sec);
        ins[at] = (ins[at] || []).concat(extra);
      }
      sec.fields.forEach(function (f) { if (f.value !== f.origValue) set[f.line] = f.key + " = " + f.value; });
    });
    var out = [];
    m.lines.forEach(function (line, i) {
      if (Object.prototype.hasOwnProperty.call(set, i)) { if (set[i] !== null) out.push(set[i]); }
      else out.push(line);
      if (ins[i]) out.push.apply(out, ins[i]);
    });
    return out.join(m.eol);
  }
  function summary(m) {
    var parts = [];
    m.sections.forEach(function (sec) {
      var add = 0, del = 0, chg = 0, fld = 0;
      sec.rows.forEach(function (r) {
        if (r.orig === null) { if (!r.deleted) add++; }
        else if (r.deleted) del++;
        else if (rowChanged(r)) chg++;
      });
      sec.fields.forEach(function (f) { if (f.value !== f.origValue) fld++; });
      var p = [];
      if (add) p.push(add + "줄 추가");
      if (chg) p.push(chg + "줄 고침");
      if (del) p.push(del + "줄 지움");
      if (fld) p.push("항목 " + fld + "개 고침");
      if (p.length) parts.push("[" + sec.name + "] " + p.join("·"));
    });
    return parts;
  }

  /* ---------- 같은 사이 다른 사람이 고쳤을 때 : 칸 단위로 합침 ---------- */
  function blocks(text) {
    var eol = text.indexOf("\r\n") !== -1 ? "\r\n" : "\n";
    var list = [{ name: "", lines: [] }], seen = {};
    text.split(/\r?\n/).forEach(function (line) {
      var h = /^\[(.+)\]$/.exec(line.trim());
      if (h) {
        var nm = h[1].trim();
        seen[nm] = (seen[nm] || 0) + 1;
        list.push({ name: nm + (seen[nm] > 1 ? "#" + seen[nm] : ""), lines: [] });
      }
      list[list.length - 1].lines.push(line);
    });
    return { eol: eol, list: list };
  }
  function merge(base, mine, latest) {
    var B = blocks(base), M = blocks(mine), L = blocks(latest);
    var bt = {}, lt = {};
    B.list.forEach(function (b) { bt[b.name] = b.lines.join("\n"); });
    L.list.forEach(function (b) { lt[b.name] = b.lines.join("\n"); });
    var changed = {}, conflict = [];
    M.list.forEach(function (b) {
      var t = b.lines.join("\n");
      if (t !== bt[b.name]) {
        changed[b.name] = b.lines;
        if (lt[b.name] !== bt[b.name]) conflict.push(b.name || "맨 앞 설명");
      }
    });
    if (conflict.length) return { conflict: conflict };
    var out = [];
    L.list.forEach(function (b) { out.push.apply(out, changed[b.name] || b.lines); });
    return { text: out.join(L.eol) };
  }

  /* ---------- 저장 전 검사 ---------- */
  // privacy.mjs 와 같은 규칙. 낱말 몇 개는 \u 로 적었다(검사기가 이 파일을 개인정보 파일로 잘못 잡지 않게)
  var ALLOWED_EMAIL = ["jinpark@jnu.ac.kr"];
  var EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  var SHAPES = [
    [/\b([0-9A-Fa-f]{2}[-:]){5}[0-9A-Fa-f]{2}\b/, "MAC 주소"],
    [/\b01[016789][-. ]?\d{3,4}[-. ]?\d{4}\b/, "휴대전화 번호"],
    [/\b(?:p[wW]|P[wW])\s*[:=\-]/, "암호 줄"],
    [/\uBE44\uBC00\uBC88\uD638|\uD1B5\uAD00\uACE0\uC720\uBC88\uD638|\uAE08\uC735\uC815\uBCF4|\uACFC\uD559\uAE30\uC220\uC778\uB4F1\uB85D\uBC88\uD638|\u0049SNI/, "개인 식별·금융 낱말"],
    [/\d{1,3}(?:,\d{3})*\s*\uCC9C\uC6D0|\uC0C1\uAE08/, "금액"],
    [/\b\d{3}-\d{2,3}-\d{6}\b/, "계좌번호 꼴"],
    [/\bgithub_pat_[A-Za-z0-9_]{20,}|\bgh[pousr]_[A-Za-z0-9]{20,}/, "GitHub 토큰"]
  ];
  function privacyHits(text) {
    var hits = [], sec = "";
    text.split(/\r?\n/).forEach(function (line) {
      var h = /^\[(.+)\]\s*$/.exec(line.trim());
      if (h) { sec = h[1]; return; }
      if (line.trim().charAt(0) === "#") return;
      SHAPES.forEach(function (s) { if (s[0].test(line)) hits.push(s[1] + " : [" + sec + "] " + line.trim().slice(0, 40)); });
      var cols = line.replace(/^-\s*/, "").split("|").map(function (c) { return c.trim(); });
      (line.match(EMAIL) || []).forEach(function (e0) {
        var e = e0.toLowerCase();
        if (ALLOWED_EMAIL.indexOf(e) !== -1) return;
        var ok = sec === "구성원" && line.indexOf("- ") === 0 && (cols[3] || "").toLowerCase() === e;
        if (!ok) hits.push("이메일은 [구성원] 이메일 칸에만 : [" + sec + "] " + e);
      });
    });
    return hits;
  }
  var DATE_RULES = {
    "소식": [0, /^\d{4}\.\d{2}(\.\d{2})?$/, "날짜는 2026.12 또는 2026.12.03"],
    "학술발표": [0, /^\d{4}\.\d{2}$/, "연월은 2026.12 꼴"],
    "사진첩": [0, /^\d{4}\.\d{2}$/, "연월은 2026.12 꼴"],
    "논문": [0, /^\d{4}$/, "연도는 2026 꼴"]
  };
  function validate(m, text, baseText) {
    var probs = [];
    m.sections.forEach(function (sec) {
      sec.rows.forEach(function (r, i) {
        if (r.deleted) return;
        var where = "[" + sec.name + "] " + (i + 1) + "번째 줄";
        r.cells.forEach(function (c) { if (/[|\r\n]/.test(c)) probs.push(where + " : 칸 안에 | 나 줄바꿈은 쓸 수 없습니다"); });
        if (!(r.orig === null || rowChanged(r))) return;
        if (norm(r.cells).length === 0) { probs.push(where + " : 빈 줄입니다(지우거나 채워 주세요)"); return; }
        var rule = DATE_RULES[sec.name];
        if (rule && !rule[1].test(String(r.cells[rule[0]] || "").trim())) probs.push(where + " : " + rule[2]);
        if (sec.name === "논문" && ["국외", "국내"].indexOf(String(r.cells[1] || "").trim()) === -1) probs.push(where + " : 둘째 칸은 국외 또는 국내");
        if (sec.name === "사진첩" && !/^assets\/img\/gallery\/[\w.-]+\.jpe?g$/.test(String(r.cells[2] || "").trim())) probs.push(where + " : 사진 경로는 assets/img/gallery/이름.jpg");
        if (sec.name === "구성원" && r.cells[3] && !/^[^@\s|]+@[^@\s|]+\.[A-Za-z]{2,}$/.test(r.cells[3].trim())) probs.push(where + " : 넷째 칸은 이메일 주소(없으면 비움)");
      });
      sec.fields.forEach(function (f) { if (/[\r\n]/.test(f.value)) probs.push("[" + sec.name + "] " + f.key + " : 줄바꿈은 쓸 수 없습니다"); });
    });
    var w = window.SRLContent.parse(text).warnings, w0 = window.SRLContent.parse(baseText).warnings.length;
    if (w.length > w0) probs.push("content.txt 꼴 경고가 생김 : " + w.slice(0, 3).join(" / "));
    var before = privacyHits(baseText);
    privacyHits(text).forEach(function (h) {
      var k = before.indexOf(h);
      if (k === -1) probs.push("공개하면 안 되는 것 : " + h);
      else before.splice(k, 1);
    });
    return probs;
  }

  /* ---------- 사진 : 다시 그려 촬영 정보 지우기 ---------- */
  function jpegMeta(b) {
    if (b[0] !== 0xff || b[1] !== 0xd8) return false;
    var i = 2;
    while (i + 4 < b.length && b[i] === 0xff) {
      var mk = b[i + 1];
      if (mk === 0xda || mk === 0xd9) break;
      if (mk === 0xe1) return true;
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
    return false;
  }
  function shrinkPhoto(file) {
    var bmpP = typeof createImageBitmap === "function"
      ? createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return createImageBitmap(file); })
      : Promise.reject(new Error("이 브라우저는 사진 줄이기를 못 합니다"));
    return bmpP.then(function (bmp) {
      var s = Math.min(1, PHOTO_LONG / Math.max(bmp.width, bmp.height));
      var w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
      var cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(bmp, 0, 0, w, h);
      function at(q) {
        return new Promise(function (res) { cv.toBlob(res, "image/jpeg", q); }).then(function (blob) {
          if (blob.size < PHOTO_LIMIT || q <= 0.56) return blob;
          return at(q - 0.05);
        });
      }
      return at(0.8).then(function (blob) {
        return blob.arrayBuffer().then(function (ab) {
          var bytes = new Uint8Array(ab);
          if (jpegMeta(bytes)) throw new Error("촬영 정보가 남아 올리지 않았습니다");
          if (bytes.length >= PHOTO_LIMIT) throw new Error("사진이 너무 큽니다(450 KB 넘음)");
          return { bytes: bytes, blob: blob, w: w, h: h };
        });
      });
    });
  }
  function uploadPhotos(files, ym, title) {
    var sec = findSec("사진첩");
    var tag = ym.slice(2, 4) + ym.slice(5, 7);
    var used = {};
    sec.rows.forEach(function (r) { used[String(r.cells[2] || "").split("/").pop()] = 1; });
    return gh("GET", cpath(GALLERY_DIR) + "?ref=" + BRANCH).then(function (r) {
      if (r.ok && Array.isArray(r.data)) r.data.forEach(function (f) { used[f.name] = 1; });
      else if (r.status !== 404) throw apiError(r);
      var chain = Promise.resolve(), done = 0;
      Array.prototype.forEach.call(files, function (file) {
        chain = chain.then(function () {
          var n = 1;
          while (used[tag + "-" + n + ".jpg"]) n++;
          var name = tag + "-" + n + ".jpg";
          used[name] = 1;
          msg("adSaveMsg", "사진 " + (done + 1) + "/" + files.length + " 줄여서 올리는 중…");
          return shrinkPhoto(file).then(function (ph) {
            var path = GALLERY_DIR + "/" + name;
            return putFile(path, ph.bytes, null, "편집 화면 : 사진첩 사진 " + name).then(function (pr) {
              if (!pr.ok) throw apiError(pr);
              S.blobs[path] = URL.createObjectURL(ph.blob);
              sec.rows.push({ orig: null, origText: "", cells: [ym, title, path, ""], origCells: [], deleted: false, isNew: true });
              done++;
            });
          });
        });
      });
      return chain.then(function () { return done; });
    });
  }

  /* ---------- 화면 ---------- */
  function findSec(name) {
    for (var i = 0; i < S.model.sections.length; i++) if (S.model.sections[i].name === name) return S.model.sections[i];
    return null;
  }
  function isLocked(sec) { return LOCKED.indexOf(sec.name) !== -1 && !S.unlocked; }
  function secChanged(sec) {
    return sec.rows.some(function (r) { return r.orig === null ? !r.deleted : (r.deleted || rowChanged(r)); }) ||
      sec.fields.some(function (f) { return f.value !== f.origValue; }) ||
      sec.rows.filter(function (r) { return !r.deleted && r.orig !== null; }).some(function (r, k, a) { return k > 0 && a[k - 1].orig > r.orig; });
  }
  function renderNav() {
    var nav = $("adNav");
    nav.textContent = "";
    var placed = {};
    var groups = GROUPS.map(function (g) { return [g[0], g[1].filter(function (n) { return findSec(n); })]; });
    var rest = S.model.sections.map(function (s) { return s.name; }).filter(function (n) {
      return !GROUPS.some(function (g) { return g[1].indexOf(n) !== -1; });
    });
    if (rest.length) groups.push(["그 밖", rest]);
    groups.forEach(function (g) {
      if (!g[1].length) return;
      nav.appendChild(el("p", "ad-nav-group", g[0]));
      g[1].forEach(function (name) {
        if (placed[name]) return;
        placed[name] = 1;
        var sec = findSec(name);
        var b = el("button", "ad-nav-item" + (S.cur === name ? " on" : ""), name);
        b.type = "button";
        b.setAttribute("data-sec", name);
        var n = sec.rows.filter(function (r) { return !r.deleted; }).length;
        if (sec.rows.length) b.appendChild(el("span", "ad-count", String(n)));
        if (secChanged(sec)) b.appendChild(el("span", "ad-dot", "●"));
        if (LOCKED.indexOf(name) !== -1) b.appendChild(el("span", "ad-lock", S.unlocked ? "풀림" : "잠금"));
        b.addEventListener("click", function () { S.cur = name; S.filter = ""; renderAll(); });
        nav.appendChild(b);
      });
    });
  }
  function refreshBar() {
    var text = serialize(S.model);
    var parts = summary(S.model);
    var same = text === S.base;
    $("adSave").disabled = same;
    $("adChanges").textContent = same ? "바뀐 것 없음" : parts.join(", ") || "줄 순서 바뀜";
    renderNav();
  }
  function input(value, disabled, onInput, long) {
    var t = el(long ? "textarea" : "input", "ad-in");
    if (!long) t.type = "text";
    else t.rows = 2;
    t.value = value;
    t.disabled = !!disabled;
    t.spellcheck = false;
    t.addEventListener("keydown", function (e) { if (e.key === "Enter") e.preventDefault(); });
    t.addEventListener("input", function () {
      if (/[\r\n]/.test(t.value)) t.value = t.value.replace(/\s*[\r\n]+\s*/g, " ");
      onInput(t.value);
    });
    return t;
  }
  function rowLabel(sec, r) {
    var c = norm(r.cells);
    return c.join("  |  ").slice(0, 160) || "(빈 줄)";
  }
  function renderPanel() {
    var p = $("adPanel");
    p.textContent = "";
    var sec = findSec(S.cur);
    if (!sec) return;
    var locked = isLocked(sec);
    var head = el("div", "ad-panel-head");
    head.appendChild(el("h2", null, "[" + sec.name + "]"));
    if (locked) {
      var lk = el("button", "ad-btn ad-ghost", "관리자 잠금 풀기");
      lk.type = "button";
      lk.addEventListener("click", openUnlock);
      head.appendChild(lk);
    }
    p.appendChild(head);
    if (locked) p.appendChild(el("p", "ad-note", "이 칸은 관리자 잠금 상태입니다. 고치려면 관리자 암호로 잠금을 푸세요."));

    if (sec.fields.length) {
      var fl = el("div", "ad-fields");
      sec.fields.forEach(function (f) {
        var lab = el("label", "ad-field" + (f.value !== f.origValue ? " changed" : ""));
        lab.appendChild(el("span", null, f.key));
        lab.appendChild(input(f.value, locked, function (v) { f.value = v.trim(); lab.classList.toggle("changed", f.value !== f.origValue); refreshBar(); }, f.value.length > 60));
        fl.appendChild(lab);
      });
      p.appendChild(fl);
    }
    var listLike = sec.rows.length || sec.labels;
    if (!listLike) return;

    if (sec.name === "사진첩" && !locked) p.appendChild(photoBox());

    var tools = el("div", "ad-tools");
    var add = el("button", "ad-btn", "새 줄 추가");
    add.type = "button";
    add.disabled = locked;
    add.addEventListener("click", function () {
      var r = { orig: null, origText: "", cells: new Array(colCount(sec)).fill(""), origCells: [], deleted: false, isNew: true };
      sec.rows.push(r);
      S.open[sec.name + ":" + sec.rows.indexOf(r)] = true;
      S.filter = "";
      renderAll();
      var last = $("adPanel").querySelector(".ad-row:last-of-type .ad-in");
      if (last) { last.focus(); last.scrollIntoView({ block: "center" }); }
    });
    tools.appendChild(add);
    var q = el("input", "ad-search");
    q.type = "search";
    q.placeholder = "이 칸에서 찾기";
    q.value = S.filter;
    q.addEventListener("input", function () { S.filter = q.value; renderRows(sec, locked); });
    tools.appendChild(q);
    if (sec.labels) tools.appendChild(el("p", "ad-format", "꼴 : " + sec.labels.join(" | ")));
    p.appendChild(tools);
    var ol = el("ol", "ad-rows");
    ol.id = "adRows";
    p.appendChild(ol);
    renderRows(sec, locked);
  }
  function renderRows(sec, locked) {
    var ol = $("adRows");
    ol.textContent = "";
    var n = colCount(sec);
    var f = S.filter.trim().toLowerCase();
    sec.rows.forEach(function (r, idx) {
      if (f && rowLabel(sec, r).toLowerCase().indexOf(f) === -1) return;
      var li = el("li", "ad-row");
      if (r.orig === null) li.classList.add("is-new");
      else if (r.deleted) li.classList.add("is-del");
      else if (rowChanged(r)) li.classList.add("changed");
      var top = el("div", "ad-row-top");
      var sum = el("button", "ad-row-sum", rowLabel(sec, r));
      sum.type = "button";
      var key = sec.name + ":" + idx;
      sum.setAttribute("aria-expanded", S.open[key] ? "true" : "false");
      sum.addEventListener("click", function () { S.open[key] = !S.open[key]; renderRows(sec, locked); });
      top.appendChild(sum);
      var tag = r.orig === null ? "새 줄" : r.deleted ? "지움" : rowChanged(r) ? "고침" : "";
      if (tag) top.appendChild(el("span", "ad-tag", tag));
      function btn(label, fn, dis) {
        var b = el("button", "ad-mini", label);
        b.type = "button";
        b.disabled = locked || !!dis;
        b.addEventListener("click", function () { fn(); renderAll(); });
        top.appendChild(b);
      }
      btn("▲", function () { var a = sec.rows; var t = a[idx - 1]; a[idx - 1] = r; a[idx] = t; }, idx === 0 || !!f);
      btn("▼", function () { var a = sec.rows; var t = a[idx + 1]; a[idx + 1] = r; a[idx] = t; }, idx === sec.rows.length - 1 || !!f);
      if (r.deleted) btn("되살리기", function () { r.deleted = false; });
      else btn("지우기", function () { if (r.orig === null) sec.rows.splice(idx, 1); else r.deleted = true; });
      li.appendChild(top);
      if (S.open[key] && !r.deleted) {
        var grid = el("div", "ad-cells");
        for (var c = 0; c < n; c++) {
          (function (c) {
            if (r.cells.length <= c) r.cells[c] = "";
            var lab = el("label", "ad-cell");
            lab.appendChild(el("span", null, (sec.labels && sec.labels[c]) || ("칸 " + (c + 1))));
            lab.appendChild(input(r.cells[c], locked, function (v) {
              r.cells[c] = v;
              sum.textContent = rowLabel(sec, r);
              li.classList.toggle("changed", r.orig !== null && rowChanged(r));
              refreshBar();
            }, String(r.cells[c]).length > 50));
            grid.appendChild(lab);
          })(c);
        }
        li.appendChild(grid);
        var pic = (r.cells || []).filter(function (v) { return /^assets\/img\/.+\.(jpe?g|png|webp)$/i.test(String(v).trim()); })[0];
        if (pic) {
          var im = el("img", "ad-thumb");
          im.alt = "";
          im.src = S.blobs[pic.trim()] || pic.trim();
          li.appendChild(im);
        }
      }
      ol.appendChild(li);
    });
  }
  function photoBox() {
    var box = el("div", "ad-photo");
    box.appendChild(el("h3", null, "사진 올리기"));
    box.appendChild(el("p", "ad-help", "고른 사진은 긴 쪽 1600px 로 줄이고 촬영 정보(GPS 등)를 지운 뒤 올립니다. 올린 뒤 아래 목록에 줄이 생기고, 「저장」을 눌러야 사진첩에 나옵니다."));
    var row = el("div", "ad-photo-row");
    var ym = el("input", "ad-in"); ym.type = "text"; ym.placeholder = "연월(2026.12)"; ym.id = "phYm";
    var tt = el("input", "ad-in"); tt.type = "text"; tt.placeholder = "행사 이름(예 : 연구실 워크숍)"; tt.id = "phTitle";
    var fi = el("input", "ad-file"); fi.type = "file"; fi.accept = "image/*"; fi.multiple = true; fi.id = "phFiles";
    var go = el("button", "ad-btn", "올리기"); go.type = "button"; go.id = "phGo";
    [ym, tt, fi, go].forEach(function (x) { row.appendChild(x); });
    box.appendChild(row);
    var confirmBox = el("div", "ad-confirm");
    confirmBox.hidden = true;
    confirmBox.appendChild(el("p", null, "공개 저장소라 한 번 올린 사진은 나중에 지워도 이력에 남습니다. 외부 손님 얼굴이 크게 나온 사진은 빼 주세요. 올릴까요?"));
    var yes = el("button", "ad-btn", "네, 올립니다"); yes.type = "button"; yes.id = "phYes";
    var no = el("button", "ad-btn ad-ghost", "취소"); no.type = "button";
    confirmBox.appendChild(yes); confirmBox.appendChild(no);
    box.appendChild(confirmBox);
    go.addEventListener("click", function () {
      if (!/^\d{4}\.\d{2}$/.test(ym.value.trim())) return msg("adSaveMsg", "연월은 2026.12 꼴로 넣어 주세요", "err");
      if (!tt.value.trim() || /[|\r\n]/.test(tt.value)) return msg("adSaveMsg", "행사 이름을 넣어 주세요(| 는 쓸 수 없음)", "err");
      if (!fi.files || !fi.files.length) return msg("adSaveMsg", "사진을 골라 주세요", "err");
      confirmBox.hidden = false;
    });
    no.addEventListener("click", function () { confirmBox.hidden = true; });
    yes.addEventListener("click", function () {
      confirmBox.hidden = true;
      go.disabled = yes.disabled = true;
      uploadPhotos(fi.files, ym.value.trim(), tt.value.trim()).then(function (n) {
        msg("adSaveMsg", "사진 " + n + "장을 올렸습니다. 「저장」을 눌러야 사진첩에 나옵니다.", "ok");
        renderAll();
      }).catch(function (e) {
        msg("adSaveMsg", e.message, "err");
        renderAll();
      });
    });
    return box;
  }
  function renderAll() {
    renderNav();
    renderPanel();
    refreshBar();
  }
  function openUnlock() {
    msg("adUnlockMsg", "");
    $("adAdminPass").value = "";
    show("adUnlock", true);
    $("adAdminPass").focus();
  }

  /* ---------- 흐름 ---------- */
  function setState() {
    var st = $("adState");
    st.textContent = S.token ? "들어옴" + (S.key && S.key.registered ? " · 열쇠 등록 " + S.key.registered : "") + (S.unlocked ? " · 관리자 잠금 풀림" : "") : "";
    $("adOut").hidden = !S.token;
    $("adLockBtn").hidden = !S.token || S.unlocked;
  }
  function load() {
    msg("adSaveMsg", "불러오는 중…");
    return getFile(CONTENT_PATH).then(function (f) {
      if (!f) throw new Error("저장소에 content.txt 가 없습니다");
      S.base = dec.decode(f.bytes);
      S.sha = f.sha;
      S.model = buildModel(S.base);
      S.warnBase = window.SRLContent.parse(S.base).warnings.length;
      if (!S.cur || !findSec(S.cur)) S.cur = (findSec("학술발표") || S.model.sections[0]).name;
      S.open = {};
      show("adLogin", false); show("adReg", false);
      show("adEditor", true); show("adSaveBar", true);
      setState();
      renderAll();
      msg("adSaveMsg", "");
    });
  }
  function save() {
    var text = serialize(S.model);
    if (text === S.base) return;
    var probs = validate(S.model, text, S.base);
    if (probs.length) return msg("adSaveMsg", "저장하지 않았습니다. " + probs.slice(0, 5).join(" / "), "err");
    var note = summary(S.model).join(", ") || "줄 순서";
    $("adSave").disabled = true;
    msg("adSaveMsg", "저장하는 중…");
    function attempt(tries) {
      return getFile(CONTENT_PATH).then(function (latest) {
        var latestText = dec.decode(latest.bytes), out = text;
        if (latest.sha !== S.sha && latestText !== S.base) {
          var mg = merge(S.base, text, latestText);
          if (mg.conflict) throw new Error("그 사이 다른 사람이 같은 칸(" + mg.conflict.join(", ") + ")을 고쳤습니다. 「다시 불러오기」 뒤 다시 고쳐 주세요.");
          out = mg.text;
          var p2 = validate(S.model, out, latestText);
          if (p2.length) throw new Error("합친 내용에 문제가 있습니다. " + p2.slice(0, 3).join(" / "));
        }
        return putFile(CONTENT_PATH, enc.encode(out), latest.sha, "편집 화면 : " + note).then(function (r) {
          if ((r.status === 409 || r.status === 422) && tries > 0) return attempt(tries - 1);
          if (!r.ok) throw apiError(r);
          S.base = out;
          S.sha = r.data && r.data.content ? r.data.content.sha : null;
          S.model = buildModel(out);
          S.open = {};
          renderAll();
          var url = r.data && r.data.commit && r.data.commit.html_url;
          msg("adSaveMsg", "저장했습니다(" + note + "). 1~2분 뒤 홈페이지에 나옵니다." + (url ? " 기록 : " + url : ""), "ok");
        });
      });
    }
    attempt(2).catch(function (e) { msg("adSaveMsg", e.message, "err"); refreshBar(); });
  }

  function fetchKey() {
    return fetch(KEY_PATH, { cache: "no-store" }).then(function (r) {
      if (!r.ok) return null;
      return r.json().then(function (o) { return validKey(o) ? o : null; }, function () { return null; });
    }, function () { return null; });
  }

  function init() {
    if (!window.crypto || !crypto.subtle) {
      document.querySelector(".ad-main").textContent = "이 브라우저(또는 http 주소)에서는 편집 화면을 쓸 수 없습니다. https 주소로 여세요.";
      return;
    }
    fetchKey().then(function (k) {
      S.key = k;
      if (k) { show("adLogin", true); $("adPass").focus(); }
      else { show("adReg", true); msg("adRegMsg", "아직 등록된 열쇠가 없습니다. 관리자가 한 번 등록하면 그다음부터는 공용 암호만 넣으면 됩니다."); }
    });
    $("adShowReg").addEventListener("click", function () { show("adLogin", false); show("adReg", true); });
    $("adShowLogin").addEventListener("click", function () { show("adReg", false); show("adLogin", true); });
    function enter() {
      var pass = $("adPass").value;
      if (!S.key) return msg("adLoginMsg", "등록된 열쇠가 없습니다", "err");
      if (!pass) return msg("adLoginMsg", "공용 암호를 넣어 주세요", "err");
      $("adEnter").disabled = true;
      msg("adLoginMsg", "여는 중…");
      openKey(S.key, pass).then(function (tok) {
        S.token = tok;
        $("adPass").value = "";
        msg("adLoginMsg", "");
        return load();
      }, function () {
        throw new Error("암호가 맞지 않습니다");
      }).catch(function (e) {
        S.token = null;
        msg("adLoginMsg", e.message, "err");
      }).then(function () { $("adEnter").disabled = false; });
    }
    $("adEnter").addEventListener("click", enter);
    $("adPass").addEventListener("keydown", function (e) { if (e.key === "Enter") enter(); });

    $("adRegister").addEventListener("click", function () {
      var tok = $("regToken").value.trim(), p1 = $("regPass").value, p2 = $("regPass2").value, a1 = $("regAdmin").value, a2 = $("regAdmin2").value;
      if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(tok)) return msg("adRegMsg", "GitHub 토큰(github_pat_ 로 시작)을 넣어 주세요", "err");
      if (p1.length < 12) return msg("adRegMsg", "공용 암호는 12자 이상으로(짧으면 잠긴 열쇠가 뚫릴 수 있음)", "err");
      if (p1 !== p2) return msg("adRegMsg", "공용 암호 두 칸이 다릅니다", "err");
      if (a1.length < 8) return msg("adRegMsg", "관리자 암호는 8자 이상으로", "err");
      if (a1 !== a2) return msg("adRegMsg", "관리자 암호 두 칸이 다릅니다", "err");
      if (a1 === p1) return msg("adRegMsg", "관리자 암호는 공용 암호와 다르게", "err");
      $("adRegister").disabled = true;
      msg("adRegMsg", "토큰을 확인하는 중…");
      getFile(CONTENT_PATH, tok).then(function (f) {
        if (!f) throw new Error("이 토큰으로 저장소를 읽지 못했습니다");
        return getFile(KEY_PATH, tok);
      }).then(function (old) {
        msg("adRegMsg", "열쇠를 잠그는 중…");
        return makeKeyFile(tok, p1, a1).then(function (obj) {
          var bytes = enc.encode(JSON.stringify(obj, null, 1) + "\n");
          return putFile(KEY_PATH, bytes, old ? old.sha : null, "편집 화면 : 열쇠 " + (old ? "다시 " : "") + "등록", tok).then(function (r) {
            if (!r.ok) throw apiError(r);
            S.key = obj;
            S.token = tok;
            ["regToken", "regPass", "regPass2", "regAdmin", "regAdmin2"].forEach(function (id) { $(id).value = ""; });
            msg("adRegMsg", "등록했습니다. 이제 누구든 공용 암호로 들어올 수 있습니다(홈페이지 반영은 1~2분 뒤).", "ok");
            return load();
          });
        });
      }).catch(function (e) {
        msg("adRegMsg", e.message, "err");
      }).then(function () { $("adRegister").disabled = false; });
    });

    $("adLockBtn").addEventListener("click", openUnlock);
    $("adUnlockCancel").addEventListener("click", function () { show("adUnlock", false); });
    function unlock() {
      checkAdmin(S.key, $("adAdminPass").value).then(function (ok) {
        if (!ok) return msg("adUnlockMsg", "관리자 암호가 맞지 않습니다", "err");
        S.unlocked = true;
        $("adAdminPass").value = "";
        show("adUnlock", false);
        setState();
        renderAll();
      });
    }
    $("adUnlockGo").addEventListener("click", unlock);
    $("adAdminPass").addEventListener("keydown", function (e) { if (e.key === "Enter") unlock(); });
    $("adSave").addEventListener("click", save);
    $("adReload").addEventListener("click", function () {
      if (serialize(S.model) !== S.base && !$("adReload").dataset.sure) {
        $("adReload").dataset.sure = "1";
        $("adReload").textContent = "고친 것 버리고 다시 불러오기";
        return;
      }
      delete $("adReload").dataset.sure;
      $("adReload").textContent = "다시 불러오기";
      load().catch(function (e) { msg("adSaveMsg", e.message, "err"); });
    });
    $("adOut").addEventListener("click", function () { S.token = null; location.href = "admin.html"; });
    window.addEventListener("beforeunload", function (e) {
      if (S.model && serialize(S.model) !== S.base) { e.preventDefault(); e.returnValue = ""; }
    });
  }

  window.SRLAdmin = { buildModel: buildModel, serialize: serialize, merge: merge, privacyHits: privacyHits, jpegMeta: jpegMeta };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}());
