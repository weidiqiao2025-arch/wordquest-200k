((W) => {
  const book = (s) => s.books.find((b) => b.id === s.bookId);
  const all = (s) => s.books.flatMap((b) => b.words);
  const day = (now = Date.now(), offset = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
  };
  const rate = (a, b) => (b ? Math.round((a * 100) / b) + '%' : '—');
  function summary(words, now = Date.now()) {
    const learned = words.filter((w) => w.totalAttempts),
      mastered = learned.filter((w) => w.isMastered);
    return {
      total: words.length,
      learned: learned.length,
      mastered: mastered.length,
      hard: learned.filter((w) => W.group(w) === 0).length,
      due: learned.filter((w) => W.due(w, now)).length,
      avg: learned.length
        ? (learned.reduce((a, w) => a + w.difficulty, 0) / learned.length).toFixed(1)
        : '—',
    };
  }
  const uniqueMastered = (s) =>
    new Set(
      all(s)
        .filter((w) => w.isMastered)
        .map((w) => W.normalizeWord(w.word)),
    ).size;
  function streak(s, now = Date.now()) {
    let i = s.days[day(now)] ? 0 : 1,
      start = i;
    while (s.days[day(now, -i)]) i++;
    return i - start;
  }
  function updateStatistics(s, r) {
    const u = s.user,
      date = day(r.time);
    const d = (s.days[date] ??= { n: 0, right: 0, ms: 0, mastered: 0 });
    d.n++;
    d.right += +r.ok;
    d.mastered = summary(all(s)).mastered;
    u.totalAnswers++;
    u[r.ok ? 'totalCorrect' : 'totalWrong']++;
    u.experience += r.xp;
    if (r.ok && r.type === 'spell') u.spelling++;
    if (r.ok && r.beforeLevel === 'tough') u.tough++;
    u.bestCombo = Math.max(u.bestCombo, s.session.combo);
    u.longestStreak = Math.max(u.longestStreak, streak(s, r.time));
    s.history.push(r);
    if (s.history.length > W.config.historyLimit) s.history.shift();
  }
  function recentDays(s, n = 7, now = Date.now()) {
    let mastered = 0;
    const keys = Object.keys(s.days).sort();
    let j = 0;
    return Array.from({ length: n }, (_, i) => {
      const date = day(now, i + 1 - n);
      while (j < keys.length && keys[j] <= date) mastered = s.days[keys[j++]].mastered;
      return { date, n: 0, right: 0, ...s.days[date], mastered };
    });
  }
  function advice(s, now = Date.now()) {
    const words = all(s),
      a = summary(words, now),
      out = [],
      spell = s.history.filter((r) => r.type === 'spell').slice(-30);
    if (a.due) out.push(`全部词库共有 ${a.due} 个到期词，建议切到相应词库先复习。`);
    if (spell.length >= 5 && spell.filter((x) => x.ok).length / spell.length < 0.6)
      out.push(
        `最近 ${spell.length} 道拼写题正确率为 ${rate(spell.filter((x) => x.ok).length, spell.length)}，可多练拼写。`,
      );
    if (a.learned >= 5 && words.filter((w) => w.level === 'tough').length / a.learned > 0.3)
      out.push('困难词超过已学词的 30%，试试难词攻克。');
    const days = recentDays(s, 14, now),
      ratio = (rows) => {
        const n = rows.reduce((v, d) => v + d.n, 0);
        return n >= 10 ? rows.reduce((v, d) => v + d.right, 0) / n : null;
      };
    const prev = ratio(days.slice(0, 7)),
      curr = ratio(days.slice(7));
    if (prev !== null && curr !== null) {
      const delta = (curr - prev) * 100;
      out.push(
        `最近 7 天正确率与此前 7 天相比，变化 ${delta > 0 ? '+' : ''}${delta.toFixed(1)} 个百分点。`,
      );
    } else out.push('两周样本不足：每个 7 天区间至少需要 10 道题才能比较趋势。');
    if (a.total && a.learned / a.total > 0.9) out.push('未学词不足一成，可以导入新词表。');
    return out;
  }
  const reason = (w) =>
    W.due(w)
      ? '已到建议复习时间'
      : w.consecutiveWrong
        ? `近期连续答错 ${w.consecutiveWrong} 次`
        : W.group(w) === 0
          ? '历史和近期错误率偏高'
          : W.weak(w)
            ? '再答对几次，巩固错词'
            : !w.totalAttempts
              ? '还没有作答记录'
              : w.isMastered
                ? '长期复习，保持记忆'
                : '继续巩固，积累连续正确次数';
  Object.assign(W, {
    book,
    all,
    day,
    rate,
    summary,
    uniqueMastered,
    streak,
    updateStatistics,
    recentDays,
    advice,
    reason,
  });
})(WQ);
