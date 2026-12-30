((W) => {
  const key = 'wordquest_v1_state';
  const defaults = () => ({
    name: '学习者',
    goal: 30,
    count: 20,
    mode: 'smart',
    theme: 'light',
    auto: false,
    keys: true,
    motion: true,
    sound: false,
  });
  function makeBook(name, records = []) {
    const id = W.uid();
    return { id, name, pending: [], words: records.map((r) => W.createWord(r.word, r.meaning, id)) };
  }
  function initial(text = W.sample) {
    const b = makeBook('探险家 · 核心词汇', W.parseWordFile(text).records);
    return {
      version: 1,
      books: [b],
      bookId: b.id,
      settings: defaults(),
      user: {
        totalAnswers: 0,
        totalCorrect: 0,
        totalWrong: 0,
        experience: 0,
        tough: 0,
        spelling: 0,
        perfect: 0,
        bestCombo: 0,
        longestStreak: 0,
      },
      days: {},
      history: [],
      sessions: [],
      session: null,
      scores: { 30: 0, 60: 0, 120: 0 },
      awards: {},
    };
  }
  function prune(s) {
    const b = W.book(s),
      ids = new Set(b.words.map((w) => w.id));
    b.pending = b.pending.filter((id) => ids.has(id));
    // 历史是不可变快照，删除当前词条不扣除已获得的经验和全局答题数。
    if (s.session && (!ids.has(s.session.q.id) || s.session.ids?.some((id) => !ids.has(id)))) {
      W.abandon(s);
      b.pending = b.pending.filter((id) => ids.has(id));
    }
    if (s.session) s.session.queue = s.session.queue.filter((x) => ids.has(x.id));
  }
  function removeWord(s, id) {
    const b = W.book(s);
    b.words = b.words.filter((w) => w.id !== id);
    prune(s);
  }
  function resetBook(s) {
    const b = W.book(s);
    b.words = b.words.map((w) => ({ ...W.createWord(w.word, w.meaning, b.id), isFavorite: w.isFavorite }));
    b.pending = [];
    prune(s);
  }
  // 不把外部对象合并进程序配置。先整体校验，用户确认后才替换状态。
  function validate(s) {
    const assert = (x) => {
      if (!x) throw Error('备份结构、计数或关联不正确');
    };
    const num = (n, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max;
    const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
    const list = Array.isArray,
      bool = (x) => typeof x === 'boolean',
      str = (x, len = 300) => typeof x === 'string' && x.length <= len && x.trim().length > 0;
    const id = (x) => str(x, 80) && /^id_[a-z0-9_]+$/.test(x),
      time = (x) => num(x, 8640000000000000);
    const fields = (o, keys) => assert(obj(o) && keys.split(' ').every((k) => num(o[k])));
    if (s?.version !== 1) throw Error('不兼容的备份版本，需要 WordQuest v1');
    const t = s.settings,
      u = s.user;
    assert(
      obj(t) &&
        str(t.name, 24) &&
        num(t.goal, 9999) &&
        t.goal > 0 &&
        [10, 20, 30, 50].includes(t.count) &&
        str(t.mode, 10) &&
        Object.hasOwn(W.modes, t.mode) &&
        t.mode !== 'review' &&
        ['light', 'dark', 'system'].includes(t.theme),
    );
    for (const k of ['keys', 'auto', 'motion', 'sound']) assert(bool(t[k]));
    fields(u, Object.keys(initial('').user).join(' '));
    fields(s.scores, '30 60 120');
    assert(
      u.totalCorrect + u.totalWrong === u.totalAnswers &&
        u.bestCombo <= u.totalCorrect &&
        u.spelling <= u.totalCorrect &&
        u.tough <= u.totalCorrect,
    );
    assert(obj(s.days) && obj(s.awards));
    let n = 0,
      right = 0;
    for (const [k, d] of Object.entries(s.days)) {
      assert(/^\d{4}-\d\d-\d\d$/.test(k) && W.day(new Date(k + 'T12:00:00')) === k);
      fields(d, 'n right ms mastered');
      assert(d.right <= d.n && d.n > 0);
      n += d.n;
      right += d.right;
    }
    assert(n === u.totalAnswers && right === u.totalCorrect);
    for (const [k, v] of Object.entries(s.awards)) assert(/^[0-9]$/.test(k) && time(v));
    function record(r) {
      assert(
        obj(r) &&
          id(r.token) &&
          id(r.sessionId) &&
          id(r.bookId) &&
          id(r.id) &&
          str(r.word, 100) &&
          str(r.meaning) &&
          str(r.answer) &&
          str(r.correct) &&
          ['zh', 'en', 'spell'].includes(r.type) &&
          bool(r.ok) &&
          time(r.time) &&
          num(r.before, 100) &&
          num(r.after, 100) &&
          str(r.beforeLevel, 10) &&
          Object.hasOwn(W.levels, r.beforeLevel) &&
          num(r.xp, 70) &&
          num(r.wrongCount) &&
          typeof r.retry === 'string',
      );
    }
    const used = new Set();
    assert(list(s.books) && s.books.length && W.book(s));
    for (const b of s.books) {
      assert(id(b.id) && !used.has(b.id) && str(b.name, 40) && list(b.words) && list(b.pending));
      used.add(b.id);
      const names = new Set(),
        ids = new Set();
      for (const w of b.words) {
        assert(id(w.id) && w.bookId === b.id && !used.has(w.id) && str(w.word, 100) && str(w.meaning));
        used.add(w.id);
        ids.add(w.id);
        W.validatePair(w.word, w.meaning);
        const k = W.normalizeWord(w.word);
        assert(!names.has(k));
        names.add(k);
        fields(
          w,
          'totalAttempts correctCount wrongCount consecutiveCorrect consecutiveWrong difficulty reviewInterval reviewCount createdAt updatedAt',
        );
        assert(
          w.totalAttempts === w.correctCount + w.wrongCount &&
            w.consecutiveCorrect <= w.correctCount &&
            w.consecutiveWrong <= w.wrongCount &&
            !(w.consecutiveCorrect && w.consecutiveWrong) &&
            bool(w.isFavorite),
        );
        assert(
          w.reviewCount === Math.max(0, w.totalAttempts - 1) &&
            list(w.recentResults) &&
            w.recentResults.length === Math.min(W.config.window, w.totalAttempts) &&
            w.recentResults.every(bool),
        );
        const tail = w.recentResults,
          streak = w.consecutiveCorrect + w.consecutiveWrong;
        assert(
          tail.filter(Boolean).length <= w.correctCount && tail.filter((x) => !x).length <= w.wrongCount,
        );
        if (w.totalAttempts)
          assert(
            streak > 0 &&
              tail.slice(-streak).every((v) => v === tail.at(-1)) &&
              (streak >= tail.length || tail.at(-streak - 1) !== tail.at(-1)),
          );
        assert(
          list(w.trend) &&
            w.trend.length === Math.min(30, w.totalAttempts) &&
            w.trend.every((x) => num(x, 100)),
        );
        assert(
          w.difficulty === W.calculateDifficulty(w) &&
            w.level === W.getDifficultyLevel(w) &&
            w.isMastered === W.checkMastery(w),
        );
        if (w.totalAttempts) {
          assert(
            w.trend.at(-1) === w.difficulty &&
              w.recentResults.at(-1) === w.consecutiveCorrect > 0 &&
              time(w.lastReviewedAt) &&
              time(w.nextReviewAt) &&
              w.nextReviewAt === W.calculateNextReview(w, w.lastReviewedAt) &&
              w.reviewInterval === w.nextReviewAt - w.lastReviewedAt,
          );
        } else assert(w.nextReviewAt === null && w.lastReviewedAt === null);
        if (w.mistake !== null) {
          record(w.mistake);
          assert(!w.mistake.ok && w.mistake.id === w.id && w.mistake.bookId === b.id && w.wrongCount > 0);
        }
      }
      assert(b.pending.every((x) => ids.has(x)) && new Set(b.pending).size === b.pending.length);
    }
    assert(list(s.history) && s.history.length === Math.min(u.totalAnswers, W.config.historyLimit));
    s.history.forEach(record);
    assert(new Set(s.history.map((r) => r.token)).size === s.history.length);
    function session(g) {
      fields(g, 'n right best xp elapsed score');
      assert(
        id(g.id) &&
          id(g.bookId) &&
          str(g.mode, 10) &&
          Object.hasOwn(W.modes, g.mode) &&
          num(g.limit, 50) &&
          g.limit > 0 &&
          [30, 60, 120].includes(g.seconds) &&
          g.right <= g.n &&
          g.best <= g.right &&
          list(g.mistakes) &&
          (g.ids === null || (list(g.ids) && g.ids.every(id))),
      );
    }
    assert(list(s.sessions) && s.sessions.length <= W.config.sessionLimit);
    for (const g of s.sessions) {
      session(g);
      fields(g, 'ended fresh mastered down');
      assert(g.mistakes.every((w) => id(w.id) && str(w.word, 100) && str(w.meaning)));
    }
    const g = s.session;
    if (g !== null) {
      session(g);
      fields(g, 'combo started unallocated');
      const words = W.book(s).words,
        ids = new Set(words.map((w) => w.id)),
        inBook = (x) => ids.has(x);
      assert(
        g.bookId === s.bookId &&
          g.combo <= g.best &&
          (g.mode === 'timed'
            ? g.deadline === g.started + g.seconds * 1000
            : g.deadline === null && g.n <= g.limit),
      );
      assert(g.ids === null || (g.ids.length && g.ids.every(inBook)));
      assert(g.n <= u.totalAnswers && g.right <= u.totalCorrect && g.n - g.right <= u.totalWrong);
      assert(g.last.length === Math.min(g.n, W.config.exclude) && g.unallocated <= g.elapsed);
      if (g.n) assert(s.history.at(-1)?.sessionId === g.id && s.history.at(-1).bookId === g.bookId);
      assert(
        g.mistakes.every(inBook) &&
          list(g.last) &&
          g.last.length <= 3 &&
          g.last.every(inBook) &&
          list(g.used) &&
          g.used.length === 3 &&
          g.used.every((x) => num(x)) &&
          g.used.reduce((a, b) => a + b, 0) === g.n,
      );
      assert(
        obj(g.retryCounts) &&
          Object.entries(g.retryCounts).every(([k, v]) => inBook(k) && num(v, 2)) &&
          list(g.queue) &&
          g.queue.every((x) => inBook(x.id) && num(x.at, g.n + 5)) &&
          new Set(g.queue.map((x) => x.id)).size === g.queue.length,
      );
      assert(
        obj(g.seen) &&
          Object.entries(g.seen).every(
            ([k, a]) => inBook(k) && num(a.before, 100) && bool(a.fresh) && bool(a.master),
          ),
      );
      const q = g.q,
        w = words.find((x) => x.id === q.id);
      assert(
        w &&
          id(q.token) &&
          ['zh', 'en', 'spell'].includes(q.type) &&
          str(q.prompt) &&
          q.correct === (q.type === 'en' ? w.meaning : w.word) &&
          q.prompt === (q.type === 'en' ? w.word : w.meaning),
      );
      assert(
        list(q.options) &&
          q.options.length <= 4 &&
          new Set(q.options).size === q.options.length &&
          q.options.every(
            (x) => str(x) && words.some((a) => (q.type === 'en' ? a.meaning : a.word) === x),
          ) &&
          list(q.equivalent) &&
          q.equivalent.every((x) => str(x, 100)) &&
          (q.type === 'spell'
            ? q.equivalent.includes(w.word) && !q.options.length
            : q.options.length >= 2 && q.options.includes(q.correct)),
      );
      if (q.type === 'spell') {
        const equivalents = W.question(w, words, 'spell', () => 0).equivalent;
        assert(JSON.stringify(equivalents) === JSON.stringify(q.equivalent));
      }
      assert(!g.ids || g.ids.includes(q.id));
      assert(
        list(q.hints) &&
          q.hints.every((x) => ['first', 'length'].includes(x)) &&
          typeof q.draft === 'string' &&
          q.draft.length <= 100,
      );
      if (q.result !== null) {
        record(q.result);
        assert(
          q.result.id === w.id &&
            q.result.sessionId === g.id &&
            q.result.token === q.token &&
            s.history.at(-1)?.token === q.token &&
            JSON.stringify(q.result) === JSON.stringify(s.history.at(-1)),
        );
      } else assert(!s.history.some((r) => r.token === q.token) && !W.complete(g));
    }
    return s;
  }
  const exportData = (s) => JSON.stringify(s);
  function importData(text) {
    let s;
    try {
      s = JSON.parse(text);
    } catch {
      throw Error('JSON 文件损坏或格式不正确');
    }
    return validate(s);
  }
  function loadData(store) {
    let raw;
    try {
      store = store || window.localStorage;
      raw = store.getItem(key);
      if (raw !== null) return { state: importData(raw) };
      store.setItem(key + '_probe', '1');
      store.removeItem(key + '_probe');
      return { state: initial() };
    } catch (e) {
      return {
        state: initial(),
        raw,
        error:
          (raw != null ? '原存档异常，已保护原文件。' : '本地存储不可用。') +
          '当前为内存模式，离开前请导出备份。' +
          e.message,
      };
    }
  }
  function saveData(state, store) {
    try {
      (store || window.localStorage).setItem(key, exportData(state));
      return '';
    } catch (e) {
      return '保存失败：存储受限或空间不足。新进度仅在内存中，请立即导出 JSON。';
    }
  }
  Object.assign(W, {
    key,
    defaults,
    makeBook,
    initial,
    prune,
    removeWord,
    resetBook,
    validate,
    exportData,
    importData,
    loadData,
    saveData,
  });
})(WQ);
