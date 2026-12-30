'use strict';
// 一个公共命名空间，普通脚本可从 file:// 按顺序加载。
const WQ = (() => {
  const config = {
    cold: 50,
    history: 0.6,
    recent: 0.4,
    window: 5,
    priorWrong: 1,
    priorCount: 2,
    penalty: 5,
    wrongCap: 3,
    discount: 3,
    rightCap: 5,
    thresholds: [25, 50, 75],
    masterAttempts: 5,
    masterStreak: 3,
    intervals: [600000, 86400000, 259200000, 604800000, 1209600000, 2592000000],
    divisor: 20,
    dueFactor: 1.5,
    exclude: 3,
    retries: 2,
    gap: 3,
    jitter: 3,
    shares: [0.5, 0.25, 0.25],
    historyLimit: 2000,
    sessionLimit: 80,
  };
  const levels = { new: '未学习', easy: '熟练', normal: '一般', hard: '较难', tough: '困难' };
  const uid = () => 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
  function createWord(word, meaning, bookId = 'demo', now = Date.now()) {
    return {
      id: uid(),
      bookId,
      word,
      meaning,
      totalAttempts: 0,
      correctCount: 0,
      wrongCount: 0,
      consecutiveCorrect: 0,
      consecutiveWrong: 0,
      recentResults: [],
      difficulty: config.cold,
      level: 'new',
      lastReviewedAt: null,
      nextReviewAt: null,
      reviewInterval: 0,
      reviewCount: 0,
      isMastered: false,
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
      mistake: null,
      trend: [],
    };
  }
  // 统一计算与解释，避免展示的算式和实际计算不一致。
  function explain(w) {
    const c = config,
      H = (w.wrongCount + c.priorWrong) / (w.totalAttempts + c.priorCount),
      recent = w.recentResults.slice(-c.window),
      R = recent.length ? recent.filter((x) => !x).length / recent.length : H;
    const plus = c.penalty * Math.min(c.wrongCap, w.consecutiveWrong),
      minus = c.discount * Math.min(c.rightCap, w.consecutiveCorrect);
    const raw = 100 * (c.history * H + c.recent * R) + plus - minus;
    return {
      H,
      R,
      plus,
      minus,
      raw,
      D: w.totalAttempts ? Math.round(Math.min(100, Math.max(0, raw))) : c.cold,
    };
  }
  const calculateDifficulty = (w) => explain(w).D;
  const getDifficultyLevel = (w) =>
    !w.totalAttempts
      ? 'new'
      : ['easy', 'normal', 'hard', 'tough'][config.thresholds.filter((x) => w.difficulty >= x).length];
  const checkMastery = (w) =>
    w.totalAttempts >= config.masterAttempts &&
    w.consecutiveCorrect >= config.masterStreak &&
    w.difficulty < config.thresholds[0];
  const calculateNextReview = (w, now = Date.now()) =>
    now + config.intervals[Math.min(w.consecutiveCorrect, config.intervals.length - 1)];
  function updateWordRecord(w, ok, now = Date.now()) {
    if (typeof ok !== 'boolean') throw Error('结果必须为布尔值');
    w.totalAttempts++;
    w[ok ? 'correctCount' : 'wrongCount']++;
    w.consecutiveCorrect = ok ? w.consecutiveCorrect + 1 : 0;
    w.consecutiveWrong = ok ? 0 : w.consecutiveWrong + 1;
    w.recentResults = [...w.recentResults, ok].slice(-config.window);
    w.difficulty = calculateDifficulty(w);
    w.level = getDifficultyLevel(w);
    w.isMastered = checkMastery(w);
    w.trend = [...w.trend, w.difficulty].slice(-30);
    w.reviewCount = w.totalAttempts - 1;
    w.lastReviewedAt = w.updatedAt = now;
    w.nextReviewAt = calculateNextReview(w, now);
    w.reviewInterval = w.nextReviewAt - now;
    return w;
  }
  return {
    config,
    levels,
    uid,
    createWord,
    explain,
    calculateDifficulty,
    getDifficultyLevel,
    checkMastery,
    calculateNextReview,
    updateWordRecord,
  };
})();
