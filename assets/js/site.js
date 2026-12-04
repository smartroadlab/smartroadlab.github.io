/*
 * content.txt 를 읽어 화면을 채운다. 글은 모두 textContent 로 넣어 꼴이 깨지지 않게 한다.
 * 내용은 content.txt 에서만 고친다. 이 파일은 손댈 일이 없다.
 */
(function () {
  "use strict";

  var NEWS_PAGE = 8;            // 소식은 처음에 이만큼만 보이고 「더 보기」로 나머지
  var C = window.SRLContent;
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  /* 사람이 붙여 넣은 주소에 한글·빈칸이 있으면 인코딩. http(s) 만 받음 */
  function safeUrl(u) {
    u = String(u || "").trim();
    if (!/^https?:\/\//i.test(u)) return "";
    return /[\sㄱ-힝]/.test(u) ? encodeURI(u) : u;
  }
  /* 사이트 안 그림 경로 : 상대 경로만 */
  function safeLocal(p) {
    p = String(p || "").trim();
    if (p === "" || /^[a-z]+:/i.test(p) || p.charAt(0) === "/" || p.indexOf("..") !== -1) return "";
    return p;
  }
  function isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || "").trim()); }

  function linkBtn(label, href, cls) {
    var a = el("a", "btn " + (cls || "btn-line"), label);
    a.href = href;
    if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }

  function hideIfEmpty(block, hasContent) { if (block) block.hidden = !hasContent; }

  function render(doc) {
    var S = doc.sections;
    var sec = function (name) { return S[name] || { fields: {}, items: [] }; };
    var field = function (name, key) { return (sec(name).fields[key] || "").trim(); };

    /* data-bind="칸.항목" : 한 줄 글 */
    Array.prototype.forEach.call(document.querySelectorAll("[data-bind]"), function (n) {
      var spec = n.getAttribute("data-bind");
      var dot = spec.indexOf(".");
      var v = field(spec.slice(0, dot), spec.slice(dot + 1));
      if (v !== "") n.textContent = v.split("\n").join(" ");
      else if (n.textContent.trim() === "") n.hidden = true;
    });
    /* data-paragraphs="칸.항목" : 줄마다 문단 */
    Array.prototype.forEach.call(document.querySelectorAll("[data-paragraphs]"), function (n) {
      var spec = n.getAttribute("data-paragraphs");
      var dot = spec.indexOf(".");
      field(spec.slice(0, dot), spec.slice(dot + 1)).split("\n").forEach(function (p) {
        if (p.trim()) n.appendChild(el("p", null, p.trim()));
      });
    });
    var labName = field("연구실", "이름");
    if (labName) document.title = "전남대학교 " + labName;

    /* 연구분야 : 「이름 | 한 줄 설명 | 세부」 또는 「이름 | 세부」 */
    var fields = sec("연구분야").items;
    var fieldList = $("fieldList");
    fields.forEach(function (it, i) {
      var card = el("article", "field-card");
      card.appendChild(el("span", "field-no", ("0" + (i + 1)).slice(-2)));
      card.appendChild(el("h3", null, it[0] || ""));
      var desc = it.length > 2 ? it[1] : "";
      var points = it.length > 2 ? it.slice(2).join(", ") : (it[1] || "");
      if (desc) card.appendChild(el("p", "field-desc", desc));
      var list = el("ul", "field-points");
      points.split(/\s*[,，]\s*/).forEach(function (t) {
        if (t) list.appendChild(el("li", null, t));
      });
      card.appendChild(list);
      fieldList.appendChild(card);
    });
    hideIfEmpty(fieldList, fields.length > 0);

    /* 연혁 */
    var hist = sec("연혁").items.slice().sort(function (a, b) { return C.dateKey(a[0]) - C.dateKey(b[0]); });
    hist.forEach(function (it) {
      var li = el("li");
      li.appendChild(el("span", "tl-date", C.dateLabel(it[0])));
      li.appendChild(el("span", "tl-text", it.slice(1).join(" ")));
      $("historyList").appendChild(li);
    });
    hideIfEmpty($("historyBlock"), hist.length > 0);

    /* 지도교수 */
    var photo = safeLocal(field("지도교수", "사진"));
    if (photo) {
      var img = $("profPhoto").querySelector("img");
      img.src = photo;
      img.alt = field("지도교수", "이름") + " 교수 사진";
      $("profPhoto").classList.add("has-photo");
    }
    var meta = [field("지도교수", "소속"), field("지도교수", "역할")].filter(Boolean).join(" · ");
    $("profMeta").textContent = meta;
    var mail = field("지도교수", "이메일");
    if (isEmail(mail)) $("profLinks").appendChild(linkBtn(mail, "mailto:" + mail, "btn-primary"));
    var deptUrl = safeUrl(field("지도교수", "학과 소개"));
    if (deptUrl) $("profLinks").appendChild(linkBtn("학과 교수 소개", deptUrl));
    [["학력 및 경력", "careerList", "careerBlock"], ["주요 연구분야", "profFieldList", "profFieldBlock"]].forEach(function (x) {
      var items = sec(x[0]).items;
      items.forEach(function (it) { $(x[1]).appendChild(el("li", null, it.join(" "))); });
      hideIfEmpty($(x[2]), items.length > 0);
    });
    hideIfEmpty($("professor"), field("지도교수", "이름") !== "");

    drawAchievements(sec);

    /* 소식 : 날짜 내림차순, 같은 날짜는 적힌 순서 */
    var news = sec("소식").items.map(function (it, i) {
      return { date: it[0] || "", cat: it.length > 2 ? it[1] : "", text: it.length > 2 ? it.slice(2).join(" | ") : (it[1] || ""), i: i };
    }).sort(function (a, b) { return (C.dateKey(b.date) - C.dateKey(a.date)) || (a.i - b.i); });
    var cats = [];
    news.forEach(function (n) { if (n.cat && cats.indexOf(n.cat) === -1) cats.push(n.cat); });
    var state = { cat: "전체", all: false };

    function drawNews() {
      var list = $("newsList");
      list.textContent = "";
      var pool = news.filter(function (n) { return state.cat === "전체" || n.cat === state.cat; });
      var shown = state.all ? pool : pool.slice(0, NEWS_PAGE);
      shown.forEach(function (n) {
        var li = el("li", "news-item");
        li.setAttribute("data-cat", n.cat);
        li.appendChild(el("time", "news-date", C.dateLabel(n.date)));
        if (n.cat) li.appendChild(el("span", "news-cat", n.cat));
        li.appendChild(el("p", "news-text", n.text));
        list.appendChild(li);
      });
      var more = $("newsMore");
      more.hidden = pool.length <= NEWS_PAGE;
      more.textContent = state.all ? "접기" : "더 보기 (" + (pool.length - NEWS_PAGE) + "건)";
      more.setAttribute("aria-expanded", state.all ? "true" : "false");
      Array.prototype.forEach.call($("newsFilter").children, function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-cat") === state.cat ? "true" : "false");
      });
    }
    ["전체"].concat(cats).forEach(function (c) {
      var count = c === "전체" ? news.length : news.filter(function (n) { return n.cat === c; }).length;
      var b = el("button", "chip");
      b.type = "button";
      b.setAttribute("data-cat", c);
      b.appendChild(document.createTextNode(c + " "));
      b.appendChild(el("span", "chip-count", String(count)));
      b.addEventListener("click", function () { state.cat = c; state.all = false; drawNews(); });
      $("newsFilter").appendChild(b);
    });
    $("newsMore").addEventListener("click", function () {
      state.all = !state.all;
      drawNews();
      if (!state.all) $("news").scrollIntoView({ behavior: "smooth" });
    });
    $("newsFilter").hidden = cats.length < 2;
    drawNews();
    hideIfEmpty($("news"), news.length > 0);

    /* 구성원 : 이름 | 직함 | 소속·과정 | 이메일 | 사진. 넷째 칸부터는 꼴(이메일·그림 경로)로 알아본다 */
    var members = sec("구성원").items;
    members.forEach(function (it) {
      var li = el("li", "member");
      var name = it[0] || "";
      var rest = it.slice(3);
      var mail = rest.filter(isEmail)[0] || "";
      var pic = rest.map(safeLocal).filter(function (p) { return /\.(jpe?g|png|webp)$/i.test(p); })[0] || "";
      var av = el("span", "avatar");
      if (pic) {
        var im = el("img");
        im.src = pic;
        im.alt = name + " 사진";
        im.loading = "lazy";
        av.appendChild(im);
        av.classList.add("has-photo");
      } else {
        av.textContent = name.charAt(0);
      }
      li.appendChild(av);
      var box = el("div", "member-body");
      var h = el("h3", "member-name", name);
      if (it[1]) h.appendChild(el("span", "member-role", it[1]));
      box.appendChild(h);
      if (it[2]) box.appendChild(el("p", "member-info", it[2]));
      if (mail) {
        var a = el("a", "member-mail", mail.trim());
        a.href = "mailto:" + mail.trim();
        box.appendChild(a);
      }
      li.appendChild(box);
      $("memberList").appendChild(li);
    });
    hideIfEmpty($("memberList"), members.length > 0);

    /* 졸업생 : 이름 | 학위 | 졸업 연월 | 학과 | 학위논문 | 지금 하는 곳. 박사 → 석사 → 수료, 그 안에서 최근 졸업 먼저 */
    var alumni = sec("졸업생").items.slice();
    function degreeRank(d) { d = d || ""; return /수료/.test(d) ? 2 : /박사/.test(d) ? 0 : 1; }
    alumni.sort(function (a, b) {
      var r = degreeRank(a[1]) - degreeRank(b[1]);
      if (r) return r;
      return (b[2] || "").localeCompare(a[2] || "");
    });
    alumni.forEach(function (it) {
      var li = el("li", "alumnus");
      var head = el("p", "alumnus-head");
      head.appendChild(el("strong", null, it[0] || ""));
      var meta = [it[1], it[2], it[3]].filter(Boolean).join(" · ");
      if (meta) head.appendChild(el("span", "alumnus-meta", meta));
      li.appendChild(head);
      if (it[4]) li.appendChild(el("p", "alumnus-thesis", "학위논문 : " + it[4]));
      if (it[5]) li.appendChild(el("p", "alumnus-now", "근무 : " + it[5]));
      $("alumniList").appendChild(li);
    });
    hideIfEmpty($("alumniBlock"), alumni.length > 0);

    /* 모집 */
    var rec = sec("모집").items;
    rec.forEach(function (it) {
      var li = el("li");
      li.appendChild(el("strong", null, it[0] || ""));
      if (it.length > 1) li.appendChild(el("span", null, it.slice(1).join(" ")));
      $("recruitList").appendChild(li);
    });
    var ask = field("모집", "문의");
    if (ask) $("recruitContact").textContent = "문의 : " + ask;
    hideIfEmpty($("recruit"), rec.length > 0 || field("모집", "안내") !== "");

    /* 찾아오시는 길 */
    var dl = $("contactList");
    ["위치", "주소", "전화", "팩스"].forEach(function (k) {
      var v = field("찾아오시는 길", k);
      if (!v) return;
      dl.appendChild(el("dt", null, k));
      var dd = el("dd");
      if (k === "전화") {
        var t = el("a", null, v);
        t.href = "tel:" + v.replace(/[^\d+]/g, "");
        dd.appendChild(t);
      } else {
        dd.textContent = v;
      }
      dl.appendChild(dd);
    });
    var mapImg = safeLocal(field("찾아오시는 길", "지도 그림"));
    if (mapImg) $("mapImg").src = mapImg; else $("mapLink").hidden = true;
    var firstMap = "";
    [["카카오맵", "카카오맵에서 보기"], ["네이버지도", "네이버 지도에서 보기"]].forEach(function (m) {
      var u = safeUrl(field("찾아오시는 길", m[0]));
      if (!u) return;
      if (!firstMap) firstMap = u;
      $("mapButtons").appendChild(linkBtn(m[1], u));
    });
    if (firstMap) { $("mapLink").href = firstMap; $("mapLink").target = "_blank"; $("mapLink").rel = "noopener"; }

    if (doc.warnings.length && window.console) {
      console.info("content.txt 에서 건너뛴 줄 :\n" + doc.warnings.join("\n"));
    }
  }

  /* ---------- 연구실적 ----------
   * 종류마다 단추 하나(큰 숫자 + 이름). 누르면 그 목록을 연도별로 묶어 보여 준다.
   * 빈 종류는 단추를 만들지 않고, 모두 비면 칸과 메뉴를 숨긴다. */
  var ACH_PAGE = 12;
  var PI_NAMES = /^(박제진|Je Jin Park|Jejin Park|Je-Jin Park|Park, Je-Jin)$/;

  function authorLine(text) {
    var p = el("p", "ach-authors");
    var parts = String(text || "").split(/(\s*[·,]\s*)/);
    parts.forEach(function (s) {
      if (!s) return;
      if (PI_NAMES.test(s.trim())) p.appendChild(el("strong", null, s));
      else p.appendChild(document.createTextNode(s));
    });
    return p;
  }

  function drawAchievements(sec) {
    var papers = sec("논문").items;
    var kinds = [
      { key: "intl", label: "국외 논문", rows: papers.filter(function (it) { return it[1] === "국외"; }),
        item: function (it) { return { date: it[0], title: it[3], authors: it[2], venue: it[4], link: it[5] }; } },
      { key: "dom", label: "국내 논문", rows: papers.filter(function (it) { return it[1] === "국내"; }),
        item: function (it) { return { date: it[0], title: it[3], authors: it[2], venue: it[4], link: it[5] }; } },
      { key: "talk", label: "학술발표", rows: sec("학술발표").items,
        item: function (it) { return { date: it[0], title: it[3], authors: it[2], venue: it[1] }; } },
      { key: "proj", label: "연구과제", rows: sec("연구과제").items,
        item: function (it) { return { date: it[0], title: it[1], venue: it[2], period: it[0] }; } },
      { key: "book", label: "저서", rows: sec("저서").items,
        item: function (it) { return { date: it[0], title: it[1], venue: it[2], authors: it[3] }; } },
      { key: "pat", label: "특허", rows: sec("특허").items,
        item: function (it) { return { date: it[0], title: it[2], venue: [it[1], it[3]].filter(Boolean).join(" "), authors: it[4] }; } },
      { key: "prog", label: "프로그램", rows: sec("프로그램").items,
        item: function (it) { return { date: it[0], title: it[1], venue: it[2] }; } }
    ].filter(function (k) { return k.rows.length > 0; });

    var tabs = $("achTabs");
    var state = { key: kinds.length ? kinds[0].key : "", all: false };
    if (!kinds.length) {
      $("achievements").hidden = true;
      var nav = document.querySelector('#gnb a[href="#achievements"]');
      if (nav) nav.hidden = true;
      return;
    }

    function draw() {
      var k = kinds.filter(function (x) { return x.key === state.key; })[0];
      var list = k.rows.map(function (it, i) { var o = k.item(it); o.i = i; return o; })
        .sort(function (a, b) { return (C.dateKey(b.date) - C.dateKey(a.date)) || (a.i - b.i); });
      var shown = state.all ? list : list.slice(0, ACH_PAGE);
      var panel = $("achPanel");
      panel.textContent = "";
      var year = null, ol = null;
      shown.forEach(function (o) {
        var y = String(o.date || "").slice(0, 4);
        if (y !== year) {
          year = y;
          var grp = el("div", "ach-year");
          grp.appendChild(el("h3", "ach-year-label", y));
          ol = el("ol", "ach-list");
          grp.appendChild(ol);
          panel.appendChild(grp);
        }
        var li = el("li", "ach-item");
        li.appendChild(el("p", "ach-title", o.title || ""));
        if (o.authors) li.appendChild(authorLine(o.authors));
        var meta = el("p", "ach-venue");
        if (o.period && k.key === "proj") meta.appendChild(el("span", "ach-period", o.period));
        if (o.venue) meta.appendChild(document.createTextNode(o.venue));
        var url = safeUrl(o.link);
        if (url) {
          var a = el("a", "ach-link", "DOI");
          a.href = url; a.target = "_blank"; a.rel = "noopener";
          a.setAttribute("aria-label", "DOI : " + (o.title || ""));
          meta.appendChild(a);
        }
        if (meta.childNodes.length) li.appendChild(meta);
        ol.appendChild(li);
      });
      var more = $("achMore");
      more.hidden = list.length <= ACH_PAGE;
      more.textContent = state.all ? "접기" : "더 보기 (" + (list.length - ACH_PAGE) + "건)";
      more.setAttribute("aria-expanded", state.all ? "true" : "false");
      Array.prototype.forEach.call(tabs.children, function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-key") === state.key ? "true" : "false");
      });
    }

    kinds.forEach(function (k) {
      var b = el("button", "ach-tab");
      b.type = "button";
      b.setAttribute("data-key", k.key);
      b.appendChild(el("span", "ach-num", String(k.rows.length)));
      b.appendChild(el("span", "ach-label", k.label));
      b.addEventListener("click", function () { state.key = k.key; state.all = false; draw(); });
      tabs.appendChild(b);
    });
    $("achMore").addEventListener("click", function () {
      state.all = !state.all;
      draw();
      if (!state.all) $("achievements").scrollIntoView({ behavior: "smooth" });
    });
    draw();
  }

  function showError(msg) {
    var box = $("loadError");
    box.textContent = msg;
    box.hidden = false;
  }

  /* 머리글 : 첫 화면을 지나면 흰 바탕, 지금 보는 칸 강조, 모바일 메뉴 */
  function chrome() {
    $("year").textContent = String(new Date().getFullYear());
    var bar = $("topbar");
    var onScroll = function () { bar.classList.toggle("solid", window.scrollY > 40); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    var toggle = $("menuToggle");
    var setMenu = function (open) {
      document.body.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    };
    toggle.addEventListener("click", function () { setMenu(!document.body.classList.contains("menu-open")); });
    Array.prototype.forEach.call(document.querySelectorAll("#gnb a"), function (a) {
      a.addEventListener("click", function () { setMenu(false); });
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

    if ("IntersectionObserver" in window) {
      var links = {};
      Array.prototype.forEach.call(document.querySelectorAll("#gnb a"), function (a) { links[a.getAttribute("href").slice(1)] = a; });
      // 화면 가운데 띠에 들어온 칸을 강조. 첫 화면(home)이 들어오면 모두 끔
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          Object.keys(links).forEach(function (k) { links[k].classList.toggle("on", k === en.target.id); });
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      Object.keys(links).concat(["home"]).forEach(function (k) { if ($(k)) io.observe($(k)); });
    }
  }

  chrome();

  fetch("content.txt", { cache: "no-cache" })
    .then(function (r) {
      if (!r.ok) throw new Error("content.txt 를 찾지 못했습니다 (" + r.status + ")");
      return r.text();
    })
    .then(function (text) {
      render(C.parse(text));
      document.body.setAttribute("data-ready", "1");
    })
    .catch(function (err) {
      var local = location.protocol === "file:";
      showError(local
        ? "내용 파일(content.txt)을 읽지 못했습니다. index.html 을 더블클릭해 열면 브라우저 보안 때문에 이렇게 됩니다. 폴더의 미리보기.bat 으로 여세요."
        : "내용 파일(content.txt)을 읽지 못했습니다. " + err.message);
      document.body.setAttribute("data-ready", "error");
    });
})();
