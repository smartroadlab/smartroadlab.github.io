/*
 * content.txt 읽개(파서). 브라우저와 node 양쪽에서 쓴다.
 *
 * 줄의 종류
 *   # ...            설명(무시)
 *   [칸 이름]        칸 시작
 *   항목 = 값        한 줄 항목. 같은 항목을 여러 번 쓰면 줄마다 문단이 된다
 *   - 가 | 나 | 다   목록 한 줄
 * 칸 밖의 줄, 꼴이 맞지 않는 줄은 버리고 warnings 에 남긴다. 한 줄이 틀려도 나머지는 그대로 나온다.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SRLContent = factory();
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function parse(text) {
    var sections = {};
    var order = [];
    var warnings = [];
    var current = null;
    var lines = String(text).replace(/^﻿/, "").split(/\r\n|\r|\n/);

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      var no = i + 1;
      if (line === "" || line.charAt(0) === "#") continue;

      var head = /^\[(.+)\]$/.exec(line);
      if (head) {
        current = head[1].trim();
        if (!sections[current]) {
          sections[current] = { fields: {}, items: [] };
          order.push(current);
        }
        continue;
      }
      if (current === null) {
        warnings.push(no + "번째 줄 : [칸 이름] 보다 먼저 나와 건너뜀");
        continue;
      }
      if (line.charAt(0) === "-") {
        var body = line.slice(1).trim();
        if (body === "") {
          warnings.push(no + "번째 줄 : 빈 목록 줄이라 건너뜀");
          continue;
        }
        sections[current].items.push(body.split("|").map(function (s) { return s.trim(); }));
        continue;
      }
      var eq = line.indexOf("=");
      if (eq > 0) {
        var key = line.slice(0, eq).trim();
        var value = line.slice(eq + 1).trim();
        var fields = sections[current].fields;
        if (Object.prototype.hasOwnProperty.call(fields, key) && fields[key] !== "") {
          if (value !== "") fields[key] += "\n" + value;
        } else {
          fields[key] = value;
        }
        continue;
      }
      warnings.push(no + "번째 줄 : 꼴을 알 수 없어 건너뜀 (" + line.slice(0, 30) + ")");
    }
    return { sections: sections, order: order, warnings: warnings };
  }

  /* 2026.12 · 2026.12.03 · 2026.1 · 2026-12 · 2026 을 정렬용 숫자로 */
  function dateKey(s) {
    var m = /^(\d{4})(?:[.\-/ ]\s*(\d{1,2}))?(?:[.\-/ ]\s*(\d{1,2}))?/.exec(String(s || "").trim());
    if (!m) return -1;
    return Number(m[1]) * 10000 + Number(m[2] || 0) * 100 + Number(m[3] || 0);
  }

  /* 화면에 보일 날짜 : 2023.04 꼴로 맞춤 */
  function dateLabel(s) {
    var m = /^(\d{4})(?:[.\-/ ]\s*(\d{1,2}))?(?:[.\-/ ]\s*(\d{1,2}))?/.exec(String(s || "").trim());
    if (!m) return String(s || "").trim();
    var out = m[1];
    if (m[2]) out += "." + ("0" + m[2]).slice(-2);
    if (m[3]) out += "." + ("0" + m[3]).slice(-2);
    return out;
  }

  return { parse: parse, dateKey: dateKey, dateLabel: dateLabel };
}));
