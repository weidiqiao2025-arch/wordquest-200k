((W) => {
  const modes = {
    smart: '智能练习',
    en: '英译中',
    zh: '中译英',
    spell: '拼写挑战',
    hard: '难词攻克',
    timed: '限时挑战',
    review: '专项复习',
  };
  function shuffle(list, random) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  const senses = (w) =>
    w.meaning
      .split(/[；;，,、/]/)
      .map((x) => x.replace(/[^\p{Script=Han}]/gu, ''))
      .filter(Boolean);
  const overlap = (a, b) => senses(a).some((x) => senses(b).includes(x));
  function generateOptions(w, words, type = 'en', random = Math.random) {
    const chosen = [w];
    for (const other of shuffle([...words], random)) {
      if (
        chosen.every(
          (x) =>
            x.id !== other.id &&
            !overlap(x, other) &&
            W.normalizeWord(x.word) !== W.normalizeWord(other.word),
        )
      )
        chosen.push(other);
      if (chosen.length === 4) break;
    }
    return shuffle(
      chosen.map((x) => (type === 'en' ? x.meaning : x.word)),
      random,
    );
  }
  function question(w, words, mode, random) {
    let type =
      mode === 'zh'
        ? 'zh'
        : mode === 'spell'
          ? 'spell'
          : mode === 'en'
            ? 'en'
            : random() < 0.5
              ? 'en'
              : 'zh';
    const options = type === 'spell' ? [] : generateOptions(w, words, type, random);
    if (options.length < 2) {
      type = 'spell';
      options.length = 0;
    }
    const equivalent =
      type === 'spell'
        ? words.filter((x) => senses(x).sort().join('|') === senses(w).sort().join('|')).map((x) => x.word)
        : [];
    return {
      token: W.uid(),
      id: w.id,
      type,
      options,
      equivalent,
      correct: type === 'en' ? w.meaning : w.word,
      prompt: type === 'en' ? w.word : w.meaning,
      hints: [],
      draft: '',
      result: null,
    };
  }
  function checkAnswer(q, a) {
    return q.type === 'spell'
      ? q.equivalent.some((x) => W.normalizeWord(x) === W.normalizeWord(a))
      : a === q.correct;
  }
  const bonus = { 3: 5, 5: 10, 10: 20, 20: 50 };
  const calculateExperience = (ok, q, level, combo) =>
    ok
      ? (q.hints.length ? 5 : q.type === 'spell' ? 15 : 10) +
        (level === 'tough' ? 5 : 0) +
        (bonus[combo] || 0)
      : 0;
  const candidates = (s, g) => {
    const words = W.book(s).words;
    if (!g.ids) return words;
    const ids = new Set(g.ids);
    return words.filter((w) => ids.has(w.id));
  };
  function begin(
    s,
    mode = 'smart',
    limit = 20,
    seconds = 60,
    ids = null,
    now = Date.now(),
    random = Math.random,
  ) {
    if (s.session) throw Error('请先结束当前练习');
    const b = W.book(s);
    if (mode === 'hard') ids = b.words.filter(W.weak).map((w) => w.id);
    const pool = candidates(s, { ids });
    if (!pool.length) throw Error('目前没有符合条件的单词');
    const eligible = new Set(pool.map((w) => w.id));
    const g = (s.session = {
      id: W.uid(),
      bookId: b.id,
      mode,
      limit,
      seconds,
      ids,
      started: now,
      deadline: mode === 'timed' ? now + seconds * 1000 : null,
      elapsed: 0,
      unallocated: 0,
      n: 0,
      right: 0,
      combo: 0,
      best: 0,
      xp: 0,
      score: 0,
      last: [],
      seen: {},
      used: [0, 0, 0],
      queue: b.pending.filter((id) => eligible.has(id)).map((id) => ({ id, at: 0 })),
      retryCounts: {},
      mistakes: [],
      q: null,
    });
    next(s, now, random);
    return g;
  }
  const expired = (g, now) => g.deadline !== null && now >= g.deadline;
  const complete = (g) => !g.deadline && g.n >= g.limit;
  function next(s, now = Date.now(), random = Math.random) {
    const g = s.session;
    if (!g || expired(g, now) || complete(g) || (g.q && !g.q.result)) return false;
    const w = W.selectNextWord(candidates(s, g), g, random, now);
    if (!w) return false;
    g.q = question(w, W.book(s).words, g.mode, random);
    return true;
  }
  // token 与题内 result 构成一次性闸门。所有统计、奖励在同一同步调用内更新。
  function submit(s, token, answer, now = Date.now(), random = Math.random) {
    const g = s.session,
      q = g?.q;
    if (!q || q.token !== token || q.result || expired(g, now) || complete(g)) return null;
    if (answer !== null && q.type !== 'spell' && !q.options.includes(answer)) throw Error('选项不在本题中');
    if (answer !== null && (!answer.trim() || answer.length > 300)) throw Error('请输入有效答案');
    const b = W.book(s),
      w = b.words.find((x) => x.id === q.id),
      ok = answer !== null && checkAnswer(q, answer);
    const before = w.difficulty,
      beforeLevel = w.level;
    g.used[W.group(w)]++;
    g.seen[w.id] ??= { before, master: w.isMastered, fresh: !w.totalAttempts };
    g.last = [...g.last, w.id].slice(-W.config.exclude);
    g.n++;
    g.right += +ok;
    g.combo = ok ? g.combo + 1 : 0;
    g.best = Math.max(g.best, g.combo);
    const xp = calculateExperience(ok, q, beforeLevel, g.combo);
    g.xp += xp;
    if (ok) g.score += 100 + Math.min(10, g.combo - 1) * 10;
    W.updateWordRecord(w, ok, now);
    b.pending = b.pending.filter((id) => id !== w.id);
    let retry = '';
    if (!ok) {
      if (!g.mistakes.includes(w.id)) g.mistakes.push(w.id);
      const queued = W.queueWrong(g, w.id, candidates(s, g).length, random);
      retry = !queued
        ? '本轮重练额度已用完，已安排间隔复习'
        : g.deadline || g.queue.find((x) => x.id === w.id).at < g.limit
          ? '已加入重练队列，未完成将顺延'
          : '本轮题数不足，顺延到下一轮';
    }
    const r = (q.result = {
      token,
      sessionId: g.id,
      bookId: b.id,
      id: w.id,
      word: w.word,
      meaning: w.meaning,
      answer: answer ?? '我不知道',
      correct: q.correct,
      type: q.type,
      ok,
      time: now,
      before,
      beforeLevel,
      after: w.difficulty,
      wrongCount: w.wrongCount,
      xp,
      retry,
    });
    if (!ok) w.mistake = { ...r };
    W.updateStatistics(s, r);
    return { r, awards: W.checkAchievements(s, now) };
  }
  function carry(s) {
    const g = s.session,
      b = W.book(s);
    const ids = new Set([...b.pending, ...g.queue.map((x) => x.id)]);
    if (!g.q.result && g.retryCounts[g.q.id]) ids.add(g.q.id);
    b.pending = [...ids];
  }
  function abandon(s) {
    if (s.session) {
      carry(s);
      s.session = null;
    }
  }
  function finish(s, now = Date.now()) {
    const g = s.session;
    if (!g || (!expired(g, now) && !complete(g))) return null;
    carry(s);
    let fresh = 0,
      mastered = 0,
      down = 0;
    const mistakes = [];
    for (const w of W.book(s).words) {
      const a = g.seen[w.id];
      if (!a) continue;
      fresh += +a.fresh;
      mastered += +(w.isMastered && !a.master);
      down += +(a.before > w.difficulty);
      if (g.mistakes.includes(w.id)) mistakes.push({ id: w.id, word: w.word, meaning: w.meaning });
    }
    const extra = g.n ? 20 : 0;
    s.user.experience += extra;
    if (g.n >= 10 && g.right === g.n) s.user.perfect++;
    if (g.deadline) s.scores[g.seconds] = Math.max(s.scores[g.seconds], g.score);
    const result = {
      id: g.id,
      bookId: g.bookId,
      mode: g.mode,
      limit: g.limit,
      seconds: g.seconds,
      n: g.n,
      right: g.right,
      best: g.best,
      xp: g.xp + extra,
      elapsed: g.deadline ? g.seconds * 1000 : g.elapsed,
      score: g.score,
      ended: now,
      mastered,
      fresh,
      down,
      mistakes,
      ids: g.mode === 'review' ? g.ids : null,
    };
    s.sessions.unshift(result);
    s.sessions.length = Math.min(s.sessions.length, W.config.sessionLimit);
    s.session = null;
    return { result, awards: W.checkAchievements(s, now) };
  }
  Object.assign(W, {
    modes,
    senses,
    generateOptions,
    question,
    checkAnswer,
    calculateExperience,
    candidates,
    begin,
    next,
    submit,
    expired,
    complete,
    finish,
    abandon,
  });
})(WQ);
