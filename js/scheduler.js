((W) => {
  const c = W.config,
    due = (w, now = Date.now()) => w.nextReviewAt !== null && w.nextReviewAt <= now;
  const group = (w) => (!w.totalAttempts ? 1 : w.difficulty >= c.thresholds[1] ? 0 : 2);
  const weak = (w) => group(w) === 0 || (!!w.mistake && w.consecutiveCorrect < 3);
  const calculateWeight = (w, now = Date.now()) =>
    (1 + w.difficulty / c.divisor) * (due(w, now) ? c.dueFactor : 1);
  // 轮盘赌：每个候选词占据一段与权重成比例的区间。
  function weightedRandomSelect(words, random = Math.random, now = Date.now()) {
    if (!words.length) return null;
    const weights = words.map((w) => calculateWeight(w, now));
    let point = random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < words.length; i++) if ((point -= weights[i]) < 0) return words[i];
    return words[words.length - 1];
  }
  function quotas(n) {
    const a = Math.round(n * c.shares[0]),
      b = Math.round(n * c.shares[1]);
    return [a, b, n - a - b];
  }
  function queueWrong(s, id, size, random = Math.random) {
    if ((s.retryCounts[id] || 0) >= c.retries) return false;
    // 多个错词不要占用同一题位；在允许窗口内选择空位。
    const ceiling = Math.min(size - 1, c.gap + c.jitter - 1),
      first = Math.min(c.gap, ceiling);
    const gaps = Array.from({ length: ceiling - first + 1 }, (_, i) => first + i).filter(
      (k) => !s.queue.some((x) => x.at === s.n + k),
    );
    const gap = gaps.length ? gaps[Math.floor(random() * gaps.length)] : ceiling;
    s.queue = s.queue.filter((x) => x.id !== id);
    s.queue.push({ id, at: s.n + gap });
    return true;
  }
  // n 为已经结算的题数；冷却队列的词不能被普通随机抽取提前选中。
  function selectNextWord(words, s, random = Math.random, now = Date.now()) {
    if (!words.length) return null;
    const map = new Map(words.map((w) => [w.id, w]));
    const ready = s.queue.filter((x) => x.at <= s.n && map.has(x.id)).sort((a, b) => a.at - b.at);
    if (ready.length) {
      const x = ready[0];
      s.queue.splice(s.queue.indexOf(x), 1);
      s.retryCounts[x.id] = (s.retryCounts[x.id] || 0) + 1;
      return map.get(x.id);
    }
    const blocked = new Set(s.queue.map((x) => x.id));
    let pool = words.filter((w) => !blocked.has(w.id));
    if (!pool.length) {
      pool = words.slice();
    }
    // 逐个放开最早出现的词；最坏只循环 3 次。
    for (let k = c.exclude; k > 0; k--) {
      const filtered = pool.filter((w) => !s.last.slice(-k).includes(w.id));
      if (filtered.length) {
        pool = filtered;
        break;
      }
    }
    const fresh = pool.filter((w) => !s.seen[w.id]);
    if (fresh.length) pool = fresh;
    if (s.mode === 'smart') {
      const buckets = [[], [], []];
      pool.forEach((w) => buckets[group(w)].push(w));
      const target = quotas(s.limit),
        left = target.map((n, i) => Math.max(0, n - s.used[i]));
      let ids = [0, 1, 2].filter((i) => buckets[i].length && left[i]);
      if (!ids.length) ids = [0, 1, 2].filter((i) => buckets[i].length);
      // 到期组优先，但不侵占其他组剩余配额；组内到期词另乘 1.5。
      const urgent = ids.filter((i) => buckets[i].some((w) => due(w, now)));
      if (urgent.length) ids = urgent;
      const score = (i) => left[i] || c.shares[i];
      let p = random() * ids.reduce((a, i) => a + score(i), 0);
      pool = buckets[ids.find((i) => (p -= score(i)) < 0) ?? ids[0]];
    }
    const chosen = weightedRandomSelect(pool, random, now);
    s.queue = s.queue.filter((x) => x.id !== chosen.id);
    return chosen;
  }
  function experiment(n, random = Math.random) {
    const data = ['apple', 'banana', 'computer', 'subtle', 'abandon'].map((word, i) => ({
      word,
      difficulty: [10, 25, 45, 70, 95][i],
      nextReviewAt: null,
      plain: 0,
      weighted: 0,
    }));
    const total = data.reduce((a, w) => a + calculateWeight(w), 0);
    data.forEach((w) => (w.p = calculateWeight(w) / total));
    for (let i = 0; i < n; i++) {
      data[Math.floor(random() * data.length)].plain++;
      weightedRandomSelect(data, random).weighted++;
    }
    return data;
  }
  Object.assign(W, {
    due,
    group,
    weak,
    calculateWeight,
    weightedRandomSelect,
    quotas,
    queueWrong,
    selectNextWord,
    experiment,
  });
})(WQ);
