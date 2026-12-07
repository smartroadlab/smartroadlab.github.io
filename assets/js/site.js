/*
 * content.txt 를 읽어 화면을 채운다. 글은 모두 textContent 로 넣어 꼴이 깨지지 않게 한다.
 * 내용은 content.txt 에서만 고친다. 메뉴(쪽·하위 칸)는 아래 MENU 한 곳에만 있다.
 *
 * 쪽 구성 : index.html(홈) + 메뉴 쪽 다섯. 메뉴 쪽은 「쪽.html#하위칸」 꼴 주소로 하위 칸 하나씩 보여 준다.
 * 머리글·펼침 메뉴·왼쪽 하위 메뉴·현재 위치·바닥글은 모든 쪽에서 이 파일이 똑같이 그린다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;   // 검사 스크립트가 MENU 를 읽을 때
  else api.start();
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var LAB = "전남대학교 스마트도로연구실";
  /* subs 가 문자열이면 그 이름의 content.txt 칸 목록에서 하위 칸을 만든다(연구분야 이름이 곧 하위 메뉴) */
  var MENU = [
    { page: "about", label: "연구실 소개", en: "About", subs: [
      { id: "intro", label: "소개" },
      { id: "history", label: "연혁" },
      { id: "contact", label: "찾아오시는 길" }] },
    { page: "research", label: "연구분야", en: "Research", subs: "연구분야" },
    { page: "members", label: "구성원", en: "Members", subs: [
      { id: "professor", label: "지도교수" },
      { id: "faculty", label: "연구교수" },
      { id: "students", label: "대학원생" },
      { id: "alumni", label: "졸업생·수료생" }] },
    { page: "publications", label: "연구실적", en: "Publications", subs: [
      { id: "intl", label: "국외 논문" },
      { id: "dom", label: "국내 논문" },
      { id: "talk", label: "학술발표" },
      { id: "proj", label: "연구과제" },
      { id: "book", label: "저서" },
      { id: "pat", label: "특허" },
      { id: "prog", label: "프로그램" }] },
    { page: "news", label: "소식", en: "News", subs: [
      { id: "news", label: "연구실 소식" },
      { id: "gallery", label: "사진첩" },
      { id: "recruit", label: "대학원 모집" }] }
  ];
  /* 2026-12-04 까지 쓰던 한 쪽짜리 주소(index.html#칸)를 새 쪽으로 */
  var OLD_HASH = {
    about: "research.html", professor: "members.html#professor", achievements: "publications.html",
    news: "news.html#news", members: "members.html#students", recruit: "news.html#recruit", contact: "about.html#contact"
  };

  var NEWS_PAGE = 15;            // 소식 쪽은 처음에 이만큼, 「더 보기」로 나머지
  var GALLERY_PAGE = 6;          // 사진첩은 처음에 행사 이만큼, 「더 보기」로 나머지
  var HOME_NEWS = 5;             // 홈의 최근 소식
  var HOME_PAPERS = 5;           // 홈의 최근 논문
  var PI_NAMES = /^(박제진|Je Jin Park|Jejin Park|Je-Jin Park|Park, Je-Jin)$/;
  /* 소식 구분 색 : 달력 칸·구분 글자 상자·거르기 단추가 같은 색(CSS c-*, tone-*). 그 밖의 구분은 회색 */
  var CAT_TONE = { "학술대회": "talk", "논문게재": "paper", "수상": "award", "행사": "event", "졸업": "grad" };
  function catTone(c) { return CAT_TONE[c] || "etc"; }

  var C, $ = function (id) { return document.getElementById(id); };
  var PAGE = "", CUR = null, SUBS = [];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function link(href, cls, text) { var a = el("a", cls, text); a.href = href; return a; }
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
  function isPic(s) { return /\.(jpe?g|png|webp)$/i.test(String(s || "").trim()); }
  function linkBtn(label, href, cls) {
    var a = link(href, "btn " + (cls || "btn-line"), label);
    if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }
  function hideIfEmpty(block, hasContent) { if (block) block.hidden = !hasContent; }
  function each(sel, fn, scope) { Array.prototype.forEach.call((scope || document).querySelectorAll(sel), fn); }

  /* ---------- 머리글·바닥글 : 모든 쪽 같음 ---------- */
  function subHref(m, s) { return m.page + ".html#" + s.id; }

  function drawHeader() {
    var bar = $("topbar");
    var inner = el("div", "wrap topbar-inner");
    var brand = link("index.html", "brand");
    brand.setAttribute("aria-label", LAB + " 홈");
    var logo = el("img");
    logo.src = "assets/img/signature.png"; logo.alt = LAB; logo.width = 466; logo.height = 96;
    brand.appendChild(logo);
    inner.appendChild(brand);

    var toggle = el("button", "menu-toggle");
    toggle.id = "menuToggle"; toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-controls", "gnb");
    toggle.appendChild(el("span", "sr", "메뉴"));
    for (var i = 0; i < 3; i++) toggle.appendChild(el("span", "bar"));
    inner.appendChild(toggle);

    var nav = el("nav", "gnb");
    nav.id = "gnb"; nav.setAttribute("aria-label", "주 메뉴");
    var ul = el("ul", "gnb-list");
    MENU.forEach(function (m) {
      var li = el("li", "gnb-item");
      li.setAttribute("data-page", m.page);
      var top = link(m.page + ".html", "gnb-top", m.label);
      if (m.page === PAGE) { top.classList.add("on"); top.setAttribute("aria-current", "page"); }
      li.appendChild(top);
      var sub = el("ul", "gnb-sub");
      sub.setAttribute("data-page", m.page);
      fillSubList(sub, m, "gnb-sub-link");
      li.appendChild(sub);
      ul.appendChild(li);
    });
    nav.appendChild(ul);
    inner.appendChild(nav);
    bar.appendChild(inner);

    var setMenu = function (open) {
      document.body.classList.toggle("menu-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    };
    toggle.addEventListener("click", function () { setMenu(!document.body.classList.contains("menu-open")); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
    var onScroll = function () { bar.classList.toggle("solid", window.scrollY > 10); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* 펼침 메뉴·왼쪽 메뉴에 하위 칸 링크를 넣는다. 연구분야처럼 content.txt 로 정해지는 것은 읽은 뒤에 채운다 */
  function fillSubList(ul, m, cls) {
    ul.textContent = "";
    if (typeof m.subs === "string") return;
    m.subs.forEach(function (s) {
      var li = el("li");
      li.setAttribute("data-sub", s.id);
      li.appendChild(link(subHref(m, s), cls, s.label));
      ul.appendChild(li);
    });
  }

  function drawFooter() {
    var f = $("footer");
    var w = el("div", "wrap footer-inner");
    var left = el("div", "footer-main");
    left.appendChild(el("p", "footer-name", LAB));
    var addr = el("p", "footer-line");
    [["주소", "찾아오시는 길.주소"], ["위치", "찾아오시는 길.위치"]].forEach(function (x) {
      var s = el("span", "footer-item");
      s.setAttribute("data-bind", x[1]);
      addr.appendChild(s);
    });
    left.appendChild(addr);
    var tel = el("p", "footer-line");
    [["전화", "찾아오시는 길.전화"], ["팩스", "찾아오시는 길.팩스"]].forEach(function (x) {
      var s = el("span", "footer-item");
      s.appendChild(el("span", "footer-key", x[0]));
      var v = el("span", null);
      v.setAttribute("data-bind", x[1]);
      s.appendChild(v);
      tel.appendChild(s);
    });
    left.appendChild(tel);
    w.appendChild(left);
    var nav = el("nav", "footer-nav");
    nav.setAttribute("aria-label", "바닥 메뉴");
    MENU.forEach(function (m) { nav.appendChild(link(m.page + ".html", null, m.label)); });
    w.appendChild(nav);
    var copy = el("p", "footer-copy");
    copy.appendChild(document.createTextNode("© "));
    copy.appendChild(el("span", null, String(new Date().getFullYear())));
    copy.appendChild(document.createTextNode(" " + LAB));
    w.appendChild(copy);
    f.appendChild(w);
  }

  /* ---------- 메뉴 쪽의 틀 : 쪽 머리, 왼쪽 하위 메뉴, 현재 위치 ---------- */
  function drawFrame() {
    var m = CUR;
    var hero = $("pageHero");
    var hw = el("div", "wrap");
    hw.appendChild(el("p", "page-hero-en", m.en));
    hw.appendChild(el("h1", "page-hero-title", m.label));
    hero.appendChild(hw);

    var lnb = $("lnb");
    lnb.appendChild(el("p", "lnb-head", m.label));
    var ul = el("ul", "lnb-list");
    ul.setAttribute("data-page", m.page);
    fillSubList(ul, m, "lnb-link");
    lnb.appendChild(ul);
  }

  /* content.txt 를 읽은 뒤 : 연구분야 하위 칸을 채우고, 내용이 빈 하위 칸은 메뉴에서 숨긴다 */
  function settleMenu(doc, emptySubs) {
    MENU.forEach(function (m) {
      if (typeof m.subs === "string") {
        var rows = (doc.sections[m.subs] || { items: [] }).items;
        m.subs = rows.map(function (it, i) { return { id: "field-" + (i + 1), label: it[0] || "" }; });
        each('ul[data-page="' + m.page + '"]', function (ul) {
          fillSubList(ul, m, ul.classList.contains("lnb-list") ? "lnb-link" : "gnb-sub-link");
        });
      }
      m.subs.forEach(function (s) {
        s.hidden = (emptySubs[m.page] || []).indexOf(s.id) !== -1;
        each('ul[data-page="' + m.page + '"] li[data-sub="' + s.id + '"]', function (li) { li.hidden = s.hidden; });
      });
    });
    if (CUR) SUBS = CUR.subs.filter(function (s) { return !s.hidden; });
  }

  /* 주소의 #하위칸 을 보여 준다. 처음 열 때 없는 칸이면 첫 칸.
     쪽 안에서 # 만 바뀔 때(본문 바로가기 #content 등) 하위 칸이 아닌 이름이면 지금 칸을 그대로 둔다 */
  function showSub(scroll, onHashChange) {
    if (!CUR || !SUBS.length) return;
    var want = decodeURIComponent(location.hash.slice(1));
    var hit = SUBS.filter(function (s) { return s.id === want; })[0];
    if (!hit && want && onHashChange) return;
    var sub = hit || SUBS[0];
    each("[data-sub-sec]", function (sec) { sec.hidden = sec.getAttribute("data-sub-sec") !== sub.id; });
    each("#lnb li[data-sub]", function (li) {
      var on = li.getAttribute("data-sub") === sub.id;
      li.classList.toggle("on", on);
      var a = li.querySelector("a");
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    $("pageTitle").textContent = sub.label;
    var cr = $("crumbs");
    cr.textContent = "";
    var ol = el("ol");
    var a1 = el("li"); a1.appendChild(link("index.html", null, "홈")); ol.appendChild(a1);
    var a2 = el("li"); a2.appendChild(link(CUR.page + ".html", null, CUR.label)); ol.appendChild(a2);
    var a3 = el("li", null, sub.label); a3.setAttribute("aria-current", "page"); ol.appendChild(a3);
    cr.appendChild(ol);
    document.body.setAttribute("data-sub", sub.id);
    document.title = sub.label + " | " + CUR.label + " | " + LAB;
    if (scroll) window.scrollTo(0, 0);
  }

  /* ---------- 내용 채우기 ---------- */
  function render(doc) {
    var S = doc.sections;
    var sec = function (name) { return S[name] || { fields: {}, items: [] }; };
    var field = function (name, key) { return (sec(name).fields[key] || "").trim(); };
    var empty = {};
    var markEmpty = function (page, id, isEmpty) { if (isEmpty) (empty[page] = empty[page] || []).push(id); };

    /* data-bind="칸.항목" : 한 줄 글 */
    each("[data-bind]", function (n) {
      var spec = n.getAttribute("data-bind");
      var dot = spec.indexOf(".");
      var v = field(spec.slice(0, dot), spec.slice(dot + 1));
      if (v !== "") n.textContent = v.split("\n").join(" ");
      else if (n.textContent.trim() === "") { n.hidden = true; if (n.parentNode.classList.contains("footer-item")) n.parentNode.hidden = true; }
    });
    /* data-paragraphs="칸.항목" : 줄마다 문단 */
    each("[data-paragraphs]", function (n) {
      var spec = n.getAttribute("data-paragraphs");
      var dot = spec.indexOf(".");
      field(spec.slice(0, dot), spec.slice(dot + 1)).split("\n").forEach(function (p) {
        if (p.trim()) n.appendChild(el("p", null, p.trim()));
      });
    });

    var kinds = achKinds(sec);

    if (PAGE === "index") renderHome(sec, kinds);
    if (PAGE === "about") renderAbout(sec, field);
    if (PAGE === "research") renderResearch(sec);
    if (PAGE === "members") renderMembers(sec, field, markEmpty);
    if (PAGE === "publications") renderPublications(kinds, markEmpty);
    if (PAGE === "news") renderNews(sec, field, markEmpty);

    /* 다른 쪽에서도 메뉴를 같게 하려고, 비는 칸은 내용만 보고 정한다(쪽마다 따로 그리지 않음) */
    markEmpty("members", "faculty", sec("구성원").items.filter(isFaculty).length === 0);
    markEmpty("members", "students", sec("구성원").items.filter(function (it) { return !isFaculty(it); }).length === 0);
    markEmpty("members", "alumni", sec("졸업생").items.length === 0);
    kinds.forEach(function (k) { markEmpty("publications", k.key, k.rows.length === 0); });
    markEmpty("news", "recruit", sec("모집").items.length === 0 && field("모집", "안내") === "");
    markEmpty("news", "gallery", galleryRows(sec).length === 0);
    Object.keys(empty).forEach(function (p) { empty[p] = empty[p].filter(function (v, i, a) { return a.indexOf(v) === i; }); });
    settleMenu(doc, empty);
    showSub(false);

    if (doc.warnings.length && window.console) {
      console.info("content.txt 에서 건너뛴 줄 :\n" + doc.warnings.join("\n"));
    }
  }

  function isFaculty(it) { return /교수/.test(it[1] || ""); }

  function fieldParts(it) {
    return {
      name: it[0] || "",
      desc: it.length > 2 ? it[1] : "",
      points: (it.length > 2 ? it.slice(2).join(", ") : (it[1] || "")).split(/\s*[,，]\s*/).filter(Boolean)
    };
  }

  /* ---------- 홈 ---------- */
  function renderHome(sec, kinds) {
    var tiles = $("homeFields");
    sec("연구분야").items.forEach(function (it, i) {
      var f = fieldParts(it);
      var a = link("research.html#field-" + (i + 1), "home-field");
      a.appendChild(el("span", "field-no", ("0" + (i + 1)).slice(-2)));
      a.appendChild(el("h3", null, f.name));
      if (f.desc) a.appendChild(el("p", "field-desc", f.desc));
      a.appendChild(el("span", "more-arrow", "자세히"));
      tiles.appendChild(a);
    });
    hideIfEmpty($("homeFieldBlock"), tiles.children.length > 0);

    var news = sortedNews(sec).slice(0, HOME_NEWS);
    news.forEach(function (n) {
      var li = el("li", "brief-item");
      li.appendChild(el("time", "brief-date", C.dateLabel(n.date)));
      if (n.cat) li.appendChild(el("span", "news-cat tone-" + catTone(n.cat), n.cat));
      li.appendChild(el("p", "brief-text", n.text));
      $("homeNews").appendChild(li);
    });
    hideIfEmpty($("homeNewsBlock"), news.length > 0);

    var papers = kinds.filter(function (k) { return k.key === "intl" || k.key === "dom"; })
      .reduce(function (a, k) { return a.concat(k.rows.map(function (it) { var o = k.item(it); o.kind = k.label; return o; })); }, [])
      .map(function (o, i) { o.i = i; return o; })
      .sort(function (a, b) { return (C.dateKey(b.date) - C.dateKey(a.date)) || (a.i - b.i); })
      .slice(0, HOME_PAPERS);
    papers.forEach(function (o) {
      var li = el("li", "brief-item");
      li.appendChild(el("time", "brief-date", C.dateLabel(o.date)));
      li.appendChild(el("span", "news-cat", o.kind));
      var p = el("p", "brief-text", o.title || "");
      li.appendChild(p);
      if (o.venue) li.appendChild(el("p", "brief-sub", o.venue));
      $("homePapers").appendChild(li);
    });
    hideIfEmpty($("homePaperBlock"), papers.length > 0);
  }

  /* ---------- 연구실 소개 ---------- */
  function renderAbout(sec, field) {
    var hist = sec("연혁").items.slice().sort(function (a, b) { return C.dateKey(a[0]) - C.dateKey(b[0]); });
    hist.forEach(function (it) {
      var li = el("li");
      li.appendChild(el("span", "tl-date", C.dateLabel(it[0])));
      li.appendChild(el("span", "tl-text", it.slice(1).join(" ")));
      $("historyList").appendChild(li);
    });

    var fl = $("introFields");
    sec("연구분야").items.forEach(function (it, i) {
      var li = el("li");
      li.appendChild(link("research.html#field-" + (i + 1), null, fieldParts(it).name));
      fl.appendChild(li);
    });
    hideIfEmpty($("introFieldBlock"), fl.children.length > 0);

    var dl = $("contactList");
    ["위치", "주소", "전화", "팩스"].forEach(function (k) {
      var v = field("찾아오시는 길", k);
      if (!v) return;
      dl.appendChild(el("dt", null, k));
      var dd = el("dd");
      if (k === "전화") dd.appendChild(link("tel:" + v.replace(/[^\d+]/g, ""), null, v));
      else dd.textContent = v;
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
  }

  /* ---------- 연구분야 : 분야마다 하위 칸 하나 ---------- */
  function renderResearch(sec) {
    var body = $("fieldSections");
    sec("연구분야").items.forEach(function (it, i) {
      var f = fieldParts(it);
      var s = el("section", "sub-sec field-detail");
      s.setAttribute("data-sub-sec", "field-" + (i + 1));
      var head = el("div", "field-head");
      head.appendChild(el("span", "field-no", ("0" + (i + 1)).slice(-2)));
      if (f.desc) head.appendChild(el("p", "field-lead", f.desc));   // 분야 이름은 쪽 제목에 이미 나옴
      s.appendChild(head);
      var ul = el("ul", "point-grid");
      f.points.forEach(function (t, j) {
        var li = el("li", "point");
        li.appendChild(el("span", "point-no", String(j + 1)));
        li.appendChild(el("p", "point-text", t));
        ul.appendChild(li);
      });
      s.appendChild(ul);
      /* [연구분야 그림] : 분야 이름 | 그림 경로 | 설명 | 출처. 그림을 누르면 원래 크기로 */
      var figs = sec("연구분야 그림").items.filter(function (r) { return (r[0] || "").trim() === f.name && r[1]; });
      if (figs.length) {
        s.appendChild(el("h3", "field-fig-title", "관련 연구"));
        var g = el("div", "field-figs");
        figs.forEach(function (r) {
          var src = safeLocal(r[1]);
          if (!src || !isPic(src)) return;
          var fig = el("figure", "field-fig");
          var a = link(src, "field-fig-img");
          a.target = "_blank"; a.rel = "noopener";
          var im = el("img");
          im.src = src; im.alt = (r[2] || "").trim(); im.loading = "lazy";
          a.appendChild(im);
          fig.appendChild(a);
          var cap = el("figcaption");
          cap.appendChild(el("p", "field-fig-cap", (r[2] || "").trim()));
          if (r[3]) cap.appendChild(el("p", "field-fig-src", (r[3] || "").trim()));
          fig.appendChild(cap);
          g.appendChild(fig);
        });
        if (g.childNodes.length) s.appendChild(g);
      }
      body.appendChild(s);
    });
  }

  /* ---------- 구성원 ---------- */
  function personRow(name, opts) {
    var li = el("li", "person");
    var av = el("span", "avatar");
    if (opts.pic) {
      var im = el("img");
      im.src = opts.pic; im.alt = name + " 사진"; im.loading = "lazy";
      av.appendChild(im);
      av.classList.add("has-photo");
    } else {
      av.textContent = name.charAt(0);
    }
    li.appendChild(av);
    var box = el("div", "person-body");
    var h = el("h3", "person-name", name);
    if (opts.badge) h.appendChild(el("span", "person-badge", opts.badge));
    box.appendChild(h);
    (opts.lines || []).forEach(function (l) {
      if (!l[1]) return;
      var p = el("p", "person-line " + (l[2] || ""));
      if (l[0]) p.appendChild(el("span", "person-key", l[0]));
      p.appendChild(document.createTextNode(l[1]));
      box.appendChild(p);
    });
    if (opts.mail) box.appendChild(link("mailto:" + opts.mail, "person-mail", opts.mail));
    li.appendChild(box);
    return li;
  }

  function renderMembers(sec, field, markEmpty) {
    /* 지도교수 */
    var photo = safeLocal(field("지도교수", "사진"));
    if (photo) {
      var img = $("profPhoto").querySelector("img");
      img.src = photo;
      img.alt = field("지도교수", "이름") + " 교수 사진";
      $("profPhoto").classList.add("has-photo");
    }
    $("profMeta").textContent = [field("지도교수", "소속"), field("지도교수", "역할")].filter(Boolean).join(" · ");
    var mail = field("지도교수", "이메일");
    if (isEmail(mail)) $("profLinks").appendChild(linkBtn(mail, "mailto:" + mail, "btn-primary"));
    var deptUrl = safeUrl(field("지도교수", "학과 소개"));
    if (deptUrl) $("profLinks").appendChild(linkBtn("학과 교수 소개", deptUrl));
    [["학력 및 경력", "careerList", "careerBlock"], ["주요 연구분야", "profFieldList", "profFieldBlock"]].forEach(function (x) {
      var items = sec(x[0]).items;
      items.forEach(function (it) { $(x[1]).appendChild(el("li", null, it.join(" "))); });
      hideIfEmpty($(x[2]), items.length > 0);
    });
    markEmpty("members", "professor", field("지도교수", "이름") === "");

    /* 구성원 : 이름 | 직함 | 소속·과정 | 이메일 | 사진 | 관심분야. 이메일·사진은 꼴(주소·그림 경로)로 알아보고,
       관심분야는 여섯째 칸(쉼표로 나눔). 직함에 「교수」가 들어가면 연구교수 칸, 나머지는 대학원생 칸 */
    /* [연구교수 경력] : 이름 | 한 줄 → 그 연구교수 카드에 「학력 및 경력」 목록 */
    var facCareer = {};
    sec("연구교수 경력").items.forEach(function (r) {
      var who = (r[0] || "").trim(), line = r.slice(1).join(" | ").trim();
      if (who && line) (facCareer[who] = facCareer[who] || []).push(line);
    });
    sec("구성원").items.forEach(function (it) {
      var rest = it.slice(3, 5);
      var interest = (it[5] || "").split(/\s*,\s*/).filter(Boolean).join(" · ");
      var row = personRow(it[0] || "", {
        badge: it[1],
        lines: [["", it[2], "person-info"], ["관심분야", interest, "person-interest"]],
        mail: (rest.filter(isEmail)[0] || "").trim(),
        pic: rest.map(safeLocal).filter(isPic)[0] || ""
      });
      row.classList.add("member");
      var career = isFaculty(it) ? facCareer[(it[0] || "").trim()] : null;
      if (career && career.length) {
        row.classList.add("faculty-card");
        /* 관심분야는 한 줄 대신 목록(이력서 문장이 길어서) */
        var ints = (it[5] || "").split(/\s*,\s*/).filter(Boolean);
        var ip = row.querySelector(".person-interest");
        if (ip && ints.length) {
          ip.parentNode.removeChild(ip);
          var ib = el("div", "faculty-block faculty-interest");
          ib.appendChild(el("h4", null, "주요 관심분야"));
          var il = el("ul", "dot-list");
          ints.forEach(function (c) { il.appendChild(el("li", null, c)); });
          ib.appendChild(il);
          row.querySelector(".person-body").appendChild(ib);
        }
        var cb = el("div", "faculty-block faculty-career");
        cb.appendChild(el("h4", null, "학력 및 경력"));
        var cl = el("ul", "dot-list");
        career.forEach(function (c) { cl.appendChild(el("li", null, c)); });
        cb.appendChild(cl);
        row.querySelector(".person-body").appendChild(cb);
      }
      $(isFaculty(it) ? "facultyList" : "studentList").appendChild(row);
    });

    /* 졸업생 : 이름 | 학위 | 졸업 연월 | 학과 | 학위논문 | 지금 하는 곳. 박사 → 석사 → 수료, 그 안에서 최근 졸업 먼저.
       같은 이름이 두 줄(석사와 박사를 모두 여기서 받음)이면 한 사람으로 합쳐 높은 학위 묶음에 둔다 */
    var groups = [["박사", []], ["석사", []], ["수료", []]];
    function rank(d) { d = d || ""; return /수료/.test(d) ? 2 : /박사/.test(d) ? 0 : 1; }
    var people = [], byName = {};
    sec("졸업생").items.forEach(function (it) {
      var name = it[0] || "";
      if (!byName[name]) { byName[name] = []; people.push(name); }
      byName[name].push(it);
    });
    people.forEach(function (name) {
      var rs = byName[name].slice().sort(function (a, b) { return (rank(a[1]) - rank(b[1])) || (b[2] || "").localeCompare(a[2] || ""); });
      groups[rank(rs[0][1])][1].push(rs);
    });
    groups.forEach(function (g) {
      if (!g[1].length) return;
      g[1].sort(function (a, b) { return (b[0][2] || "").localeCompare(a[0][2] || ""); });
      var box = el("div", "alumni-group");
      box.setAttribute("data-group", g[0]);
      var h = el("h3", "group-title", g[0]);
      h.appendChild(el("span", "group-count", String(g[1].length)));
      box.appendChild(h);
      var ul = el("ul", "person-list alumni-list");
      g[1].forEach(function (rs) {
        var two = rs.length > 1, lines = [];
        rs.forEach(function (it) {
          var when = it[2] ? C.dateLabel(it[2]) + " " + (two ? it[1] + " " : "") + (rank(it[1]) === 2 ? "수료" : "졸업") : "";
          lines.push(["", [when, it[3]].filter(Boolean).join(" · "), "person-info"]);
          lines.push([two ? it[1] + " 논문" : "학위논문", it[4], "person-thesis"]);
        });
        var now = rs.map(function (it) { return it[5] || ""; }).filter(Boolean)[0];
        lines.push(["근무", now, "person-now"]);
        var row = personRow(rs[0][0] || "", {
          badge: rs.map(function (it) { return it[1]; }).reverse().join("·"),
          lines: lines
        });
        row.classList.add("alumnus");
        ul.appendChild(row);
      });
      box.appendChild(ul);
      $("alumniList").appendChild(box);
    });
  }

  /* ---------- 연구실적 ---------- */
  /* 연구실 사람 : 지도교수(이름·영문)·[구성원]·[졸업생] 이름과 [논문] 「연구실 사람」 칸 */
  function labMatcher(sec) {
    var set = {};
    function add(n) { n = String(n || "").trim(); if (n) set[n] = true; }
    add(sec("지도교수").fields["이름"]); add(sec("지도교수").fields["영문"]);
    sec("구성원").items.forEach(function (it) { add(it[0]); });
    sec("졸업생").items.forEach(function (it) { add(it[0]); });
    String(sec("논문").fields["연구실 사람"] || "").split(/\s*[,·]\s*/).forEach(add);
    return function (s) { return PI_NAMES.test(s) || set[s] === true; };
  }

  function achKinds(sec) {
    var papers = sec("논문").items;
    var lab = labMatcher(sec);
    return [
      { key: "intl", label: "국외 논문", bold: lab, rows: papers.filter(function (it) { return it[1] === "국외"; }),
        item: function (it) { return { date: it[0], title: it[3], authors: it[2], venue: it[4], link: it[5] }; } },
      { key: "dom", label: "국내 논문", bold: lab, rows: papers.filter(function (it) { return it[1] === "국내"; }),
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
        item: function (it) { return { date: it[0], title: it[1], venue: it[2], pic: it[3] }; } }
    ];
  }

  /* 저자 줄 : bold(이름) 가 참이면 굵게. 주지 않으면 교수 이름만.
     이름 바로 뒤 * 는 교신저자 : 이름 옆 작은 * (화면 읽기 프로그램에는 「교신저자」) */
  function authorLine(text, bold) {
    var p = el("p", "ach-authors");
    var isBold = bold || function (s) { return PI_NAMES.test(s); };
    String(text || "").split(/(\s*[·,]\s*)/).forEach(function (s) {
      if (!s) return;
      var corr = /\*\s*$/.test(s);
      var name = corr ? s.replace(/\s*\*\s*$/, "") : s;
      if (isBold(name.trim())) p.appendChild(el("strong", null, name));
      else p.appendChild(document.createTextNode(name));
      if (corr) {
        var sup = el("sup", "corr", "*");
        sup.title = "교신저자";
        sup.setAttribute("aria-hidden", "true");
        p.appendChild(sup);
        p.appendChild(el("span", "sr-only", "(교신저자)"));
      }
    });
    return p;
  }

  /* 논문 목록 위 설명 : 굵은 이름과 * 의 뜻 */
  function authorLegend(rows) {
    var hasCorr = rows.some(function (it) { return /\*/.test(it[2] || ""); });
    return el("p", "ach-legend", "굵은 이름 : 연구실 구성원" + (hasCorr ? " · * 교신저자" : ""));
  }

  function renderPublications(kinds, markEmpty) {
    kinds.forEach(function (k) {
      var box = document.querySelector('[data-sub-sec="' + k.key + '"]');
      if (!box) return;
      markEmpty("publications", k.key, k.rows.length === 0);
      var list = k.rows.map(function (it, i) { var o = k.item(it); o.i = i; return o; })
        .sort(function (a, b) { return (C.dateKey(b.date) - C.dateKey(a.date)) || (a.i - b.i); });
      var count = box.querySelector(".pub-count");
      count.appendChild(document.createTextNode("총 "));
      count.appendChild(el("strong", null, String(list.length)));
      count.appendChild(document.createTextNode("건"));
      var panel = box.querySelector(".pub-list");
      if (k.bold && k.rows.length) panel.parentNode.insertBefore(authorLegend(k.rows), panel);
      var year = null, ol = null;
      list.forEach(function (o, n) {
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
        li.appendChild(el("span", "ach-no", String(list.length - n)));
        var body = el("div", "ach-body");
        body.appendChild(el("p", "ach-title", o.title || ""));
        if (o.authors) body.appendChild(authorLine(o.authors, k.bold));
        var meta = el("p", "ach-venue");
        if (o.period && k.key === "proj") meta.appendChild(el("span", "ach-period", o.period));
        if (o.venue) meta.appendChild(document.createTextNode(o.venue));
        var url = safeUrl(o.link);
        if (url) {
          var a = link(url, "ach-link", "DOI");
          a.target = "_blank"; a.rel = "noopener";
          a.setAttribute("aria-label", "DOI : " + (o.title || ""));
          meta.appendChild(a);
        }
        if (meta.childNodes.length) body.appendChild(meta);
        /* 프로그램 화면 그림 : 누르면 원본 크기로 */
        var pic = safeLocal(o.pic);
        if (pic && isPic(pic)) {
          var fig = el("figure", "ach-shot");
          var big = link(pic, "ach-shot-link");
          big.target = "_blank"; big.rel = "noopener";
          var im = el("img");
          im.src = pic; im.alt = (o.title || "") + " 화면"; im.loading = "lazy"; im.width = 1200; im.height = 750;
          big.appendChild(im);
          fig.appendChild(big);
          body.appendChild(fig);
        }
        li.appendChild(body);
        ol.appendChild(li);
      });
    });
  }

  /* ---------- 소식 ---------- */
  function sortedNews(sec) {
    return sec("소식").items.map(function (it, i) {
      return { date: it[0] || "", cat: it.length > 2 ? it[1] : "", text: it.length > 2 ? it.slice(2).join(" | ") : (it[1] || ""), i: i };
    }).sort(function (a, b) { return (C.dateKey(b.date) - C.dateKey(a.date)) || (a.i - b.i); });
  }

  /* 사진첩 : 연월 | 행사 이름 | 사진 경로 | 설명. 연월·행사 이름이 같은 줄을 게시글 하나로 묶고 최근 행사 먼저.
     사진을 누르면 크게 보기(dialog), ← → 로 같은 행사 안에서 넘기고 Esc 로 닫는다. dialog 를 못 쓰면 사진 파일로 바로 간다 */
  var LB = { post: null, i: 0 };
  function showLightbox() {
    var ph = LB.post.photos[LB.i], n = LB.post.photos.length;
    $("lightboxImg").src = ph.src;
    $("lightboxImg").alt = LB.post.title + " 사진 " + (LB.i + 1) + (ph.cap ? " : " + ph.cap : "");
    $("lightboxCap").textContent = LB.post.title + " (" + (LB.i + 1) + "/" + n + ")" + (ph.cap ? " " + ph.cap : "");
    $("lightboxPrev").hidden = $("lightboxNext").hidden = n < 2;
  }
  function stepLightbox(k) {
    var n = LB.post.photos.length;
    LB.i = (LB.i + k + n) % n;
    showLightbox();
  }
  function openLightbox(post, i) {
    var d = $("lightbox");
    if (!d || typeof d.showModal !== "function") return false;
    LB.post = post; LB.i = i;
    showLightbox();
    if (!d.open) d.showModal();
    return true;
  }
  function galleryRows(sec) {
    return sec("사진첩").items.filter(function (it) { return isPic(safeLocal(it[2] || "")); });
  }
  function renderGallery(sec) {
    var rows = galleryRows(sec);
    var posts = [], byKey = {};
    rows.forEach(function (it) {
      var key = (it[0] || "") + "|" + (it[1] || "");
      if (!byKey[key]) { byKey[key] = { date: it[0] || "", title: it[1] || "", photos: [], order: posts.length }; posts.push(byKey[key]); }
      byKey[key].photos.push({ src: safeLocal(it[2]), cap: it.slice(3).join(" ").trim() });
    });
    posts.sort(function (a, b) { return b.date.localeCompare(a.date) || a.order - b.order; });
    var all = false;
    function draw() {
      var box = $("galleryList");
      box.textContent = "";
      (all ? posts : posts.slice(0, GALLERY_PAGE)).forEach(function (p) {
        var art = el("article", "gallery-post");
        var head = el("header", "gallery-head");
        head.appendChild(el("time", "news-date", C.dateLabel(p.date)));
        head.appendChild(el("h3", "gallery-title", p.title));
        head.appendChild(el("span", "gallery-count", p.photos.length + "장"));
        art.appendChild(head);
        var grid = el("div", "gallery-grid");
        p.photos.forEach(function (ph, i) {
          var a = el("a", "gallery-item");
          a.href = ph.src;
          var im = el("img");
          im.src = ph.src; im.loading = "lazy";
          im.alt = p.title + " 사진 " + (i + 1) + (ph.cap ? " : " + ph.cap : "");
          a.appendChild(im);
          if (ph.cap) a.appendChild(el("span", "gallery-cap", ph.cap));
          a.addEventListener("click", function (e) { if (openLightbox(p, i)) e.preventDefault(); });
          grid.appendChild(a);
        });
        art.appendChild(grid);
        box.appendChild(art);
      });
      var more = $("galleryMore");
      more.hidden = posts.length <= GALLERY_PAGE;
      more.textContent = all ? "접기" : "더 보기 (" + (posts.length - GALLERY_PAGE) + "개 행사)";
      more.setAttribute("aria-expanded", all ? "true" : "false");
    }
    $("galleryMore").addEventListener("click", function () { all = !all; draw(); });
    var d = $("lightbox");
    if (d) {
      $("lightboxPrev").addEventListener("click", function () { stepLightbox(-1); });
      $("lightboxNext").addEventListener("click", function () { stepLightbox(1); });
      $("lightboxClose").addEventListener("click", function () { d.close(); });
      d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
      d.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") stepLightbox(-1);
        else if (e.key === "ArrowRight") stepLightbox(1);
      });
    }
    draw();
  }

  function renderNews(sec, field, markEmpty) {
    var news = sortedNews(sec);
    var cats = [];
    news.forEach(function (n) { if (n.cat && cats.indexOf(n.cat) === -1) cats.push(n.cat); });
    var state = { cat: "전체", all: false, day: "", month: "" };
    markEmpty("news", "news", news.length === 0);
    news.forEach(function (n) { n.label = C.dateLabel(n.date); });

    function drawNews() {
      var list = $("newsList");
      list.textContent = "";
      var pool = news.filter(function (n) {
        return (state.cat === "전체" || n.cat === state.cat) &&
          (!state.day || n.label === state.day) && (!state.month || n.label.slice(0, 7) === state.month);
      });
      drawScope(pool.length);
      drawCal();
      var shown = state.all ? pool : pool.slice(0, NEWS_PAGE);
      shown.forEach(function (n) {
        var li = el("li", "news-item");
        li.setAttribute("data-cat", n.cat);
        li.appendChild(el("time", "news-date", C.dateLabel(n.date)));
        if (n.cat) li.appendChild(el("span", "news-cat tone-" + catTone(n.cat), n.cat));
        li.appendChild(el("p", "news-text", n.text));
        list.appendChild(li);
      });
      var more = $("newsMore");
      more.hidden = pool.length <= NEWS_PAGE;
      more.textContent = state.all ? "접기" : "더 보기 (" + (pool.length - NEWS_PAGE) + "건)";
      more.setAttribute("aria-expanded", state.all ? "true" : "false");
      each("#newsFilter .chip", function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-cat") === state.cat ? "true" : "false");
      });
    }
    ["전체"].concat(cats).forEach(function (c) {
      var count = c === "전체" ? news.length : news.filter(function (n) { return n.cat === c; }).length;
      var b = el("button", "chip");
      b.type = "button";
      b.setAttribute("data-cat", c);
      if (c !== "전체") b.appendChild(el("span", "cal-sw c-" + catTone(c)));
      b.appendChild(document.createTextNode(c + " "));
      b.appendChild(el("span", "chip-count", String(count)));
      b.addEventListener("click", function () { state.cat = c; state.all = false; drawNews(); });
      $("newsFilter").appendChild(b);
    });
    $("newsMore").addEventListener("click", function () {
      state.all = !state.all;
      drawNews();
      if (!state.all) $("newsFilter").scrollIntoView({ behavior: "smooth", block: "center" });
    });
    $("newsFilter").hidden = cats.length < 2;

    /* 달력 : 일까지 적힌 소식(2026.11.06)은 그날 칸을 구분 색으로 칠하고, 누르면 그날 소식만. 달까지만 적힌 소식은 「이달 소식」에 함께 셈.
       처음에는 가장 최근 소식이 있는 달을 보여 준다 */
    var keys = news.map(function (n) { return n.label.slice(0, 7); }).filter(function (k) { return /^\d{4}\.\d{2}$/.test(k); }).sort();
    var cal = { min: keys[0] || "", max: keys[keys.length - 1] || "" };
    cal.cur = cal.max;
    function ymAdd(ym, k) {
      var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + k;
      y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
      return y + "." + ("0" + (m + 1)).slice(-2);
    }
    function drawScope(count) {
      var p = $("newsScope");
      p.textContent = "";
      if (!state.day && !state.month) { p.hidden = true; return; }
      p.hidden = false;
      var d = state.day || state.month;
      var txt = Number(d.slice(0, 4)) + "년 " + Number(d.slice(5, 7)) + "월" + (state.day ? " " + Number(d.slice(8, 10)) + "일" : "") + " 소식 " + count + "건";
      p.appendChild(el("span", null, txt));
      var b = el("button", "news-scope-clear", "모든 소식 보기");
      b.type = "button";
      b.addEventListener("click", function () { state.day = state.month = ""; state.all = false; drawNews(); });
      p.appendChild(b);
    }
    function drawCal() {
      var box = $("newsCal");
      if (!box || !cal.cur) return;
      box.textContent = "";
      var y = Number(cal.cur.slice(0, 4)), m = Number(cal.cur.slice(5, 7));
      var inMonth = news.filter(function (n) { return n.label.slice(0, 7) === cal.cur; });
      var head = el("div", "cal-head");
      var prev = el("button", "cal-nav cal-prev");
      prev.type = "button"; prev.setAttribute("aria-label", "이전 달"); prev.disabled = cal.cur <= cal.min;
      prev.addEventListener("click", function () { cal.cur = ymAdd(cal.cur, -1); drawCal(); });
      var next = el("button", "cal-nav cal-next");
      next.type = "button"; next.setAttribute("aria-label", "다음 달"); next.disabled = cal.cur >= cal.max;
      next.addEventListener("click", function () { cal.cur = ymAdd(cal.cur, 1); drawCal(); });
      head.appendChild(prev);
      head.appendChild(el("strong", "cal-title", y + "년 " + m + "월"));
      head.appendChild(next);
      box.appendChild(head);
      var grid = el("div", "cal-grid");
      ["일", "월", "화", "수", "목", "금", "토"].forEach(function (w) { grid.appendChild(el("span", "cal-wd", w)); });
      var first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
      for (var i = 0; i < first; i++) grid.appendChild(el("span", "cal-blank"));
      var today = new Date(), todayKey = today.getFullYear() + "." + ("0" + (today.getMonth() + 1)).slice(-2) + "." + ("0" + today.getDate()).slice(-2);
      for (var d = 1; d <= days; d++) {
        var key = cal.cur + "." + ("0" + d).slice(-2);
        var evs = inMonth.filter(function (n) { return n.label === key; });
        var c;
        if (evs.length) {
          c = el("button", "cal-day has-ev " + "c-" + catTone(evs[0].cat));
          c.type = "button";
          c.setAttribute("data-day", key);
          c.setAttribute("aria-pressed", state.day === key ? "true" : "false");
          c.setAttribute("aria-label", m + "월 " + d + "일 소식 " + evs.length + "건");
          c.title = evs.map(function (n) { return "[" + n.cat + "] " + n.text; }).join("\n");
          (function (key) {
            c.addEventListener("click", function () { state.day = state.day === key ? "" : key; state.month = ""; state.all = false; drawNews(); });
          })(key);
          c.appendChild(el("span", "cal-num", String(d)));
          if (evs.length > 1) c.appendChild(el("span", "cal-many", String(evs.length)));
        } else {
          c = el("span", "cal-day", String(d));
        }
        if (key === todayKey) c.classList.add("is-today");
        grid.appendChild(c);
      }
      box.appendChild(grid);
      var foot = el("div", "cal-foot");
      if (inMonth.length) {
        var mb = el("button", "cal-month" + (state.month === cal.cur ? " on" : ""), "이달 소식 " + inMonth.length + "건 보기");
        mb.type = "button";
        mb.addEventListener("click", function () { state.month = state.month === cal.cur ? "" : cal.cur; state.day = ""; state.all = false; drawNews(); });
        foot.appendChild(mb);
      } else {
        foot.appendChild(el("p", "cal-note", "이달에는 소식이 없습니다."));
      }
      var legend = el("ul", "cal-legend");
      cats.forEach(function (ct) {
        var li = el("li", null, ct);
        li.insertBefore(el("span", "cal-sw " + "c-" + catTone(ct)), li.firstChild);
        legend.appendChild(li);
      });
      foot.appendChild(legend);
      box.appendChild(foot);
    }
    drawNews();
    renderGallery(sec);

    var rec = sec("모집").items;
    rec.forEach(function (it) {
      var li = el("li");
      li.appendChild(el("strong", null, it[0] || ""));
      if (it.length > 1) li.appendChild(el("span", null, it.slice(1).join(" ")));
      $("recruitList").appendChild(li);
    });
    var ask = field("모집", "문의");
    if (ask) $("recruitContact").textContent = "문의 : " + ask;
  }

  function showError(msg) {
    var box = $("loadError");
    box.textContent = msg;
    box.hidden = false;
  }

  function start() {
    C = window.SRLContent;
    PAGE = document.body.getAttribute("data-page") || "index";
    CUR = MENU.filter(function (m) { return m.page === PAGE; })[0] || null;
    if (PAGE === "index") {
      var goOld = function () { var to = OLD_HASH[location.hash.slice(1)]; if (to) location.replace(to); return !!to; };
      if (goOld()) return;
      window.addEventListener("hashchange", goOld);
    }
    drawHeader();
    drawFooter();
    if (CUR) {
      drawFrame();
      if (typeof CUR.subs !== "string") { SUBS = CUR.subs.slice(); showSub(false); }
      window.addEventListener("hashchange", function () { showSub(true, true); });
    }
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
          ? "내용 파일(content.txt)을 읽지 못했습니다. html 파일을 더블클릭해 열면 브라우저 보안 때문에 이렇게 됩니다. 폴더의 미리보기.bat 으로 여세요."
          : "내용 파일(content.txt)을 읽지 못했습니다. " + err.message);
        document.body.setAttribute("data-ready", "error");
      });
  }

  return { MENU: MENU, OLD_HASH: OLD_HASH, start: start };
}));
