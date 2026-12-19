(function () {
  "use strict";
  var D = window.DATA, SITE = window.SITE;
  var app = document.getElementById("app");
  var NB_KEY = "lianzi.notebook.v1", PG_KEY = "lianzi.progress.v1";
  var saveables = {};

  // ---------- 工具 ----------
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function plain(s) { return s.replace(/\[\[(.+?)\|\d+\]\]/g, "$1"); }
  function load(key, dflt) { try { return JSON.parse(localStorage.getItem(key)) || dflt; } catch (e) { return dflt; } }
  function persist(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dateStr(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function today() { return dateStr(new Date()); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }

  // ---------- 摘抄本 ----------
  var notebook = {
    get: function () { return load(NB_KEY, []); },
    set: function (v) { persist(NB_KEY, v); }
  };
  function isSaved(id) { return notebook.get().some(function (x) { return x.id === id; }); }
  function saveBtn(item) {
    saveables[item.id] = item;
    var on = isSaved(item.id);
    return '<button class="save' + (on ? " on" : "") + '" data-save="' + esc(item.id) + '" aria-pressed="' + on +
      '" title="' + (on ? "從摘抄本移除" : "收進摘抄本") + '" aria-label="收進摘抄本">' + (on ? "\u2605" : "\u2606") + "</button>";
  }

  // ---------- 學習單元與進度 ----------
  var SECTIONS = [
    { key: "read", name: "範文精讀", color: "rose" },
    { key: "classical", name: "文言精讀", color: "mauve" },
    { key: "rhetoric", name: "修辭圖鑑", color: "sage" },
    { key: "register", name: "雅言對照", color: "clay" },
    { key: "logic", name: "理路", color: "blue" },
    { key: "words", name: "詞庫", color: "sage" },
    { key: "quotes", name: "摘句", color: "mauve" }
  ];
  var UNITS = [];
  D.passages.forEach(function (p) { UNITS.push({ id: "p:" + p.id, sec: "read", title: p.title, sub: p.author, href: "#/read/" + p.id }); });
  D.classical.forEach(function (p) { UNITS.push({ id: "c:" + p.id, sec: "classical", title: p.title, sub: p.author, href: "#/classical/" + p.id }); });
  D.rhetoric.forEach(function (r) { UNITS.push({ id: "r:" + r.id, sec: "rhetoric", title: r.name, sub: "修辭手法", href: "#/rhetoric/" + r.id }); });
  D.register.forEach(function (c) { UNITS.push({ id: "g:" + c.cat, sec: "register", title: c.cat, sub: "雅言對照", href: "#/register/" + encodeURIComponent(c.cat) }); });
  [["conn", "銜接語"], ["skel", "段落骨架"], ["gap", "常見的斷裂"]].forEach(function (x) {
    UNITS.push({ id: "l:" + x[0], sec: "logic", title: x[1], sub: "理路", href: "#/logic/" + x[0] });
  });
  D.words.forEach(function (g) { UNITS.push({ id: "w:" + g.group, sec: "words", title: g.group, sub: "詞庫", href: "#/words/" + encodeURIComponent(g.group) }); });
  D.quotes.forEach(function (g) { UNITS.push({ id: "q:" + g.theme, sec: "quotes", title: g.theme, sub: "摘句", href: "#/quotes/" + encodeURIComponent(g.theme) }); });
  function unit(id) { return UNITS.filter(function (u) { return u.id === id; })[0]; }

  function prog() {
    var p = load(PG_KEY, {});
    p.read = p.read || {}; p.days = p.days || {}; p.done = p.done || {}; p.badges = p.badges || {};
    return p;
  }
  function isRead(id) { return !!prog().read[id]; }
  function toggleRead(id) {
    var p = prog(), t = today();
    if (p.read[id]) {
      var d = p.read[id];
      delete p.read[id];
      if (p.days[d]) { p.days[d]--; if (p.days[d] <= 0) delete p.days[d]; }
    } else {
      p.read[id] = t;
      p.days[t] = (p.days[t] || 0) + 1;
    }
    var plan = p.plan;
    if (plan && plan.date === t && plan.ids.every(function (x) { return p.read[x]; })) p.done[t] = 1;
    persist(PG_KEY, p);
    return !!p.read[id];
  }
  function streaks() {
    var p = prog(), cur = 0, d = new Date();
    if (!p.days[dateStr(d)]) d = addDays(d, -1);
    while (p.days[dateStr(d)]) { cur++; d = addDays(d, -1); }
    var keys = Object.keys(p.days).sort(), best = 0, run = 0, prev = null;
    keys.forEach(function (k) {
      if (prev && dateStr(addDays(new Date(prev + "T12:00:00"), 1)) === k) run++; else run = 1;
      if (run > best) best = run;
      prev = k;
    });
    return { cur: cur, best: Math.max(best, cur) };
  }
  function countRead(sec) {
    var p = prog();
    return UNITS.filter(function (u) { return (!sec || u.sec === sec) && p.read[u.id]; }).length;
  }
  function countAll(sec) { return UNITS.filter(function (u) { return !sec || u.sec === sec; }).length; }
  function readBtn(id, label) {
    var on = isRead(id);
    return '<button class="stamp' + (on ? " on" : "") + '" data-read="' + esc(id) + '" data-label="' + esc(label || "讀過了") + '" aria-pressed="' + on + '">' +
      (on ? "已讀" : esc(label || "讀過了")) + "</button>";
  }
  function readDot(id) { return isRead(id) ? '<span class="dot" title="已讀">已讀</span>' : ""; }

  // 今日功課：每天固定三項，當天之內不變。
  function todayPlan() {
    var p = prog(), t = today();
    if (p.plan && p.plan.date === t) return p.plan.ids;
    var day = Math.floor(Date.now() / 864e5);
    function pick(secs) {
      var order = secs.slice(day % secs.length).concat(secs.slice(0, day % secs.length));
      for (var i = 0; i < order.length; i++) {
        var c = UNITS.filter(function (u) { return u.sec === order[i] && !p.read[u.id]; });
        if (c.length) return c[0].id;
      }
      var all = UNITS.filter(function (u) { return secs.indexOf(u.sec) >= 0; });
      return all[day % all.length].id;
    }
    var ids = [pick(["read", "classical"]), pick(["rhetoric", "logic"]), pick(["words", "quotes", "register"])];
    p.plan = { date: t, ids: ids };
    persist(PG_KEY, p);
    return ids;
  }

  // ---------- 印譜 ----------
  var BADGES = [
    { id: "first", seal: "啟", name: "啟程", desc: "讀完第一個單元", test: function (s) { return s.read >= 1; } },
    { id: "ten", seal: "拾", name: "拾級", desc: "讀完十個單元", test: function (s) { return s.read >= 10; } },
    { id: "half", seal: "半", name: "半程", desc: "讀完一半的單元", test: function (s) { return s.read >= s.total / 2; } },
    { id: "all", seal: "圓", name: "圓滿", desc: "讀完全部單元", test: function (s) { return s.read >= s.total; } },
    { id: "task", seal: "課", name: "日課", desc: "完成一次今日功課", test: function (s) { return s.done >= 1; } },
    { id: "task7", seal: "勤", name: "勤勉", desc: "累計完成七次今日功課", test: function (s) { return s.done >= 7; } },
    { id: "s3", seal: "恆", name: "有恆", desc: "連續三天", test: function (s) { return s.best >= 3; } },
    { id: "s7", seal: "旬", name: "不輟", desc: "連續七天", test: function (s) { return s.best >= 7; } },
    { id: "s30", seal: "月", name: "經月", desc: "連續三十天", test: function (s) { return s.best >= 30; } },
    { id: "rh", seal: "辭", name: "辭達", desc: "讀完十六種修辭", test: function (s) { return s.sec.rhetoric; } },
    { id: "cl", seal: "古", name: "稽古", desc: "讀完全部文言精讀", test: function (s) { return s.sec.classical; } },
    { id: "rd", seal: "文", name: "博文", desc: "讀完全部範文精讀", test: function (s) { return s.sec.read; } },
    { id: "nb10", seal: "抄", name: "手抄", desc: "摘抄本收滿十句", test: function (s) { return s.saved >= 10; } },
    { id: "nb50", seal: "藏", name: "富藏", desc: "摘抄本收滿五十句", test: function (s) { return s.saved >= 50; } }
  ];
  function stats() {
    var p = prog(), st = streaks(), sec = {};
    SECTIONS.forEach(function (s) { sec[s.key] = countRead(s.key) >= countAll(s.key); });
    return { read: countRead(), total: UNITS.length, done: Object.keys(p.done).length, best: st.best, cur: st.cur, saved: notebook.get().length, sec: sec };
  }
  function checkBadges() {
    var p = prog(), s = stats(), fresh = [];
    BADGES.forEach(function (b) {
      if (!p.badges[b.id] && b.test(s)) { p.badges[b.id] = today(); fresh.push(b); }
    });
    if (fresh.length) { persist(PG_KEY, p); toast(fresh); }
  }
  var toastTimer;
  function toast(list) {
    var el = document.getElementById("toast");
    el.innerHTML = list.map(function (b) {
      return '<div class="toast-item"><span class="seal-b on">' + b.seal + "</span><div><b>獲得印章「" + b.name + "」</b><span>" + b.desc + "</span></div></div>";
    }).join("");
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 4200);
  }
  function updateChrome() {
    var n = notebook.get().length;
    document.getElementById("nbCount").textContent = n ? n : "";
    var st = streaks();
    document.getElementById("streakCount").textContent = st.cur ? st.cur + " 天" : "";
  }

  var KIND_COLOR = { "描寫": "c-sage", "敘事": "c-clay", "抒情": "c-rose", "詩": "c-rose", "古文": "c-mauve", "論說": "" };
  var GROUP_COLOR = { "意象": "c-rose", "節奏": "c-sage", "結構": "" };
  function deviceName(id) {
    var d = D.rhetoric.filter(function (x) { return x.id === id; })[0];
    return d ? d.name : "";
  }
  function head(eyebrow, title, desc) {
    return '<div class="page-head"><div class="eyebrow">' + eyebrow + "</div><h1>" + title + "</h1><p>" + desc + "</p></div>";
  }
  function chips(kind, list, cur) {
    return '<div class="chips">' + list.map(function (k) {
      var u = kind.unit ? kind.unit(k) : "";
      return '<button class="chip' + (k === cur ? " on" : "") + (u && isRead(u) ? " read" : "") + '" data-filter="' + kind.key + '" data-v="' + esc(k) + '">' + esc(k) + "</button>";
    }).join("") + "</div>";
  }
  function groupFoot(id) {
    return '<div class="group-foot"><span>這一組讀完了嗎？</span>' + readBtn(id, "這組讀完了") + "</div>";
  }

  // ---------- 首頁 ----------
  function viewHome() {
    var all = [];
    D.quotes.forEach(function (g) { g.items.forEach(function (i) { all.push(i); }); });
    var day = Math.floor(Date.now() / 864e5);
    var q = all[day % all.length];
    var s = stats(), plan = todayPlan();
    var doneToday = plan.every(isRead);
    var labels = ["讀一篇", "認一招", "攢一組"];
    var doors = [
      ["read", "d-rose", "範文精讀", "逐句拆解白話名家的段落。", D.passages.length + " 篇"],
      ["classical", "d-mauve", "文言精讀", "原文、譯文對照，附註釋、賞析與化用。", D.classical.length + " 篇"],
      ["rhetoric", "d-sage", "修辭圖鑑", "十六種手法的效果、用法與該收手的時機。", D.rhetoric.length + " 種"],
      ["register", "d-clay", "雅言對照", "同一個意思，口語怎麼說，書面怎麼寫。", D.register.reduce(function (a, c) { return a + c.items.length; }, 0) + " 組"],
      ["logic", "d-blue", "理路", "銜接語、段落骨架與常見的邏輯斷裂。", "3 個單元"],
      ["words", "d-sage", "詞庫", "值得收進口袋的書面詞語，附釋義與例句。", D.words.reduce(function (a, c) { return a + c.items.length; }, 0) + " 詞"],
      ["quotes", "d-rose", "摘句", "依主題整理的古典名句，可遮住下句自己回想。", all.length + " 句"],
      ["progress", "d-clay", "足跡", "連續天數、各區進度，以及蒐集到的印章。", s.read + " / " + s.total]
    ];
    return '<section class="hero"><div>' +
      '<div class="eyebrow">中文寫作積累</div>' +
      "<h1>" + esc(SITE.name) + "</h1>" +
      '<p class="sub">' + esc(SITE.tagline) + "</p>" +
      '<p class="intro">母語者的文章，常常太像說話、少了條理，或者想寫得美卻不知從何下手。這裡沒有測驗，也不批改，只有可以反覆讀、慢慢攢的好句子，以及它們好在哪裡。</p>' +
      "</div>" +
      '<aside class="daily"><span class="eyebrow">今日一句</span>' +
      esc(q.q).split(/(?<=[\uff0c\uff1b\u3002\uff1f\uff01\u3001])/).map(function (x) { return '<span class="ln">' + x + "</span>"; }).join("") +
      '<span class="src">' + esc(q.s) + "</span></aside>" +
      "</section>" +

      '<section class="today card' + (doneToday ? " done" : "") + '">' +
      '<div class="today-head"><div><div class="eyebrow">今日功課</div>' +
      "<h2>" + (doneToday ? "今天的三件事都做完了" : "每天三件小事，十分鐘") + "</h2></div>" +
      '<div class="today-stat"><b>' + s.cur + "</b><span>連續天數</span></div>" +
      '<div class="today-stat"><b>' + s.read + "<small> / " + s.total + "</small></b><span>已讀單元</span></div></div>" +
      '<div class="today-list">' + plan.map(function (id, i) {
        var u = unit(id), on = isRead(id);
        return '<a class="task' + (on ? " on" : "") + '" href="' + u.href + '"><span class="task-check">' + (on ? "\u2713" : i + 1) + "</span>" +
          "<div><em>" + labels[i] + "</em><b>" + esc(u.title) + "</b><span>" + esc(u.sub) + "</span></div></a>";
      }).join("") + "</div>" +
      (doneToday ? '<p class="today-note">明天會有新的三項。想多讀一點，就從下面任選一區。</p>' : '<p class="today-note">讀完之後，在該頁按下「讀過了」，這裡就會打勾。</p>') +
      "</section>" +

      '<section class="doors">' + doors.map(function (d) {
        return '<a class="door ' + d[1] + '" href="#/' + d[0] + '"><b>' + d[2] + "</b><span>" + d[3] + "</span><em>" + d[4] + " \u2192</em></a>";
      }).join("") + "</section>" +
      '<section class="how card">' +
      "<div><h3><i>壹</i>太口語</h3><p>先看「雅言對照」與「詞庫」，替常用的說法多準備幾個選擇；再讀〈呼蘭河傳〉，看白話如何寫出節奏。</p></div>" +
      "<div><h3><i>貳</i>沒有條理</h3><p>到「理路」找銜接語與段落骨架，再讀論說類的範文與〈魚我所欲也〉，看前人怎麼安排層次。</p></div>" +
      "<div><h3><i>參</i>想寫得更美</h3><p>從「修辭圖鑑」認識手法，到兩個「精讀」區看它們實際怎麼用，把喜歡的句子收進摘抄本。</p></div>" +
      "</section>";
  }

  // ---------- 範文列表 ----------
  var readFilter = "全部";
  function viewRead() {
    var kinds = ["全部"];
    D.passages.forEach(function (p) { if (kinds.indexOf(p.kind) < 0) kinds.push(p.kind); });
    var list = D.passages.filter(function (p) { return readFilter === "全部" || p.kind === readFilter; });
    return head("範文精讀 \u00b7 " + countRead("read") + " / " + countAll("read"), "一句一句地讀", "每篇選一小段，標出值得留意的地方。點選畫線的文字，看它用了什麼手法、為什麼有效。") +
      chips({ key: "read" }, kinds, readFilter) +
      '<div class="grid g2">' + list.map(function (p) {
        return '<a class="card p-card" href="#/read/' + p.id + '">' +
          "<h3>" + esc(p.title) + readDot("p:" + p.id) + "</h3>" +
          '<p class="lead">' + esc(p.lead) + "</p>" +
          '<div class="meta"><span class="tag ' + (KIND_COLOR[p.kind] || "") + '">' + p.kind + '</span><span class="src">' + esc(p.author) + " \u00b7 " + esc(p.year) + "</span></div></a>";
      }).join("") + "</div>";
  }

  // ---------- 範文精讀 ----------
  function markup(text) {
    return esc(text).split("\n").map(function (line) {
      return "<p>" + line.replace(/\[\[(.+?)\|(\d+)\]\]/g, function (m, t, n) {
        return '<mark tabindex="0" role="button" data-n="' + n + '">' + t + "<sup>" + n + "</sup></mark>";
      }) + "</p>";
    }).join("");
  }
  function pager(list, idx, base) {
    var prev = list[idx - 1], next = list[idx + 1];
    return '<div class="pager">' +
      (prev ? '<a href="#/' + base + "/" + prev.id + '">\u2190 ' + esc(prev.title) + "</a>" : "<span></span>") +
      (next ? '<a href="#/' + base + "/" + next.id + '">' + esc(next.title) + " \u2192</a>" : "<span></span>") + "</div>";
  }
  function viewPassage(id) {
    var idx = -1;
    D.passages.forEach(function (p, i) { if (p.id === id) idx = i; });
    if (idx < 0) return viewRead();
    var p = D.passages[idx];
    var vertical = localStorage.getItem("lianzi.vertical") === "1";
    return '<a class="back" href="#/read">\u2190 範文精讀</a>' +
      head('<span class="tag ' + (KIND_COLOR[p.kind] || "") + '">' + p.kind + "</span>", esc(p.title), esc(p.lead)) +
      '<div class="reader">' +
      '<article class="card text-card">' +
      '<div class="text-tools"><span class="src">' + esc(p.author) + " \u00b7 " + esc(p.year) + "</span>" +
      '<button class="tool" data-act="vertical">' + (vertical ? "橫排" : "直排") + "</button>" +
      saveBtn({ id: "p:" + p.id, text: plain(p.text).replace(/\n+/g, " / "), source: p.author + "〈" + p.title + "〉", type: "範文" }) +
      "</div>" +
      '<div class="text' + (p.verse ? " verse" : "") + (vertical ? " vertical" : "") + '" id="ptext">' + markup(p.text) + "</div>" +
      "</article>" +
      '<div><ol class="notes">' + p.notes.map(function (n) {
        return '<li class="card note" data-n="' + n.n + '"><div class="note-head"><span class="num">' + n.n + "</span>" +
          '<a class="tag" href="#/rhetoric/' + n.device + '" title="到修辭圖鑑看「' + deviceName(n.device) + '」">' + esc(n.label) + "</a></div>" +
          "<p>" + esc(n.body) + "</p></li>";
      }).join("") +
      '<li class="takeaway"><b>帶走的寫法</b><p>' + esc(p.takeaway) + "</p></li>" +
      '<li class="done-row">' + readBtn("p:" + p.id) + "</li></ol></div>" +
      "</div>" + pager(D.passages, idx, "read");
  }
  function activate(n, scroll) {
    app.querySelectorAll("mark, .note").forEach(function (el) {
      el.classList.toggle("on", el.getAttribute("data-n") === String(n));
    });
    if (scroll) {
      var note = app.querySelector('.note[data-n="' + n + '"]');
      if (note) note.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  // ---------- 文言精讀 ----------
  var hideTrans = false;
  function viewClassicalList() {
    return head("文言精讀 \u00b7 " + countRead("classical") + " / " + countAll("classical"), "讀古文，學寫法", "每篇選最精采的一段，原文與白話譯文逐句對照，附字詞註釋、賞析，以及一個可以搬到白話文裡用的句式。") +
      '<div class="grid g2">' + D.classical.map(function (p) {
        return '<a class="card p-card" href="#/classical/' + p.id + '">' +
          "<h3>" + esc(p.title) + readDot("c:" + p.id) + "</h3>" +
          '<p class="lead">' + esc(p.lead) + "</p>" +
          '<div class="meta"><span class="tag c-mauve">' + p.tag + '</span><span class="src">' + esc(p.author) + " \u00b7 " + esc(p.era) + "</span></div></a>";
      }).join("") + "</div>";
  }
  function viewClassical(id) {
    var idx = -1;
    D.classical.forEach(function (p, i) { if (p.id === id) idx = i; });
    if (idx < 0) return viewClassicalList();
    var p = D.classical[idx];
    return '<a class="back" href="#/classical">\u2190 文言精讀</a>' +
      head('<span class="tag c-mauve">' + p.tag + "</span>", esc(p.title), esc(p.lead)) +
      '<div class="reader">' +
      '<article class="card text-card">' +
      '<div class="text-tools"><span class="src">' + esc(p.author) + " \u00b7 " + esc(p.era) + "</span>" +
      '<button class="tool" data-act="hide-trans">' + (hideTrans ? "顯示譯文" : "遮住譯文") + "</button>" +
      saveBtn({ id: "c:" + p.id, text: p.lines.map(function (l) { return l.o; }).join(""), source: p.author + "〈" + p.title + "〉", type: "文言" }) +
      "</div>" +
      '<div class="lines' + (hideTrans ? " veiled" : "") + '" id="clines">' + p.lines.map(function (l) {
        return '<div class="line"><p class="o">' + esc(l.o) + '</p><p class="t" tabindex="0">' + esc(l.t) + "</p></div>";
      }).join("") + "</div>" +
      '<p class="hint">' + (hideTrans ? "先自己想想意思，再點一下灰色的地方看譯文。" : "想考考自己，可以按「遮住譯文」。") + "</p>" +
      "</article>" +
      '<div class="side">' +
      '<section class="card box"><h3>字詞</h3><dl class="gloss">' + p.notes.map(function (n) {
        return "<dt>" + esc(n.w) + "</dt><dd>" + esc(n.g) + "</dd>";
      }).join("") + "</dl></section>" +
      '<section class="card box"><h3>賞析</h3>' + p.analysis.map(function (a) { return "<p>" + esc(a) + "</p>"; }).join("") + "</section>" +
      '<section class="takeaway"><b>化用</b>' + p.borrow.map(function (b) {
        return '<p class="pattern">' + esc(b.p) + '</p><p class="demo">' + esc(b.d) + "</p>";
      }).join("") + "</section>" +
      '<div class="done-row">' + readBtn("c:" + p.id) +
      '<a class="ext" target="_blank" rel="noopener" href="https://zh.wikisource.org/w/index.php?search=' + encodeURIComponent(p.title) + '">到維基文庫讀全文 \u2197</a></div>' +
      "</div></div>" + pager(D.classical, idx, "classical");
  }

  // ---------- 修辭圖鑑 ----------
  function viewRhetoric() {
    var groups = ["意象", "節奏", "結構"];
    var desc = { "意象": "讓讀者看見", "節奏": "讓句子好聽", "結構": "讓意思有層次" };
    var html = head("修辭圖鑑 \u00b7 " + countRead("rhetoric") + " / " + countAll("rhetoric"), "十六種手法", "修辭不是裝飾。每一種手法都在解決一個問題：怎麼讓讀者看見、聽見、記住。這裡各舉兩個例子，並說明何時該用、何時該收手。") +
      '<div class="chips">' + D.rhetoric.map(function (r) {
        return '<a class="chip' + (isRead("r:" + r.id) ? " read" : "") + '" href="#/rhetoric/' + r.id + '">' + r.name + "</a>";
      }).join("") + "</div>";
    groups.forEach(function (g) {
      html += '<h2 class="sec">' + g + "<small>" + desc[g] + '</small></h2><div class="grid g2">';
      D.rhetoric.filter(function (r) { return r.group === g; }).forEach(function (r) {
        var seen = D.passages.filter(function (p) { return p.notes.some(function (n) { return n.device === r.id; }); });
        html += '<section class="card dev" id="dev-' + r.id + '">' +
          '<div class="dev-head"><h3>' + r.name + '</h3><span class="tag ' + GROUP_COLOR[g] + '">' + g + "</span>" + readBtn("r:" + r.id) + "</div>" +
          '<p class="def">' + esc(r.def) + "</p>" +
          r.examples.map(function (e, i) {
            return '<div class="ex"><div><q>' + esc(e.q) + '</q><span class="src">' + esc(e.s) + "</span></div>" +
              saveBtn({ id: "r:" + r.id + ":" + i, text: e.q, source: e.s, type: r.name }) + "</div>";
          }).join("") +
          '<dl class="kv"><dt>效果</dt><dd>' + esc(r.effect) + "</dd><dt>用法</dt><dd>" + esc(r.tip) + "</dd><dt>留意</dt><dd>" + esc(r.caution) + "</dd></dl>" +
          (seen.length ? '<div class="seen">見於範文' + seen.map(function (p) {
            return '<a class="tag c-clay" href="#/read/' + p.id + '">' + esc(p.title) + "</a>";
          }).join("") + "</div>" : "") +
          "</section>";
      });
      html += "</div>";
    });
    return html;
  }

  // ---------- 雅言對照 ----------
  var regFilter = D.register[0].cat;
  function viewRegister() {
    var cat = D.register.filter(function (c) { return c.cat === regFilter; })[0] || D.register[0];
    return head("雅言對照 \u00b7 " + countRead("register") + " / " + countAll("register"), "換一種說法", "左邊是平常說話的樣子，右邊是落筆時可以選的詞。每組附一個例句，看整句話改寫後的差別。") +
      '<p class="callout">' + esc(D.registerNote) + "</p>" +
      chips({ key: "reg", unit: function (k) { return "g:" + k; } }, D.register.map(function (c) { return c.cat; }), cat.cat) +
      '<div class="grid g2">' + cat.items.map(function (it, i) {
        return '<div class="card reg"><div class="reg-top"><div>' +
          '<span class="oral">' + esc(it.oral) + "</span>" +
          '<div class="written">' + it.written.map(function (w) { return "<span>" + esc(w) + "</span>"; }).join("") + "</div></div>" +
          saveBtn({ id: "g:" + cat.cat + ":" + i, text: it.oral + " \u2192 " + it.written.join("、"), source: "例：" + it.ex[1], type: "雅言" }) +
          "</div>" +
          '<div class="pair"><i>口</i><span class="a">' + esc(it.ex[0]) + '</span><i>書</i><span class="b">' + esc(it.ex[1]) + "</span></div></div>";
      }).join("") + "</div>" + groupFoot("g:" + cat.cat);
  }

  // ---------- 理路 ----------
  function viewLogic() {
    var L = D.logic;
    return head("理路 \u00b7 " + countRead("logic") + " / " + countAll("logic"), "讓文章有條理", "有邏輯的文章，讀者永遠知道自己在哪裡：這一句與上一句是什麼關係，這一段在全文裡做什麼。") +
      '<h2 class="sec" id="l-conn">銜接語<small>句與句之間的路標</small>' + readBtn("l:conn") + "</h2>" +
      '<div class="grid g3">' + L.connectors.map(function (c) {
        return '<div class="card conn"><h3>' + c.name + "<small>" + c.use + "</small></h3>" +
          '<div class="phr">' + c.phrases.map(function (p) { return "<span>" + esc(p) + "</span>"; }).join("") + "</div>" +
          "<p>" + esc(c.ex) + "</p></div>";
      }).join("") + "</div>" +
      '<h2 class="sec" id="l-skel">段落骨架<small>四種常用的排法</small>' + readBtn("l:skel") + "</h2>" +
      '<div class="grid g2">' + L.skeletons.map(function (s) {
        return '<div class="card skel"><h3>' + esc(s.name) + '</h3><p class="when">' + esc(s.when) + "</p>" +
          s.moves.map(function (m) { return '<div class="move"><span>' + m.m + "</span><div>" + esc(m.t) + "</div></div>"; }).join("") +
          "</div>";
      }).join("") + "</div>" +
      '<h2 class="sec" id="l-gap">常見的斷裂<small>讀起來「怪怪的」，多半是這五種</small>' + readBtn("l:gap") + "</h2>" +
      '<div class="grid g2">' + L.gaps.map(function (g) {
        return '<div class="card gap"><h3>' + g.name + '</h3><p class="desc">' + esc(g.desc) + "</p>" +
          '<p class="l x"><b>斷</b>' + esc(g.bad) + '</p><p class="l o"><b>接</b>' + esc(g.good) + "</p></div>";
      }).join("") + "</div>";
  }

  // ---------- 詞庫 ----------
  var wordFilter = D.words[0].group;
  function viewWords() {
    var g = D.words.filter(function (x) { return x.group === wordFilter; })[0] || D.words[0];
    return head("詞庫 \u00b7 " + countRead("words") + " / " + countAll("words"), "口袋裡的詞", "這些詞不冷僻，只是平常說話用不到。每個詞附釋義與一個例句，看它放在句子裡的樣子。") +
      chips({ key: "word", unit: function (k) { return "w:" + k; } }, D.words.map(function (x) { return x.group; }), g.group) +
      '<p class="group-hint">' + esc(g.hint) + "</p>" +
      '<div class="grid g3">' + g.items.map(function (it, i) {
        return '<div class="card word"><div class="row"><b>' + esc(it.w) + "</b>" +
          saveBtn({ id: "w:" + g.group + ":" + i, text: it.w + ":" + it.g, source: "例：" + it.ex, type: "詞" }) + "</div>" +
          '<p class="g">' + esc(it.g) + '</p><p class="ex2">' + esc(it.ex) + "</p></div>";
      }).join("") + "</div>" + groupFoot("w:" + g.group);
  }

  // ---------- 摘句 ----------
  var quoteFilter = D.quotes[0].theme, quoteHide = false;
  function veil(q) {
    var m = q.match(/^(.+?[\uff0c\uff1b\uff1f\uff01\u3002])(.+)$/);
    if (!m) return esc(q);
    return esc(m[1]) + '<span class="veil" tabindex="0" role="button" title="點一下看下句">' + esc(m[2]) + "</span>";
  }
  function viewQuotes() {
    var g = D.quotes.filter(function (x) { return x.theme === quoteFilter; })[0] || D.quotes[0];
    return head("摘句 \u00b7 " + countRead("quotes") + " / " + countAll("quotes"), "攢一點好句子", "依主題整理的古典名句。每句附一行說明，指出它的寫法，方便日後化用。") +
      chips({ key: "quote", unit: function (k) { return "q:" + k; } }, D.quotes.map(function (x) { return x.theme; }), g.theme) +
      '<div class="mode"><button class="tool' + (quoteHide ? " on" : "") + '" data-act="hide-quote">' + (quoteHide ? "顯示全句" : "遮住下句") + "</button>" +
      "<span>" + (quoteHide ? "看上句，想下句；點灰色的地方揭曉。" : "想試試自己記得多少，可以遮住下句。") + "</span></div>" +
      '<div class="grid g2">' + g.items.map(function (it, i) {
        return '<div class="card quote"><q>' + (quoteHide ? veil(it.q) : esc(it.q)) + "</q>" +
          '<div class="row"><span class="src">' + esc(it.s) + "</span>" +
          saveBtn({ id: "q:" + g.theme + ":" + i, text: it.q, source: it.s, type: g.theme }) + "</div>" +
          '<p class="n">' + esc(it.n) + "</p></div>";
      }).join("") + "</div>" + groupFoot("q:" + g.theme);
  }

  // ---------- 摘抄本 ----------
  function viewNotebook() {
    var list = notebook.get();
    var html = head("摘抄本", "我收下的句子", "在任何一頁按下 \u2606，句子就會收到這裡。內容只存在這台裝置的瀏覽器裡。");
    if (!list.length) {
      return html + '<div class="card empty"><b>\u2606</b>還沒有收藏。去<a href="#/quotes">摘句</a>或<a href="#/read">範文精讀</a>逛逛吧。</div>';
    }
    return html +
      '<div class="nb-tools"><button class="btn" data-act="copy">複製全部</button><button class="btn ghost" data-act="download">下載成文字檔</button></div>' +
      '<div class="grid">' + list.map(function (it) {
        return '<div class="card nb-item"><div><p class="t">' + esc(it.text) + '</p><span class="src">' + esc(it.source) + "</span></div>" +
          '<span class="tag c-mauve">' + esc(it.type) + "</span>" + saveBtn(it) + "</div>";
      }).join("") + "</div>";
  }
  function notebookText() {
    return notebook.get().map(function (it) { return it.text + "\n\u2014\u2014" + it.source; }).join("\n\n");
  }

  // ---------- 足跡 ----------
  function viewProgress() {
    var p = prog(), s = stats();
    var cells = "", end = new Date(), start = addDays(end, -(15 * 7 - 1) - end.getDay());
    for (var d = start; d <= end; d = addDays(d, 1)) {
      var k = dateStr(d), n = p.days[k] || 0;
      var lv = n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : 3;
      cells += '<i class="lv' + lv + '" title="' + k + " \u00b7 " + n + ' 個單元"></i>';
    }
    return head("足跡", "走過的路", "這裡記的是你讀過什麼、連續讀了幾天。沒有分數，也沒有排名；紀錄只存在這台裝置的瀏覽器裡。") +
      '<div class="stats">' +
      '<div class="card stat"><b>' + s.cur + "</b><span>連續天數</span></div>" +
      '<div class="card stat"><b>' + s.best + "</b><span>最長連續</span></div>" +
      '<div class="card stat"><b>' + s.read + "<small> / " + s.total + "</small></b><span>已讀單元</span></div>" +
      '<div class="card stat"><b>' + s.done + "</b><span>完成功課的天數</span></div>" +
      '<div class="card stat"><b>' + s.saved + "</b><span>摘抄的句子</span></div>" +
      "</div>" +
      '<h2 class="sec">各區進度</h2><div class="card bars">' + SECTIONS.map(function (sec) {
        var a = countRead(sec.key), b = countAll(sec.key);
        return '<a class="bar" href="#/' + sec.key + '"><span>' + sec.name + '</span><div class="track"><div class="fill f-' + sec.color + '" style="width:' + Math.round(a / b * 100) + '%"></div></div><em>' + a + " / " + b + "</em></a>";
      }).join("") + "</div>" +
      '<h2 class="sec">近十五週<small>顏色越深，當天讀得越多</small></h2><div class="card heat-wrap"><div class="heat">' + cells + "</div></div>" +
      '<h2 class="sec">印譜<small>' + BADGES.filter(function (b) { return p.badges[b.id]; }).length + " / " + BADGES.length + '</small></h2><div class="badges">' + BADGES.map(function (b) {
        var on = !!p.badges[b.id];
        return '<div class="card badge' + (on ? " on" : "") + '"><span class="seal-b' + (on ? " on" : "") + '">' + b.seal + "</span><b>" + b.name + "</b><span>" + b.desc + "</span>" +
          (on ? "<em>" + p.badges[b.id] + "</em>" : "") + "</div>";
      }).join("") + "</div>" +
      '<p class="reset"><button class="linkish" data-act="reset">清除這台裝置上的閱讀紀錄</button></p>';
  }

  // ---------- 路由 ----------
  function render(keepScroll) {
    var parts = location.hash.replace(/^#\/?/, "").split("/");
    var r = parts[0] || "home", arg = parts[1] ? decodeURIComponent(parts[1]) : "";
    saveables = {};
    var html;
    if (r === "read") html = arg ? viewPassage(arg) : viewRead();
    else if (r === "classical") html = arg ? viewClassical(arg) : viewClassicalList();
    else if (r === "rhetoric") html = viewRhetoric();
    else if (r === "register") { if (arg) regFilter = arg; html = viewRegister(); }
    else if (r === "logic") html = viewLogic();
    else if (r === "words") { if (arg) wordFilter = arg; html = viewWords(); }
    else if (r === "quotes") { if (arg) quoteFilter = arg; html = viewQuotes(); }
    else if (r === "notebook") html = viewNotebook();
    else if (r === "progress") html = viewProgress();
    else { r = "home"; html = viewHome(); }
    app.innerHTML = html;
    document.querySelectorAll("#nav a").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("data-r") === r);
    });
    updateChrome();
    if (keepScroll) return;
    var target = null;
    if (r === "rhetoric" && arg) target = document.getElementById("dev-" + arg);
    if (r === "logic" && arg) target = document.getElementById("l-" + arg);
    if (target) { target.scrollIntoView({ block: "start" }); target.classList.add("flash"); return; }
    window.scrollTo(0, 0);
  }
  function rerender() { var y = window.scrollY; render(true); window.scrollTo(0, y); }

  // ---------- 事件 ----------
  app.addEventListener("click", function (e) {
    var t = e.target;
    var save = t.closest("[data-save]");
    if (save) {
      e.preventDefault();
      var item = saveables[save.getAttribute("data-save")];
      var list = notebook.get(), i = -1;
      list.forEach(function (x, k) { if (x.id === item.id) i = k; });
      if (i >= 0) list.splice(i, 1);
      else list.unshift({ id: item.id, text: item.text, source: item.source, type: item.type });
      notebook.set(list);
      if (location.hash.indexOf("notebook") >= 0) { render(true); return; }
      var on = i < 0;
      save.classList.toggle("on", on);
      save.textContent = on ? "\u2605" : "\u2606";
      save.setAttribute("aria-pressed", on);
      save.title = on ? "從摘抄本移除" : "收進摘抄本";
      updateChrome();
      checkBadges();
      return;
    }
    var rd = t.closest("[data-read]");
    if (rd) {
      e.preventDefault();
      var nowOn = toggleRead(rd.getAttribute("data-read"));
      rd.classList.toggle("on", nowOn);
      rd.textContent = nowOn ? "已讀" : rd.getAttribute("data-label");
      rd.setAttribute("aria-pressed", nowOn);
      if (nowOn) { rd.classList.remove("pop"); void rd.offsetWidth; rd.classList.add("pop"); }
      updateChrome();
      checkBadges();
      return;
    }
    var f = t.closest("[data-filter]");
    if (f) {
      var v = f.getAttribute("data-v"), k = f.getAttribute("data-filter");
      if (k === "read") { readFilter = v; rerender(); return; }
      var route = { reg: "register", word: "words", quote: "quotes" }[k];
      if (k === "reg") regFilter = v;
      if (k === "word") wordFilter = v;
      if (k === "quote") quoteFilter = v;
      history.replaceState(null, "", "#/" + route + "/" + encodeURIComponent(v));
      rerender();
      return;
    }
    var m = t.closest("mark");
    if (m) { activate(m.getAttribute("data-n"), true); return; }
    var vl = t.closest(".veil");
    if (vl) { vl.classList.add("show"); return; }
    var tr = t.closest(".veiled .t");
    if (tr) { tr.classList.add("show"); return; }
    var act = t.closest("[data-act]");
    if (!act) return;
    var a = act.getAttribute("data-act");
    if (a === "vertical") {
      var box = document.getElementById("ptext");
      var on2 = box.classList.toggle("vertical");
      localStorage.setItem("lianzi.vertical", on2 ? "1" : "0");
      act.textContent = on2 ? "橫排" : "直排";
    }
    if (a === "hide-trans") { hideTrans = !hideTrans; rerender(); }
    if (a === "hide-quote") { quoteHide = !quoteHide; rerender(); }
    if (a === "copy") {
      var done = function () { act.textContent = "已複製"; setTimeout(function () { act.textContent = "複製全部"; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(notebookText()).then(done, function () {});
    }
    if (a === "download") {
      var blob = new Blob([notebookText()], { type: "text/plain;charset=utf-8" });
      var link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "摘抄本.txt";
      link.click();
      URL.revokeObjectURL(link.href);
    }
    if (a === "reset") {
      if (window.confirm("確定要清除閱讀紀錄嗎？連續天數與印章都會歸零，摘抄本不受影響。")) {
        localStorage.removeItem(PG_KEY);
        render();
      }
    }
  });
  app.addEventListener("mouseover", function (e) {
    var el = e.target.closest("mark, .note");
    if (el) activate(el.getAttribute("data-n"), false);
  });
  app.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var t = e.target;
    if (t.tagName === "MARK") { e.preventDefault(); activate(t.getAttribute("data-n"), true); }
    else if (t.classList.contains("veil") || (t.classList.contains("t") && t.closest(".veiled"))) { e.preventDefault(); t.classList.add("show"); }
  });

  // ---------- 啟動 ----------
  document.title = SITE.name + "|中文寫作積累";
  document.getElementById("brandSeal").textContent = SITE.seal;
  document.getElementById("brandName").textContent = SITE.name;
  window.addEventListener("hashchange", function () { render(); });
  render();
})();
