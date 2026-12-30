((W) => {
  const { esc: e, btn, icon, head, title, empty, numbers, tag, select, formula } = W;
  const tip = (t) =>
    `data-act="tip" data-v="${e(t)}" tabindex="0" role="button" aria-label="${e(t)}"><title>${e(t)}</title>`;
  const chart = (content) => `<svg class="chart" viewBox="0 0 360 175" role="group">${content}</svg>`;
  function plot(values, labels, style = 'line', ceiling = 0, suffix = '') {
    const n = values.length,
      max = ceiling || Math.max(1, ...values),
      step = 320 / n,
      X = (i) => 30 + step * (i + 0.5),
      Y = (v) => 140 - (v / max) * 120;
    let html = [0, 0.5, 1]
      .map(
        (v) =>
          `<path class="axis" d="M29 ${Y(v * max)}H352"/><text x="24" y="${Y(v * max) + 4}" text-anchor="end">${+(v * max).toFixed(1)}</text>`,
      )
      .join('');
    if (style === 'line')
      html += `<path stroke="var(--blue)" stroke-width="2.6" fill="none" d="${values.map((v, i) => (v === null ? '' : `${i && values[i - 1] !== null ? 'L' : 'M'}${X(i)} ${Y(v)}`)).join(' ')}"/>`;
    values.forEach((v, i) => {
      const x = X(i),
        y = Y(v),
        label = `${labels[i]} · ${v === null ? '无答题' : v + suffix}`;
      html += `<g ${tip(label)}<rect x="${x - step / 2}" y="5" width="${step}" height="140" fill="transparent"/>`;
      if (v !== null)
        html +=
          style === 'line'
            ? `<circle cx="${x}" cy="${y}" r="${n > 15 ? 2.8 : 4.5}" fill="var(--blue)"/>`
            : `<rect x="${x - 11}" y="${y}" width="22" height="${140 - y}" rx="4" fill="var(--green)"/>`;
      if (n <= 8 || i % Math.ceil(n / 6) === 0)
        html += `<text x="${x}" y="162" text-anchor="middle">${e(labels[i].slice(-5))}</text>`;
      html += '</g>';
    });
    return chart(html);
  }
  const trend = (w) =>
    plot(
      [...(w.totalAttempts === w.trend.length ? [50] : []), ...w.trend],
      Array.from({ length: w.trend.length + (w.totalAttempts === w.trend.length ? 1 : 0) }, (_, i) => {
        const step = w.totalAttempts === w.trend.length ? i : w.totalAttempts - w.trend.length + 1 + i;
        return step === 0 ? '初始' : `第${step}次`;
      }),
      'line',
      100,
    );
  function donut(words) {
    let offset = 0,
      legend = '',
      svg = '';
    for (const [k, v] of Object.entries(W.levels)) {
      const n = words.filter((w) => w.level === k).length,
        p = (n * 100) / (words.length || 1),
        label = v + ' · ' + n + ' 个';
      if (n)
        svg += `<circle cx="80" cy="80" r="61" fill="none" stroke="var(--${k})" stroke-width="18" pathLength="100" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${-offset}" transform="rotate(-90 80 80)" ${tip(label)}</circle>`;
      legend += btn('tip', `<i style="background:var(--${k})"></i>${v}　${n}`, 'ghost', label);
      offset += p;
    }
    return `<div class="row donut"><svg viewBox="0 0 160 160" width="164"><text x="80" y="87" text-anchor="middle" font-size="22" fill="currentColor">${words.length}</text>${svg}</svg><div>${legend}</div></div>`;
  }
  const panel = (t, c) => `<section><h3>${t}</h3>${c}</section>`;
  function stats(s) {
    const words = W.all(s),
      a = W.summary(words),
      u = s.user,
      days = W.recentDays(s),
      labels = days.map((d) => d.date),
      count = days.map((d) => d.n),
      acc = days.map((d) => (d.n ? Math.round((100 * d.right) / d.n) : null)),
      top = words
        .filter((w) => w.wrongCount)
        .sort((a, b) => b.wrongCount - a.wrongCount)
        .slice(0, 6),
      heat = W.recentDays(s, 30),
      max = Math.max(1, ...heat.map((d) => d.n));
    return (
      head(
        '学习统计',
        '答题与用时按全部词库累计，词汇指标按现存词条计算。',
        btn('go', '算法实验室', 'primary', 'lab', 'lab'),
      ) +
      `<section>${numbers([
        ['学习天数', Object.keys(s.days).length],
        ['连续学习', W.streak(s) + ' 天'],
        ['累计用时', W.duration(Object.values(s.days).reduce((a, d) => a + d.ms, 0))],
        ['累计答题', u.totalAnswers],
        ['答对', u.totalCorrect],
        ['答错', u.totalWrong],
        ['正确率', W.rate(u.totalCorrect, u.totalAnswers)],
        ['已学习', a.learned],
        ['已掌握', a.mastered],
        ['到期复习', a.due],
        ['已学平均难度', a.avg],
        ['最高连击', u.bestCombo],
      ])}</section><div class="two">` +
      panel('近 7 天 · 答题量', plot(count, labels, 'bar', 0, ' 题')) +
      panel('近 7 天 · 正确率', plot(acc, labels, 'line', 100, '%')) +
      panel('难度分布', donut(words)) +
      panel(
        '近 7 天 · 掌握量快照',
        plot(
          days.map((d) => d.mastered),
          labels,
          'line',
          0,
          ' 个',
        ),
      ) +
      panel(
        '高频错词',
        top.length
          ? top
              .map((w, i) =>
                btn(
                  'detail',
                  `<b>${i + 1}　${e(w.word)}</b><span>${w.wrongCount} 次</span>`,
                  'item ghost',
                  w.id,
                ),
              )
              .join('')
          : empty('还没有错词'),
      ) +
      panel(
        '近 30 天 · 学习热力图',
        `<div class="heat">${heat.map((d) => btn('tip', `<span style="background:var(--green);opacity:${d.n ? 0.2 + (0.8 * d.n) / max : 0}"></span><b>${d.date.slice(-2)}</b>`, 'cell', d.date + ' · ' + d.n + ' 题')).join('')}</div><small>${heat[0].date} 至 ${heat.at(-1).date} · 颜色越深，答题越多</small>`,
      ) +
      `</div><section><h2>学习建议</h2>${W.advice(s)
        .map((t) => `<p>${t}</p>`)
        .join('')}</section><section><h2>最近完成的练习</h2>${
        s.sessions
          .slice(0, 10)
          .map((r, i) =>
            btn(
              'result',
              `<b>${W.modes[r.mode]}</b><small>${W.time(r.ended)}</small><span>${r.right} / ${r.n}　+${r.xp} XP</span>`,
              'item ghost',
              i,
            ),
          )
          .join('') || empty('完成一轮后在这里查看结算。')
      }</section>`
    );
  }
  function comparison(rows, n) {
    const max = Math.max(...rows.flatMap((x) => [x.plain, x.weighted]));
    return (
      `<p><i style="background:var(--blue)"></i> 普通随机　<i style="background:var(--green)"></i> 难度加权</p>` +
      rows
        .map(
          (w) =>
            `<div class="sample"><b>${w.word} · D ${w.difficulty}</b><small>理论概率：20.00% / ${(100 * w.p).toFixed(2)}%</small>${['plain', 'weighted'].map((k, i) => `<div class="row"><svg viewBox="0 0 200 10" preserveAspectRatio="none"><rect height="10" width="${(200 * w[k]) / max}" rx="3" fill="var(--${i ? 'green' : 'blue'})" ${tip(w.word + ' · ' + w[k] + ' 次')}</rect></svg>${w[k]} 次 · ${((w[k] * 100) / n).toFixed(2)}%</div>`).join('')}</div>`,
        )
        .join('')
    );
  }
  const steps = [
    '导入 TXT 词表',
    '创建单词记录',
    '初始化难度 D = 50',
    '智能抽取单词',
    '用户完成答题',
    '判断答案正误',
    '更新答题历史',
    '重算难度系数',
    '更新难度等级',
    '调整权重与复习时间',
    '保存数据',
    '进入下一题',
  ];
  function lab(s, sim) {
    const words = W.book(s).words,
      w = sim.word;
    return (
      head('算法实验室', '模拟只使用副本，不会改变学习记录、经验或成就。') +
      `<section>${title('01　难度变化', select('simWord', Object.fromEntries((words.length ? words : [w]).map((x) => [x.id, x.word])), w.id, '实验词'))}<div class="two"><div><h1>${e(w.word)}　${tag(w)}</h1>${formula(w)}</div><div>${trend(w)}</div></div><div class="row">${btn('simulate', '模拟答对', 'primary', 'yes', 'tick')}${btn('simulate', '模拟答错', 'danger', 'no', 'x')}${btn('simulate', '重置模拟', '', 'reset')}</div></section><section>${title('02　加权抽取对照', `<div class="row">${select('trials', { 100: '100 次', 1000: '1,000 次', 10000: '10,000 次' }, sim.n)}${btn('experiment', '运行实验', 'primary')}</div>`)}<p>仅使用基础权重 1 + D / 20，关闭分类、重练、到期加成和最近出现限制。两种方法各抽取所选次数。</p>${sim.rows ? comparison(sim.rows, sim.n) : empty('运行实验，比较两种抽样的实际次数和比例。')}<p>随机抽样有误差。实验可以检验分级和抽取概率，不能证明记忆效果提升，后者需要独立的延迟测试。</p></section><section><h2>03　从词表到下一题</h2><div class="flow">${steps.map((x, i) => `<div><small>${String(i + 1).padStart(2, '0')}</small>${x}</div>`).join('')}</div></section>`
    );
  }
  Object.assign(W, { plot, trend, stats, lab });
})(WQ);
