((W) => {
  const medals = [
    ['初次启程', '完成第一次答题', 1, 'totalAnswers', 'flag'],
    ['小试牛刀', '累计答对 10 题', 10, 'totalCorrect', 'leaf'],
    ['百词挑战', '累计答对 100 题', 100, 'totalCorrect', 'book'],
    ['势不可挡', '达成 10 连击', 10, 'bestCombo', 'bolt'],
    ['完美表现', '完成一轮至少 10 题且全对', 1, 'perfect', 'star'],
    ['难词克星', '答对 20 道困难题', 20, 'tough', 'mountain'],
    ['记忆达人', '同时掌握 50 个不同词', 50, 'master', 'gem'],
    ['坚持不懈', '连续学习 7 天', 7, 'longestStreak', 'fire'],
    ['拼写高手', '答对 30 道拼写题', 30, 'spelling', 'pen'],
    ['千题挑战', '累计答题 1000 次', 1000, 'totalAnswers', 'cup'],
  ];
  const progress = (s, i) => (medals[i][3] === 'master' ? W.uniqueMastered(s) : s.user[medals[i][3]]);
  function checkAchievements(s, now = Date.now()) {
    const unlocked = [];
    medals.forEach((m, i) => {
      if (!Object.hasOwn(s.awards, i) && progress(s, i) >= m[2]) {
        s.awards[i] = now;
        unlocked.push(i);
      }
    });
    return unlocked;
  }
  function rank(x) {
    const level = Math.floor(x / 200) + 1;
    return {
      level,
      xp: x % 200,
      title:
        level < 5
          ? '单词新手'
          : level < 10
            ? '勤奋学徒'
            : level < 20
              ? '词汇达人'
              : level < 30
                ? '记忆高手'
                : '单词大师',
    };
  }
  Object.assign(W, { medals, progress, checkAchievements, rank });
})(WQ);
