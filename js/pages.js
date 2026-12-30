((W) => {
  const { esc: e, btn, ib, head, icon, select, numbers, bar, tag, title, empty } = W;
  const modes = {
    smart: ['smart', '按掌握程度智能选词', 'green'],
    en: ['en', '看单词，选中文释义', 'blue'],
    zh: ['zh', '看释义，选英文单词', 'purple'],
    hard: ['mountain', '集中复习薄弱词', 'orange'],
    spell: ['pen', '看释义，写出单词', 'blue'],
    timed: ['timer', '争分夺秒刷新纪录', 'purple'],
  };
  const modeButtons = (keys, full = false) =>
    `<div class="modes ${full ? 'full' : ''}">${keys
      .map((k) => {
        const [ic, desc, color] = modes[k];
        return btn(
          full ? 'start' : 'quick',
          `<span class="tile ${color}">${icon(ic, 25)}</span><span><strong>${W.modes[k]}</strong><small>${desc}</small></span>${icon('arrow', 17)}`,
          'mode',
          k,
        );
      })
      .join('')}</div>`;
  const importBtn = () => btn('import', '导入 TXT', '', '', 'up');
  const startBtn = () => btn('quick', '智能练习', 'primary', 'smart', 'play');
  function focus(s) {
    return W.book(s)
      .words.filter((w) => w.totalAttempts && (W.due(w) || W.weak(w) || !w.isMastered))
      .sort(
        (a, b) =>
          Number(W.due(b)) - Number(W.due(a)) || b.difficulty - a.difficulty || b.wrongCount - a.wrongCount,
      )
      .slice(0, 5);
  }
  function home(s) {
    const b = W.book(s),
      a = W.summary(b.words),
      d = s.days[W.day()] || { n: 0, right: 0 },
      goal = s.settings.goal,
      pct = Math.min(100, Math.floor((d.n * 100) / goal)),
      date = new Date(),
      h = date.getHours(),
      r = W.rank(s.user.experience),
      words = focus(s);
    const info = [
      ['词库总量', a.total, 'stack', 'blue'],
      ['已学习', a.learned, 'book', 'purple'],
      ['已掌握', a.mastered, 'check', 'green'],
      ['待攻克难词', a.hard, 'mountain', 'orange'],
    ];
    return (
      head(
        `${h < 6 ? '夜深了' : h < 12 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好'}，${e(s.settings.name)}！`,
        '把时间留给真正需要复习的单词。',
        `<span class="date">${icon('calendar', 17)}${date.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}</span>${btn('go', icon('fire', 19) + `连续 ${W.streak(s)} 天`, 'streak', 'cup')}${ib('theme', 'moon', '切换明暗主题')}`,
      ) +
      `<section class="hero"><div class="heroText"><div class="row"><b>${icon('target')} 今日目标</b><small>Lv.${r.level} · ${s.user.experience} XP</small></div><div class="goal">${d.n} <span>/ ${goal} 题</span><em>${pct}%</em></div>${bar(pct)}<div class="spread metrics"><span>待复习 <b>${a.due}</b> 个</span><span>今日正确率 <b>${W.rate(d.right, d.n)}</b></span></div>${btn('main', (s.session ? '继续本轮' : d.n ? '继续学习' : '开始学习') + icon('arrow'), 'primary big')}</div><img alt="背着书包的狐狸探险家站在山顶" src="assets/quest.svg"></section>` +
      `<div class="overview">${info.map(([label, v, k, c], i) => btn('overview', `<span class="tile ${c}">${icon(k, 23)}</span><span><small>${label}</small><strong>${v}</strong></span>`, 'metric', i)).join('')}</div>` +
      title('选择练习模式', btn('go', '全部模式 ' + icon('arrow', 16), 'ghost accent', 'play')) +
      modeButtons(['smart', 'hard', 'spell', 'timed']) +
      `<section class="focus">${title('今日重点单词', words.length ? btn('focus', '一键复习', 'soft', '', 'play') : importBtn())}<p>${icon('book', 16)} ${e(b.name)} · ${a.total} 词</p>${words.length ? words.map((w) => btn('detail', `<b>${e(w.word)}</b><span>${e(w.meaning)}</span>${tag(w)}<small>错 ${w.wrongCount} 次 · ${W.reason(w)}</small>`, 'item ghost', w.id)).join('') : `<p>${!a.learned ? '答题后，系统会根据历史和最近 5 次表现调整难度，优先推荐常错的单词。' : '目前没有需重点复习的词。'}</p>`}</section>`
    );
  }
  const sizes = { 10: '10 题', 20: '20 题', 30: '30 题', 50: '50 题' },
    durations = { 30: '30 秒', 60: '60 秒', 120: '120 秒' };
  function play(s, count, seconds) {
    const b = W.book(s);
    return (
      head(
        '开始学习',
        `当前词库：${e(b.name)} · ${b.words.length} 个词`,
        btn('go', '切换词库', '', 'book', 'book'),
      ) +
      (s.session
        ? `<section class="spread"><b>${W.modes[s.session.mode]} · 已答 ${s.session.n} 题</b>${btn('resume', '继续本轮', 'primary')}</section>`
        : '') +
      (!b.words.length
        ? empty('词库为空，先导入一份词表。', importBtn())
        : `<section class="row"><label>普通练习 ${select('count', sizes, count)}</label><label>限时挑战 ${select('seconds', durations, seconds)}</label><small id="record">该时长最高分 ${s.scores[seconds]}</small></section>${modeButtons(Object.keys(modes), true)}<section><h3>本轮规则</h3><p>智能练习按 50% 薄弱词、25% 新词、25% 巩固词安排，缺额自动调剂。错词会优先回到队列。限时挑战不可暂停，未提交不扣分。</p><p>已到期 ${W.summary(b.words).due} 个 · 待重练 ${b.pending.length} 个</p>${btn('due', '练习到期词', 'soft', '', 'timer', !b.words.some((w) => W.due(w)))}</section>`)
    );
  }
  function diff(q) {
    const r = q.result;
    if (r.answer === '我不知道') return '';
    const a = W.normalizeWord(r.answer),
      b = W.normalizeWord(r.correct);
    return `<p>按位置对照：${Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] === b[i] ? e(a[i]) : `<mark>${e(a[i] || '＿')}</mark>`)).join('')}</p>`;
  }
  function quiz(s) {
    const g = s.session,
      q = g.q,
      w = W.book(s).words.find((x) => x.id === q.id),
      r = q.result,
      spell = q.type === 'spell';
    return (
      `<div class="quiz"><div class="spread">${ib('exit', 'x', '退出练习')}<b>${W.modes[g.mode]}</b>${g.deadline ? `<b id="clock"></b>` : `<b>${Math.min(g.limit, g.n + !r)} / ${g.limit}</b>${ib('pause', 'pause', '暂停')}`}</div>${bar(g.deadline ? Math.max(0, (g.deadline - Date.now()) / (g.seconds * 10)) : (g.n * 100) / g.limit)}<div class="spread"><small>正确率 ${W.rate(g.right, g.n)} · ${g.n} 题</small><strong class="combo">${icon('fire', 18)} ${g.combo} 连击</strong><small>${g.deadline ? g.score + ' 分' : g.xp + ' XP'}</small></div><section class="question ${r ? (r.ok ? 'good' : 'bad') : ''}"><div class="prompt"><small>${q.type === 'en' ? '请选择正确的中文释义' : spell ? '请输入对应的英文拼写' : '请选择正确的英文单词'}</small><h1>${e(q.prompt)}</h1>${tag(w)}</div>` +
      (spell
        ? `<input id="spelling" maxlength="100" placeholder="在这里输入英文…" autocomplete="off" spellcheck="false" autocapitalize="off" value="${e(q.draft)}" ${r ? 'disabled' : ''}><div class="row center">${['first', 'length'].map((k, i) => btn('hint', q.hints.includes(k) ? (i ? `长度 ${w.word.length}（含空格）` : `首字母 ${e(w.word[0])}`) : i ? '长度提示' : '首字母提示', 'ghost', k, '', !!r || q.hints.includes(k))).join('')}</div>${g.mode !== 'spell' ? '<p>可区分的选项不足，已改用拼写。可导入更多单词。</p>' : ''}${q.equivalent.length > 1 ? '<p>词库中有多个相同释义，接受释义集合一致的拼写。</p>' : ''}${!r ? btn('submit', '提交答案', 'primary wide', q.token) : ''}`
        : `<div class="answers">${q.options.map((opt, i) => btn('answer', `<kbd>${'ABCD'[i]}</kbd><span>${e(opt)}</span>`, `answer ${r ? (opt === r.correct ? 'right' : opt === r.answer ? 'wrong' : '') : ''}`, i, '', !!r)).join('')}</div>`) +
      (!r
        ? btn('unknown', '我不知道', 'ghost unknown', q.token)
        : `<div class="feedback ${r.ok ? 'yes' : 'no'}"><div class="spread"><b>${r.ok ? '回答正确！' : '再记一次吧！'}</b><strong class="xp">+${r.xp} XP</strong></div>${!r.ok ? `<p>你的答案：${e(r.answer)}</p>${spell ? diff(q) : ''}` : ''}<p><b>${e(w.word)}　${e(w.meaning)}</b></p><p>难度 ${r.before} → ${r.after}　${r.ok ? g.combo + ' 连击' : '历史答错 ' + w.wrongCount + ' 次'}</p>${r.retry ? `<p>${e(r.retry)}</p>` : ''}${btn('next', W.complete(g) ? '查看结算' : '下一题', 'primary wide', q.token)}</div>`) +
      `</section></div>`
    );
  }
  function result(s, i) {
    const g = s.sessions[i];
    if (!g) return empty('暂无结算记录');
    const perfect = g.n && g.right === g.n;
    return `<section class="result"><div class="confetti">${Array.from({ length: perfect ? 24 : 10 }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${(i * 23) % 54}%;background:hsl(${i * 59} 70% 60%);transform:rotate(${i * 41}deg)"></i>`).join('')}</div>${icon('cup', 60)}<h1>${perfect ? '全部答对，完美通关！' : g.right < 0.6 * g.n ? '每一次纠错，都会让下一次更容易。' : '恭喜完成本轮学习！'}</h1><p>${W.modes[g.mode]} · ${W.time(g.ended)}</p><strong>${W.rate(g.right, g.n)}</strong><p>答对 ${g.right} 题 / 共 ${g.n} 题 · 错 ${g.n - g.right} 题</p>${g.mode === 'timed' ? `<h2>${g.score} 分 · ${g.seconds} 秒纪录 ${s.scores[g.seconds]} 分</h2>` : ''}${numbers(
      [
        ['获得经验', '+' + g.xp + ' XP'],
        ['最高连击', g.best],
        ['学习用时', W.duration(g.elapsed)],
        ['新掌握', g.mastered],
        ['首次学习', g.fresh],
        ['难度下降', g.down],
      ],
    )}<div class="row center">${btn('again', '再来一轮', 'primary')}${btn('retry', '复习错题', '', '', 'mistakes', !g.mistakes.length)}${btn('go', '查看学习统计', '', 'stats')}${btn('go', '返回首页', '', 'home')}</div></section><section><h2>本轮错词 · ${g.mistakes.length}</h2>${g.mistakes.map((w) => `<p><b>${e(w.word)}</b>　${e(w.meaning)}</p>`).join('') || empty(g.n ? '本轮没有错词' : '还没有提交答案')}</section>`;
  }
  function awards(s) {
    const r = W.rank(s.user.experience);
    return (
      head('成就中心', `已解锁 ${Object.keys(s.awards).length} / 10 枚徽章`) +
      `<section>${title(`Lv.${r.level}　${r.title}`, `累计 ${s.user.experience} XP`)}${bar(r.xp / 2)}<small>距离下一级还差 ${200 - r.xp} XP</small></section><div class="badges">${W.medals
        .map(([name, desc, max], i) => {
          const done = Object.hasOwn(s.awards, i),
            v = done ? max : Math.min(max, W.progress(s, i));
          return `<section class="${done ? '' : 'locked'}">${W.medal(i)}<h2>${name}</h2><p>${desc}</p>${bar((v * 100) / max)}<small>${done ? '已解锁 · ' + W.day(s.awards[i]) : `未解锁 · ${v} / ${max}`}</small></section>`;
        })
        .join('')}</div>`
    );
  }
  function settings(s) {
    const t = s.settings,
      check = (k, l) => `<label>${l}<input type="checkbox" id="${k}" ${t[k] ? 'checked' : ''}></label>`;
    return (
      head('设置', '偏好变更后自动保存。', btn('go', '算法实验室', 'soft', 'lab', 'lab')) +
      `<div id="prefs" class="two"><section><h2>学习设置</h2><label>昵称<input id="name" maxlength="24" value="${e(t.name)}"></label><label>每日目标<input type="number" min="1" max="9999" id="goal" value="${t.goal}"></label><label>每轮题数${select('count', sizes, t.count)}</label><label>默认模式${select('mode', Object.fromEntries(Object.keys(modes).map((k) => [k, W.modes[k]])), t.mode)}</label>${check('auto', '答对后自动下一题')}${check('keys', '键盘快捷键')}</section><section><h2>外观与声音</h2><label>主题${select('theme', { light: '浅色', dark: '深色', system: '跟随系统' }, t.theme)}</label>${check('motion', '界面动画')}${check('sound', '答题音效')}<p>关闭动画不会改变倒计时。音效通过浏览器本地合成。</p>${btn('defaults', '恢复默认设置')}</section></div><section><h2>数据管理</h2><p>数据保存在此浏览器，隐私窗口、清理缓存或移动本地文件可能导致存档不可见。请定期备份。</p><div class="row">${btn('backup', '导出 JSON', '', '', 'down')}${btn('restore', '恢复 JSON', '', '', 'up')}<input hidden id="jsonFile" type="file" accept=".json">${btn('export', '导出当前 TXT')}${btn('reset', '重置当前词库记录', 'danger')}${btn('clear', '清除全部数据', 'danger')}</div></section><section><h2>关于 WordQuest · 单词探险家 v1.0</h2><b>Learn Smarter, Remember Longer</b><p>针对重复刷熟词、错词易遗漏的问题，结合 TXT 自主词库、动态分级、间隔复习与游戏奖励，把练习时间留给薄弱词。</p><p>难度 = 100 ×（60% 平滑历史错误率 + 40% 近期错误率）+ 连错加分 − 连对减分。新词从 50 开始。参数是启发式设定，尚未验证长期记忆效果。</p><p>仅使用本地存储，无云同步。详细答题保留最近 ${W.config.historyLimit} 条，会话保留 ${W.config.sessionLimit} 轮，长期汇总独立保留。请选择一个标签页学习。</p></section>`
    );
  }
  Object.assign(W, { home, play, quiz, result, settings, awards, focus, importBtn, startBtn });
})(WQ);
