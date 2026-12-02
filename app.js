(function () {
  "use strict";

  var STORE_PREFIX = "ce3_best_";
  var EXAM_SIZE = 50;
  var EXAM_MINUTES = 40;
  var PASS = 60;

  var byNum = {};
  MODULES.forEach(function (m) { byNum[m.n] = m; });

  function halfOf(n) { return n <= 13 ? "mid" : "end"; }
  var HALVES = {
    mid: { title: "Мидтерм", sub: "модули 1–13", from: 1, to: 13 },
    end: { title: "Ендтерм", sub: "модули 14–27", from: 14, to: 27 }
  };

  var ALL = { mid: [], end: [] };
  MODULES.forEach(function (m) {
    m.questions.forEach(function (q) { ALL[halfOf(m.n)].push({ m: m.n, q: q }); });
  });

  var state = {
    module: null,
    test: null,
    view: "home",
    half: null,
    timer: null
  };

  /* ---------- storage ---------- */

  function bestOf(n) {
    try {
      var v = localStorage.getItem(STORE_PREFIX + n);
      return v === null ? null : parseInt(v, 10);
    } catch (e) { return null; }
  }

  function saveBest(n, pct) {
    try {
      var cur = bestOf(n);
      if (cur === null || pct > cur) localStorage.setItem(STORE_PREFIX + n, String(pct));
    } catch (e) { /* ignore */ }
  }

  function resetAll() {
    try {
      MODULES.forEach(function (m) { localStorage.removeItem(STORE_PREFIX + m.n); });
    } catch (e) { /* ignore */ }
  }

  /* ---------- helpers ---------- */

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function formatTime(s) {
    if (s < 0) s = 0;
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  }

  function stopTimer() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }

  /* ---------- sidebar ---------- */

  function buildNav() {
    var nav = document.getElementById("nav");
    clear(nav);

    ["mid", "end"].forEach(function (key) {
      var h = HALVES[key];
      var btn = el("button", "nav-item exam-item" + (state.view === "exam" && state.half === key ? " active" : ""));
      btn.type = "button";
      btn.appendChild(el("span", "nav-num exam-num", key === "mid" ? "M" : "E"));
      var t = el("span", "nav-title exam-title");
      t.appendChild(el("strong", null, "Экзамен · " + h.title));
      t.appendChild(el("span", null, "50 вопросов · 40 минут"));
      btn.appendChild(t);
      btn.addEventListener("click", function () { location.hash = "#/exam/" + key; });
      nav.appendChild(btn);
    });

    ["mid", "end"].forEach(function (key) {
      var h = HALVES[key];
      nav.appendChild(el("div", "nav-group-label", h.title + " · " + h.sub));
      for (var n = h.from; n <= h.to; n++) {
        var mod = byNum[n];
        if (!mod) continue;
        var active = state.module && state.module.n === n && state.view !== "exam";
        var b = el("button", "nav-item" + (active ? " active" : ""));
        b.type = "button";
        b.appendChild(el("span", "nav-num", String(n)));
        b.appendChild(el("span", "nav-title", "M" + n + " · " + mod.title));
        var best = bestOf(n);
        if (best !== null && mod.questions.length) b.appendChild(el("span", "nav-score", best + "%"));
        (function (num) {
          b.addEventListener("click", function () { location.hash = "#/m/" + num; });
        })(n);
        nav.appendChild(b);
      }
    });

    var done = 0;
    MODULES.forEach(function (m) { if (m.questions.length && (bestOf(m.n) || 0) >= PASS) done++; });
    var pct = Math.round((done / MODULES.length) * 100);
    document.getElementById("overall-pct").textContent = pct + "%";
    document.getElementById("overall-bar").style.width = pct + "%";
  }

  /* ---------- landing ---------- */

  function renderHome(main) {
    clear(main);
    state.view = "home";
    state.module = null;
    state.half = null;
    buildNav();

    main.appendChild(el("div", "hero-tag", "Cybersecurity Essentials 3.0"));
    var h1 = el("h1");
    h1.appendChild(document.createTextNode("Что готовим?"));
    var sub = el("small");
    sub.textContent = "Выбери половину курса: мидтерм или ендтерм.";
    h1.appendChild(sub);
    main.appendChild(h1);

    var grid = el("div", "choice-grid");
    ["mid", "end"].forEach(function (key) {
      var h = HALVES[key];
      var mods = MODULES.filter(function (m) { return m.n >= h.from && m.n <= h.to; });
      var qCount = mods.reduce(function (s, m) { return s + m.questions.length; }, 0);

      var card = el("div", "choice-card " + key);
      card.appendChild(el("div", "choice-kicker", h.title));
      card.appendChild(el("div", "choice-title", h.sub));
      card.appendChild(el("p", "choice-desc", mods.length + " лекций · " + qCount + " вопросов в банке"));

      var actions = el("div", "choice-actions");
      var open = el("button", "primary-btn", "Открыть лекции");
      open.type = "button";
      open.addEventListener("click", function () { location.hash = "#/" + key; });
      var exam = el("button", "secondary-btn", "Экзамен · 50");
      exam.type = "button";
      exam.addEventListener("click", function () { location.hash = "#/exam/" + key; });
      actions.appendChild(open);
      actions.appendChild(exam);
      card.appendChild(actions);

      grid.appendChild(card);
    });
    main.appendChild(grid);
  }

  /* ---------- half page ---------- */

  function renderHalf(main, key) {
    clear(main);
    state.view = "half";
    state.half = key;
    state.module = null;
    buildNav();
    window.scrollTo(0, 0);

    var h = HALVES[key];
    main.appendChild(el("div", "hero-tag", h.title + " · " + h.sub));

    var h1 = el("h1");
    h1.appendChild(document.createTextNode(h.title));
    var sub = el("small");
    sub.textContent = "Выбери лекцию: объяснение по-русски, тезисы с переводом и тест.";
    h1.appendChild(sub);
    main.appendChild(h1);

    var cta = el("div", "home-cta");
    var examBtn = el("button", "primary-btn", "Экзамен · 50 случайных вопросов");
    examBtn.type = "button";
    examBtn.addEventListener("click", function () { location.hash = "#/exam/" + key; });
    cta.appendChild(examBtn);
    main.appendChild(cta);

    var head = el("div", "section-head");
    head.appendChild(el("h2", null, "Лекции"));
    head.appendChild(el("span", null, MODULES.filter(function (m) { return m.n >= h.from && m.n <= h.to; }).length + " шт."));
    main.appendChild(head);

    var grid = el("div", "home-grid");
    MODULES.forEach(function (m) {
      if (m.n < h.from || m.n > h.to) return;
      var card = el("div", "home-card");
      card.appendChild(el("div", "num", "Модуль " + m.n));
      card.appendChild(el("div", "t", m.title));
      var meta = el("div", "meta");
      meta.appendChild(el("span", null, m.facts.length + " тезисов"));
      meta.appendChild(el("span", null, m.questions.length + " вопросов"));
      card.appendChild(meta);
      var best = bestOf(m.n);
      if (best !== null) card.appendChild(el("div", "card-best", "лучший результат: " + best + "%"));
      card.addEventListener("click", function () { location.hash = "#/m/" + m.n; });
      grid.appendChild(card);
    });
    main.appendChild(grid);
  }

  /* ---------- theory ---------- */

  function renderModule(main, mod) {
    clear(main);
    state.view = "module";
    state.module = mod;
    state.test = null;
    stopTimer();
    buildNav();
    window.scrollTo(0, 0);

    main.appendChild(el("div", "hero-tag", (mod.n <= 13 ? "Мидтерм" : "Ендтерм") + " · модуль " + mod.n));
    main.appendChild(el("h1", null, "M" + mod.n + " · " + mod.title));

    if (mod.ru) {
      var ruCard = el("div", "card ru-card");
      var ruHead = el("div", "ru-head");
      ruHead.appendChild(el("span", "ru-flag", "RU"));
      ruHead.appendChild(el("span", "ru-title", "Объяснение по-русски"));
      ruCard.appendChild(ruHead);
      ruCard.appendChild(el("p", "ru-text", mod.ru));
      main.appendChild(ruCard);
    }

    var head = el("div", "section-head");
    head.appendChild(el("h2", null, "Тезисы и перевод"));
    head.appendChild(el("span", null, mod.facts.length + " шт."));
    main.appendChild(head);

    var card = el("div", "card");
    var facts = el("div", "facts facts-pairs");
    mod.facts.forEach(function (f) {
      var row = el("div", "fact-row");
      row.appendChild(el("div", "fact-en", f.en));
      row.appendChild(el("div", "fact-ru", f.ru || "—"));
      facts.appendChild(row);
    });

    if (mod.facts.length > 10) {
      facts.classList.add("collapsed");
      var more = el("button", "more-btn", "Показать все " + mod.facts.length + " тезисов");
      more.type = "button";
      more.addEventListener("click", function () {
        facts.classList.toggle("collapsed");
        more.textContent = facts.classList.contains("collapsed")
          ? "Показать все " + mod.facts.length + " тезисов" : "Свернуть";
      });
      card.appendChild(facts);
      card.appendChild(more);
    } else {
      card.appendChild(facts);
    }
    main.appendChild(card);

    if (mod.slides && mod.slides.length) {
      var sh = el("div", "section-head");
      sh.appendChild(el("h2", null, "Полный текст лекции"));
      sh.appendChild(el("span", null, mod.slides.length + " слайдов"));
      main.appendChild(sh);

      var det = el("details", "card full-card");
      det.appendChild(el("summary", "full-summary", "Открыть конспект всех слайдов (дословно)"));
      var body = el("div", "fulltext");
      body.textContent = mod.slides.map(function (s) { return "— Слайд " + s.n + " —\n" + s.t; }).join("\n\n");
      det.appendChild(body);
      main.appendChild(det);
    }

    var qHead = el("div", "section-head");
    qHead.appendChild(el("h2", null, "Тест"));
    qHead.appendChild(el("span", null, mod.questions.length + " вопросов"));
    main.appendChild(qHead);

    var testCard = el("div", "card test-cta");
    testCard.appendChild(el("p", "q-text", "Вопросы на отдельном экране: отвечаешь — сразу видишь верно/неверно и пояснение."));
    var actions = el("div", "quiz-actions");
    var go = el("button", "primary-btn", "Пройти тест · " + mod.questions.length);
    go.type = "button";
    go.addEventListener("click", function () { location.hash = "#/m/" + mod.n + "/test"; });
    actions.appendChild(go);
    testCard.appendChild(actions);
    main.appendChild(testCard);

    var navRow = el("div", "module-nav");
    if (byNum[mod.n - 1]) {
      var prev = el("button", "secondary-btn", "← M" + (mod.n - 1));
      prev.type = "button";
      prev.addEventListener("click", function () { location.hash = "#/m/" + (mod.n - 1); });
      navRow.appendChild(prev);
    }
    if (byNum[mod.n + 1]) {
      var next = el("button", "secondary-btn", "M" + (mod.n + 1) + " →");
      next.type = "button";
      next.addEventListener("click", function () { location.hash = "#/m/" + (mod.n + 1); });
      navRow.appendChild(next);
    }
    main.appendChild(navRow);
  }

  /* ---------- test runner (module test + exam) ---------- */

  function startTest(main, opts) {
    state.view = opts.kind;
    state.test = {
      kind: opts.kind,
      half: opts.half,
      items: opts.items,
      i: 0,
      answers: new Array(opts.items.length).fill(null),
      selected: null,
      left: opts.minutes ? opts.minutes * 60 : null,
      backHash: opts.backHash,
      title: opts.title,
      moduleNum: opts.moduleNum
    };
    clear(main);

    if (opts.minutes) {
      stopTimer();
      state.timer = setInterval(function () {
        var t = state.test;
        if (!t || t.finished) return;
        t.left--;
        var node = document.getElementById("test-timer");
        if (node) node.textContent = formatTime(t.left);
        if (t.left <= 0) { stopTimer(); finishTest(main); }
      }, 1000);
    }
    renderTestQuestion(main);
  }

  function renderTestQuestion(main) {
    clear(main);
    var t = state.test;
    var item = t.items[t.i];
    var q = item.q;
    var total = t.items.length;
    var answered = t.selected !== null;
    var instant = t.kind === "module";

    var top = el("div", "exam-top");
    var back = el("button", "ghost-link", "← " + (t.kind === "exam" ? "Выйти" : "К теории"));
    back.type = "button";
    back.addEventListener("click", function () { location.hash = t.backHash; });
    top.appendChild(back);
    var right = el("div", "exam-right");
    if (t.left !== null) {
      var timer = el("div", "exam-timer", formatTime(t.left));
      timer.id = "test-timer";
      right.appendChild(timer);
    }
    right.appendChild(el("span", "exam-progress", "Вопрос " + (t.i + 1) + " / " + total));
    top.appendChild(right);
    main.appendChild(top);

    var bar = el("div", "quiz-bar");
    var fill = el("div");
    fill.style.width = ((t.i + 1) / total) * 100 + "%";
    bar.appendChild(fill);
    main.appendChild(bar);

    var card = el("div", "card q-card");
    card.appendChild(el("p", "q-text", q.q));

    var opts = el("div", "options");
    q.o.forEach(function (text, i) {
      var b = el("button", "option");
      b.type = "button";
      b.appendChild(el("span", "key", "ABCD"[i]));
      b.appendChild(el("span", null, text));
      if (answered) {
        b.disabled = true;
        if (instant) {
          if (i === q.a) b.classList.add("correct");
          if (t.selected === i && i !== q.a) b.classList.add("wrong");
        } else if (t.selected === i) {
          b.classList.add("picked");
        }
      } else {
        b.addEventListener("click", function () {
          t.selected = i;
          t.answers[t.i] = i;
          renderTestQuestion(main);
        });
      }
      opts.appendChild(b);
    });
    card.appendChild(opts);

    if (answered && instant) {
      var ex = el("div", "explain");
      ex.appendChild(el("b", null, t.selected === q.a ? "Верно. " : "Правильный ответ: " + "ABCD"[q.a] + ". "));
      if (q.e) ex.appendChild(document.createTextNode(q.e));
      card.appendChild(ex);
    }

    if (answered) {
      var actions = el("div", "quiz-actions");
      var next = el("button", "primary-btn", t.i === total - 1 ? "Результат" : "Далее");
      next.type = "button";
      next.addEventListener("click", function () {
        if (t.i === total - 1) { finishTest(main); }
        else { t.i++; t.selected = null; renderTestQuestion(main); }
      });
      actions.appendChild(next);
      card.appendChild(actions);
    } else {
      main.appendChild(card);
      main.appendChild(el("div", "test-hint", instant
        ? "Выбери вариант — сразу увидишь, верно ли, и пояснение."
        : "Выбери вариант. Правильные ответы появятся только после завершения экзамена."));
      return;
    }

    main.appendChild(card);
  }

  function finishTest(main) {
    var t = state.test;
    t.finished = true;
    stopTimer();
    clear(main);

    var correct = 0;
    t.items.forEach(function (item, i) { if (t.answers[i] === item.q.a) correct++; });
    var total = t.items.length;
    var pct = Math.round((correct / total) * 100);

    if (t.kind === "module") saveBest(t.moduleNum, pct);

    main.appendChild(el("div", "hero-tag", t.kind === "exam" ? "Результат экзамена" : "Результат теста"));

    var big = el("div", "big " + (pct >= 80 ? "ok" : pct >= PASS ? "mid" : "bad"), pct + "%");
    big.style.fontSize = "56px";
    big.style.textAlign = "center";
    big.style.margin = "10px 0 4px";
    main.appendChild(big);

    var note = el("p", null, "Правильно " + correct + " из " + total +
      (t.left !== null ? " · осталось " + formatTime(t.left) : ""));
    note.style.textAlign = "center";
    note.style.color = "var(--muted)";
    main.appendChild(note);

    var actions = el("div", "result-actions");
    actions.style.margin = "18px 0 28px";

    var again = el("button", "primary-btn", "Ещё раз");
    again.type = "button";
    again.addEventListener("click", function () {
      if (t.kind === "exam") { startTest(main, examOptions(t.half)); }
      else { startTest(main, moduleTestOptions(t.moduleNum)); }
    });
    var back = el("button", "secondary-btn", t.kind === "exam" ? "К лекциям" : "К теории");
    back.type = "button";
    back.addEventListener("click", function () { location.hash = t.backHash; });
    actions.appendChild(again);
    actions.appendChild(back);
    main.appendChild(actions);

    var wrong = [];
    t.items.forEach(function (item, i) { if (t.answers[i] !== item.q.a) wrong.push({ item: item, mine: t.answers[i] }); });

    var h2 = el("div", "section-head");
    h2.appendChild(el("h2", null, "Разбор ошибок"));
    h2.appendChild(el("span", null, wrong.length + " шт."));
    main.appendChild(h2);

    if (!wrong.length) {
      var perfect = el("div", "card q-card");
      perfect.appendChild(el("p", "q-text", "Ошибок нет."));
      main.appendChild(perfect);
      return;
    }

    wrong.forEach(function (w, idx) {
      var c = el("div", "card review-card");
      c.appendChild(el("div", "review-mod", "Модуль " + w.item.m + " · ошибка " + (idx + 1)));
      c.appendChild(el("p", "q-text", w.item.q.q));
      var mine = w.mine === null ? "нет ответа" : "ABCD"[w.mine] + ") " + w.item.q.o[w.mine];
      c.appendChild(el("div", "review-line bad", "Твой ответ: " + mine));
      c.appendChild(el("div", "review-line good", "Правильно: " + "ABCD"[w.item.q.a] + ") " + w.item.q.o[w.item.q.a]));
      if (w.item.q.e) c.appendChild(el("div", "explain", w.item.q.e));
      main.appendChild(c);
    });
  }

  /* ---------- options builders ---------- */

  function moduleTestOptions(num) {
    var mod = byNum[num];
    return {
      kind: "module",
      items: mod.questions.map(function (q) { return { m: mod.n, q: q }; }),
      minutes: 0,
      backHash: "#/m/" + num,
      moduleNum: num,
      title: "M" + num
    };
  }

  function examOptions(half) {
    var pool = ALL[half];
    var count = Math.min(EXAM_SIZE, pool.length);
    return {
      kind: "exam",
      items: shuffle(pool).slice(0, count),
      minutes: EXAM_MINUTES,
      backHash: "#/" + half,
      half: half,
      title: HALVES[half].title
    };
  }

  function renderExamIntro(main, half) {
    clear(main);
    state.view = "exam";
    state.half = half;
    state.module = null;
    state.test = null;
    stopTimer();
    buildNav();
    window.scrollTo(0, 0);

    var h = HALVES[half];
    main.appendChild(el("div", "hero-tag", "Экзамен · " + h.title));
    var h1 = el("h1");
    h1.appendChild(document.createTextNode("50 случайных вопросов"));
    var sub = el("small");
    sub.textContent = "Только модули " + h.sub + ". 40 минут, без подсказок.";
    h1.appendChild(sub);
    main.appendChild(h1);

    var card = el("div", "card exam-intro");
    card.appendChild(el("p", null, "Вопросы берутся случайно из банка этой половины курса (" + ALL[half].length + " шт.). Ответы и пояснения — только после завершения."));
    var actions = el("div", "quiz-actions");
    var start = el("button", "primary-btn", "Начать экзамен");
    start.type = "button";
    start.addEventListener("click", function () { startTest(main, examOptions(half)); });
    actions.appendChild(start);
    card.appendChild(actions);
    main.appendChild(card);
  }

  /* ---------- router ---------- */

  function route() {
    var main = document.getElementById("main");
    var hash = location.hash || "#/home";
    stopTimer();

    var mExam = hash.match(/^#\/exam\/(mid|end)$/);
    if (mExam) { renderExamIntro(main, mExam[1]); return; }

    var mHalf = hash.match(/^#\/(mid|end)$/);
    if (mHalf) { renderHalf(main, mHalf[1]); return; }

    var mTest = hash.match(/^#\/m\/(\d+)\/test$/);
    if (mTest && byNum[parseInt(mTest[1], 10)]) {
      var modT = byNum[parseInt(mTest[1], 10)];
      state.module = modT;
      startTest(main, moduleTestOptions(modT.n));
      return;
    }

    var mMod = hash.match(/^#\/m\/(\d+)$/);
    if (mMod && byNum[parseInt(mMod[1], 10)]) {
      renderModule(main, byNum[parseInt(mMod[1], 10)]);
      return;
    }

    renderHome(main);
  }

  document.getElementById("reset-progress").addEventListener("click", function () {
    resetAll();
    buildNav();
    route();
  });

  window.addEventListener("hashchange", route);
  document.addEventListener("DOMContentLoaded", function () {
    var sub = document.getElementById("brand-sub");
    var total = MODULES.reduce(function (s, m) { return s + m.questions.length; }, 0);
    if (sub) sub.textContent = MODULES.length + " лекций · " + total + " вопросов";
    buildNav();
    route();
  });

  document.addEventListener("keydown", function (e) {
    if (!state.test || state.test.finished) return;
    var k = e.key.toUpperCase();
    var idx = "ABCD".indexOf(k);
    if (idx === -1 && "1234".indexOf(k) !== -1) idx = parseInt(k, 10) - 1;
    if (idx < 0 || idx > 3) return;
    var main = document.getElementById("main");
    var t = state.test;
    if (t.selected === null || t.selected !== idx) {
      t.selected = idx;
      t.answers[t.i] = idx;
      renderTestQuestion(main);
    }
  });
})();
