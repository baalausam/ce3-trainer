(function () {
  "use strict";

  var STORE_PREFIX = "ce3_best_";
  var QUIZ_THRESHOLD = 60;
  var EXAM_SIZE = 50;
  var EXAM_MINUTES = 40;

  var byNum = {};
  MODULES.forEach(function (m) { byNum[m.n] = m; });
  var TOTAL_Q = MODULES.reduce(function (s, m) { return s + m.questions.length; }, 0);
  var ALL_Q = [];
  MODULES.forEach(function (m) {
    m.questions.forEach(function (q) { ALL_Q.push({ m: m.n, q: q }); });
  });

  var state = { module: null, quiz: null, exam: null, timer: null };
  var currentView = "home";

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

  /* ---------- sidebar ---------- */

  function buildNav() {
    var nav = document.getElementById("nav");
    clear(nav);

    var examBtn = el("button", "nav-item exam-item" + (currentView === "exam" ? " active" : ""));
    examBtn.type = "button";
    examBtn.appendChild(el("span", "nav-num exam-num", "★"));
    var et = el("span", "nav-title exam-title");
    et.appendChild(el("strong", null, "Экзамен"));
    et.appendChild(el("span", null, "50 вопросов · 40 минут"));
    examBtn.appendChild(et);
    examBtn.addEventListener("click", function () { location.hash = "#/exam"; });
    nav.appendChild(examBtn);

    var groups = [
      { label: "Мидтерм · модули 1–13", from: 1, to: 13 },
      { label: "Ендтерм · модули 14–27", from: 14, to: 27 }
    ];

    groups.forEach(function (g) {
      nav.appendChild(el("div", "nav-group-label", g.label));
      for (var n = g.from; n <= g.to; n++) {
        var mod = byNum[n];
        if (!mod) continue;
        var active = state.module && state.module.n === n && currentView !== "exam";
        var btn = el("button", "nav-item" + (active ? " active" : ""));
        btn.type = "button";
        btn.appendChild(el("span", "nav-num", String(n)));
        btn.appendChild(el("span", "nav-title", "M" + n + " · " + mod.title));
        var best = bestOf(n);
        if (best !== null && mod.questions.length > 0) {
          btn.appendChild(el("span", "nav-score", best + "%"));
        }
        (function (num) {
          btn.addEventListener("click", function () { location.hash = "#/m/" + num; });
        })(n);
        nav.appendChild(btn);
      }
    });

    updateOverall();
  }

  function updateOverall() {
    var done = 0;
    MODULES.forEach(function (m) {
      if (m.questions.length && (bestOf(m.n) || 0) >= QUIZ_THRESHOLD) done++;
    });
    var pct = Math.round((done / MODULES.length) * 100);
    document.getElementById("overall-pct").textContent = pct + "%";
    document.getElementById("overall-bar").style.width = pct + "%";
  }

  /* ---------- home ---------- */

  function renderHome(main) {
    clear(main);
    currentView = "home";
    state.module = null;
    buildNav();

    main.appendChild(el("div", "hero-tag", "Cybersecurity Essentials 3.0"));

    var h1 = el("h1");
    h1.appendChild(document.createTextNode("Подготовка к ендтерму"));
    var sub = el("small");
    sub.textContent = "27 лекций: разбор по-русски, полный текст лекции и тест.";
    h1.appendChild(sub);
    main.appendChild(h1);

    var cta = el("div", "home-cta");
    var ex = el("button", "primary-btn", "Пробный экзамен · 50 вопросов");
    ex.type = "button";
    ex.addEventListener("click", function () { location.hash = "#/exam"; });
    cta.appendChild(ex);
    main.appendChild(cta);

    var head = el("div", "section-head");
    head.appendChild(el("h2", null, "Все модули"));
    head.appendChild(el("span", null, TOTAL_Q + " вопросов"));
    main.appendChild(head);

    var grid = el("div", "home-grid");
    MODULES.forEach(function (m) {
      var card = el("div", "home-card");
      card.appendChild(el("div", "num", "Модуль " + m.n));
      card.appendChild(el("div", "t", m.title));
      var meta = el("div", "meta");
      meta.appendChild(el("span", null, m.facts.length + " тезисов"));
      var qn = m.questions.length;
      meta.appendChild(el("span", null, qn ? qn + " вопросов" : "без теста"));
      card.appendChild(meta);
      card.addEventListener("click", function () { location.hash = "#/m/" + m.n; });
      grid.appendChild(card);
    });
    main.appendChild(grid);
  }

  /* ---------- module (theory) ---------- */

  function renderModule(main, mod) {
    clear(main);
    currentView = "module";
    state.module = mod;
    state.quiz = null;
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    buildNav();
    window.scrollTo(0, 0);

    main.appendChild(el("div", "hero-tag", (mod.n <= 13 ? "Мидтерм" : "Ендтерм") + " · модуль " + mod.n));
    main.appendChild(el("h1", null, "M" + mod.n + " · " + mod.title));

    /* russian explanation - first */
    if (mod.ru) {
      var ruCard = el("div", "card ru-card");
      var ruHead = el("div", "ru-head");
      ruHead.appendChild(el("span", "ru-flag", "RU"));
      ruHead.appendChild(el("span", "ru-title", "Объяснение по-русски"));
      ruCard.appendChild(ruHead);
      ruCard.appendChild(el("p", "ru-text", mod.ru));
      main.appendChild(ruCard);
    }

    /* summary facts */
    var head = el("div", "section-head");
    head.appendChild(el("h2", null, "Тезисы из лекции"));
    head.appendChild(el("span", null, mod.facts.length + " шт."));
    main.appendChild(head);

    var card = el("div", "card");
    var facts = el("div", "facts");
    mod.facts.forEach(function (f) { facts.appendChild(el("div", "fact", f)); });

    if (mod.facts.length > 12) {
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

    /* full lecture text */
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

    /* test call-to-action (separate screen) */
    var qHead = el("div", "section-head");
    qHead.appendChild(el("h2", null, "Тест"));
    qHead.appendChild(el("span", null, mod.questions.length + " вопросов"));
    main.appendChild(qHead);

    var testCard = el("div", "card test-cta");
    testCard.appendChild(el("p", "q-text", "Вопросы по модулю — на отдельном экране, без подсказок и без текста лекции."));
    var actions = el("div", "quiz-actions");
    var go = el("button", "primary-btn", "Пройти тест · " + mod.questions.length + " вопросов");
    go.type = "button";
    go.addEventListener("click", function () { location.hash = "#/m/" + mod.n + "/test"; });
    actions.appendChild(go);
    testCard.appendChild(actions);
    main.appendChild(testCard);

    /* prev / next */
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

  /* ---------- module test screen ---------- */

  function renderModuleTest(main, mod) {
    clear(main);
    currentView = "test";
    state.module = mod;
    state.quiz = { i: 0, answers: [], started: true, selected: null };
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    buildNav();
    window.scrollTo(0, 0);

    var top = el("div", "test-head");
    var back = el("button", "ghost-link", "← К теории");
    back.type = "button";
    back.addEventListener("click", function () { location.hash = "#/m/" + mod.n; });
    top.appendChild(back);
    top.appendChild(el("span", "test-head-title", "Модуль " + mod.n + " · " + mod.title));
    main.appendChild(top);

    if (!mod.questions.length) {
      main.appendChild(el("div", "card quiz-empty", "Для этого модуля тест ещё не готов."));
      return;
    }

    var shell = el("div", "card quiz-shell");
    shell.id = "quiz-shell";
    main.appendChild(shell);
    renderQuestion(shell, mod);
  }

  /* ---------- quiz ---------- */

  function renderQuestion(shell, mod) {
    clear(shell);
    var q = mod.questions[state.quiz.i];
    var total = mod.questions.length;
    var idx = state.quiz.i;
    var answered = state.quiz.selected !== null;

    var top = el("div", "quiz-top");
    top.appendChild(el("b", null, "Вопрос " + (idx + 1) + " из " + total));
    top.appendChild(el("span", null, "Модуль " + mod.n));
    shell.appendChild(top);

    var bar = el("div", "quiz-bar");
    var fill = el("div");
    fill.style.width = (idx / total) * 100 + "%";
    bar.appendChild(fill);
    shell.appendChild(bar);

    var card = el("div", "q-card");
    card.appendChild(el("p", "q-text", q.q));

    var opts = el("div", "options");
    q.o.forEach(function (text, i) {
      var b = el("button", "option");
      b.type = "button";
      b.appendChild(el("span", "key", "ABCD"[i]));
      b.appendChild(el("span", null, text));
      if (answered) {
        b.disabled = true;
        if (i === q.a) b.classList.add("correct");
        if (i === state.quiz.selected && i !== q.a) b.classList.add("wrong");
      } else {
        b.addEventListener("click", function () { answer(shell, mod, i); });
      }
      opts.appendChild(b);
    });
    card.appendChild(opts);

    if (answered) {
      var ex = el("div", "explain");
      ex.appendChild(el("b", null, state.quiz.selected === q.a ? "Верно. " : "Правильный ответ: " + "ABCD"[q.a] + ". "));
      ex.appendChild(document.createTextNode(q.e));
      card.appendChild(ex);

      var actions = el("div", "quiz-actions");
      var next = el("button", "primary-btn", idx === total - 1 ? "Результат" : "Далее");
      next.type = "button";
      next.addEventListener("click", function () {
        if (idx === total - 1) { finishQuiz(shell, mod); }
        else { state.quiz.i++; state.quiz.selected = null; renderQuestion(shell, mod); }
      });
      actions.appendChild(next);
      card.appendChild(actions);
    }
    shell.appendChild(card);
  }

  function answer(shell, mod, choice) {
    state.quiz.selected = choice;
    state.quiz.answers.push(choice);
    renderQuestion(shell, mod);
  }

  function finishQuiz(shell, mod) {
    clear(shell);
    var total = mod.questions.length;
    var correct = 0;
    mod.questions.forEach(function (q, i) { if (state.quiz.answers[i] === q.a) correct++; });
    var pct = Math.round((correct / total) * 100);
    saveBest(mod.n, pct);
    updateOverall();
    buildNav();

    var box = el("div", "result");
    box.appendChild(el("div", "big " + (pct >= 80 ? "ok" : pct >= QUIZ_THRESHOLD ? "mid" : "bad"), pct + "%"));
    box.appendChild(el("p", null, "Правильно " + correct + " из " + total +
      (pct >= 80 ? " — отличный результат." : pct >= QUIZ_THRESHOLD ? " — нормально, добей слабые места." : " — вернись к теории и попробуй снова.")));

    var actions = el("div", "result-actions");
    var retry = el("button", "primary-btn", "Пройти заново");
    retry.type = "button";
    retry.addEventListener("click", function () {
      state.quiz = { i: 0, answers: [], started: true, selected: null };
      renderQuestion(shell, mod);
    });
    var toTheory = el("button", "secondary-btn", "К теории");
    toTheory.type = "button";
    toTheory.addEventListener("click", function () { location.hash = "#/m/" + mod.n; });
    actions.appendChild(retry);
    actions.appendChild(toTheory);
    box.appendChild(actions);
    shell.appendChild(box);

    /* list of mistakes */
    if (correct < total) {
      var mistakes = el("div", "mistakes");
      mistakes.appendChild(el("div", "section-head", ""));
      mod.questions.forEach(function (q, i) {
        if (state.quiz.answers[i] === q.a) return;
        var c = el("div", "card review-card");
        c.appendChild(el("div", "review-mod", "Вопрос " + (i + 1)));
        c.appendChild(el("p", "q-text", q.q));
        var mine = state.quiz.answers[i];
        c.appendChild(el("div", "review-line bad", "Твой ответ: " + (mine === null || mine === undefined ? "нет ответа" : "ABCD"[mine] + ") " + q.o[mine])));
        c.appendChild(el("div", "review-line good", "Правильно: " + "ABCD"[q.a] + ") " + q.o[q.a]));
        c.appendChild(el("div", "explain", q.e));
        mistakes.appendChild(c);
      });
      shell.appendChild(mistakes);
    }
  }

  /* ---------- exam ---------- */

  function renderExam(main) {
    clear(main);
    currentView = "exam";
    state.module = null;
    state.exam = null;
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    buildNav();
    window.scrollTo(0, 0);

    main.appendChild(el("div", "hero-tag", "Пробный экзамен"));
    var h1 = el("h1");
    h1.appendChild(document.createTextNode("50 случайных вопросов"));
    var sub = el("small");
    sub.textContent = "40 минут, без подсказок. Результат и разбор ошибок — в конце.";
    h1.appendChild(sub);
    main.appendChild(h1);

    var card = el("div", "card exam-intro");
    card.appendChild(el("p", null, "Вопросы берутся из всех 27 модулей случайно. Работают горячие клавиши 1–4."));
    var actions = el("div", "quiz-actions");
    var start = el("button", "primary-btn", "Начать экзамен");
    start.type = "button";
    start.addEventListener("click", function () { startExam(main); });
    actions.appendChild(start);
    card.appendChild(actions);
    main.appendChild(card);
  }

  function startExam(main) {
    var pool = shuffle(ALL_Q).slice(0, Math.min(EXAM_SIZE, ALL_Q.length));
    state.exam = {
      questions: pool,
      i: 0,
      answers: new Array(pool.length).fill(null),
      selected: null,
      left: EXAM_MINUTES * 60,
      finished: false
    };
    clear(main);
    renderExamQuestion(main);
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(function () {
      if (!state.exam || state.exam.finished) return;
      state.exam.left--;
      var t = document.getElementById("exam-timer");
      if (t) t.textContent = formatTime(state.exam.left);
      if (state.exam.left <= 0) { clearInterval(state.timer); state.timer = null; finishExam(main); }
    }, 1000);
  }

  function formatTime(s) {
    if (s < 0) s = 0;
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  }

  function renderExamQuestion(main) {
    clear(main);
    var ex = state.exam;
    var item = ex.questions[ex.i];
    var q = item.q;

    var bar = el("div", "exam-top");
    bar.appendChild(el("div", "exam-progress", "Вопрос " + (ex.i + 1) + " из " + ex.questions.length + " · модуль " + item.m));
    var timer = el("div", "exam-timer", formatTime(ex.left));
    timer.id = "exam-timer";
    bar.appendChild(timer);
    main.appendChild(bar);

    var progress = el("div", "quiz-bar");
    var fill = el("div");
    fill.style.width = ((ex.i + 1) / ex.questions.length) * 100 + "%";
    progress.appendChild(fill);
    main.appendChild(progress);

    var card = el("div", "card q-card");
    card.appendChild(el("p", "q-text", q.q));
    var opts = el("div", "options");
    q.o.forEach(function (text, i) {
      var b = el("button", "option" + (ex.selected === i ? " picked" : ""));
      b.type = "button";
      b.appendChild(el("span", "key", "ABCD"[i]));
      b.appendChild(el("span", null, text));
      b.addEventListener("click", function () {
        ex.selected = i;
        ex.answers[ex.i] = i;
        renderExamQuestion(main);
      });
      opts.appendChild(b);
    });
    card.appendChild(opts);

    var actions = el("div", "quiz-actions");
    var next = el("button", "primary-btn", ex.i === ex.questions.length - 1 ? "Завершить" : "Далее");
    next.type = "button";
    next.disabled = ex.selected === null;
    next.addEventListener("click", function () {
      if (ex.i === ex.questions.length - 1) { finishExam(main); }
      else { ex.i++; ex.selected = null; renderExamQuestion(main); }
    });
    actions.appendChild(next);
    card.appendChild(actions);
    main.appendChild(card);
  }

  function finishExam(main) {
    var ex = state.exam;
    ex.finished = true;
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    clear(main);

    var correct = 0;
    ex.questions.forEach(function (item, i) { if (ex.answers[i] === item.q.a) correct++; });
    var pct = Math.round((correct / ex.questions.length) * 100);

    main.appendChild(el("div", "hero-tag", "Результат экзамена"));
    var big = el("div", "big " + (pct >= 80 ? "ok" : pct >= 70 ? "mid" : "bad"), pct + "%");
    big.style.fontSize = "56px";
    big.style.textAlign = "center";
    big.style.margin = "10px 0 4px";
    main.appendChild(big);

    var note = el("p", null, "Правильно " + correct + " из " + ex.questions.length + " · осталось времени " + formatTime(ex.left));
    note.style.textAlign = "center";
    note.style.color = "var(--muted)";
    main.appendChild(note);

    var actions = el("div", "result-actions");
    actions.style.margin = "18px 0 28px";
    var again = el("button", "primary-btn", "Ещё раз");
    again.type = "button";
    again.addEventListener("click", function () { startExam(main); });
    var home = el("button", "secondary-btn", "К модулям");
    home.type = "button";
    home.addEventListener("click", function () { location.hash = "#/home"; });
    actions.appendChild(again);
    actions.appendChild(home);
    main.appendChild(actions);

    var wrong = [];
    ex.questions.forEach(function (item, i) {
      if (ex.answers[i] !== item.q.a) wrong.push({ item: item, mine: ex.answers[i] });
    });

    var h2 = el("div", "section-head");
    h2.appendChild(el("h2", null, "Разбор ошибок"));
    h2.appendChild(el("span", null, wrong.length + " шт."));
    main.appendChild(h2);

    if (!wrong.length) {
      var perfect = el("div", "card q-card");
      perfect.appendChild(el("p", "q-text", "Ошибок нет — можно идти на экзамен."));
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
      c.appendChild(el("div", "explain", w.item.q.e));
      main.appendChild(c);
    });
  }

  /* ---------- router ---------- */

  function route() {
    var main = document.getElementById("main");
    var hash = location.hash || "#/home";
    var m = hash.match(/^#\/m\/(\d+)(\/test|\/quiz)?$/);

    if (state.timer) { clearInterval(state.timer); state.timer = null; }

    if (hash === "#/exam") { renderExam(main); return; }

    if (m && byNum[parseInt(m[1], 10)]) {
      var mod = byNum[parseInt(m[1], 10)];
      if (m[2]) { renderModuleTest(main, mod); }
      else { renderModule(main, mod); }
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
    if (sub) sub.textContent = MODULES.length + " лекций · " + TOTAL_Q + " вопросов";
    buildNav();
    route();
  });

  document.addEventListener("keydown", function (e) {
    if (currentView === "exam" && state.exam && !state.exam.finished) {
      var key = e.key.toUpperCase();
      var idx = "ABCD".indexOf(key);
      if (idx === -1 && "1234".indexOf(key) !== -1) idx = parseInt(key, 10) - 1;
      if (idx >= 0 && idx <= 3) {
        var opts = document.querySelectorAll(".option");
        if (opts[idx]) opts[idx].click();
      }
      return;
    }
    if (currentView !== "test" || !state.module || !state.quiz) return;
    if (state.quiz.selected !== null) return;
    var k = e.key.toUpperCase();
    var i2 = "ABCD".indexOf(k);
    if (i2 === -1 && "1234".indexOf(k) !== -1) i2 = parseInt(k, 10) - 1;
    if (i2 < 0 || i2 > 3) return;
    var shell = document.getElementById("quiz-shell");
    if (shell) answer(shell, state.module, i2);
  });
})();
