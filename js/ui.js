((W) => {
  const icons = {
    home: 'M3 10 12 3l9 7v10H15v-6H9v6H3Z',
    play: 'M6 4v16l14-8Z',
    book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6v14',
    mistakes: 'M6 3h13v18H6a2 2 0 0 1-2-2V5q0-2 2-2ZM2 8h4m-4 7h4m4-6 5 5m0-5-5 5',
    stats: 'M3 4v17h18M8 16v-5m5 5V5m5 11V9',
    cup: 'M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10',
    lab: 'M9 3h6m-5 0v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M7 14h10',
    settings:
      'M8 5l2-3h4l2 3 4 .5 2 4-2 2.5 2 3-2 4-4 .5-2 3h-4l-2-3-4-.5-2-4 2-3-2-3 2-4ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
    fire: 'M12 2q-1 5-5 9l-1-4Q0 19 12 22q12-2 6-15l-2 3q0-4-4-8Zm0 12q-5 6 0 8 5-2 0-8Z',
    bolt: 'M14 2 4 14h7l-1 8 10-12h-7Z',
    target: 'M20 10a8.5 8.5 0 1 1-6-6M16 12a4 4 0 1 1-4-4m0 4L21 3m-4 0v4h4',
    flag: 'M5 22V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
    mountain: 'M2 20 10 4l5 9 3-5 5 12Zm5-9 3 2 3-2',
    gem: 'M2 9l5-6h10l5 6-10 12ZM2 9h20M12 3 8 9l4 12 4-12Z',
    leaf: 'M20 3Q2 4 5 17q13 6 15-14ZM3 21l11-11',
    pen: 'M4 16 17 3l4 4-13 13-5 1ZM14 6l4 4M12 21h9',
    star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
    timer: 'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM9 2h6m-3 0v4m0 4v4l3 1m4-7 2-2',
    smart: 'M11 3q1 9 9 10-8 1-9 9-1-8-9-9 8-1 9-10ZM19 2v6m-3-3h6',
    arrow: 'M4 12h16m-6-6 6 6-6 6',
    up: 'M12 16V3m-5 5 5-5 5 5M3 14v6h18v-6',
    down: 'M12 3v13m-5-5 5 5 5-5M3 15v6h18v-6',
    add: 'M12 4v16m-8-8h16',
    x: 'M5 5l14 14m0-14L5 19',
    tick: 'M4 12l5 5L20 6',
    check: 'M21 12a9 9 0 1 1-9-9q3 0 5 1M8 11l4 4 9-10',
    trash: 'M3 6h18M5 6l1 15h12l1-15m-10 0V3h6v3m-5 4v7m4-7v7',
    more: 'M4 12h.1m7.9 0h.1m7.9 0h.1',
    calendar: 'M4 5h16v16H4ZM4 10h16M8 3v4m8-4v4',
    stack: 'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
    moon: 'M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12Z',
    sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    pause: 'M8 4v16m8-16v16',
    en: 'M2 18 8 4l6 14M4 14h8m4-8h6m-3-3v3m-3 4q1 6 6 8m-1-10q-1 7-6 11',
    zh: 'M4 5h16v10H4ZM12 2v20',
  };
  const esc = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
    );
  const icon = (k, size = 20) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k === 'more' ? 4 : 1.9}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[k] || icons.book}"/></svg>`;
  const btn = (act, text, cls = '', v = '', ic = '', disabled = false) =>
    `<button type="button" class="${cls}" data-act="${act}" data-v="${esc(v)}" ${disabled ? 'disabled' : ''}>${ic ? icon(ic, 18) : ''}${text}</button>`;
  const ib = (act, k, label, v = '', cls = '') =>
    `<button type="button" data-act="${act}" data-v="${esc(v)}" class="ghost square ${cls}" title="${label}" aria-label="${label}">${icon(k, 18)}</button>`;
  const select = (id, opts, value, label = '') =>
    `<select id="${id}" aria-label="${esc(label || id)}">${Object.entries(opts)
      .map(
        ([k, v]) => `<option value="${esc(k)}" ${String(value) === k ? 'selected' : ''}>${esc(v)}</option>`,
      )
      .join('')}</select>`;
  const time = (t) =>
    t == null
      ? '—'
      : new Date(t).toLocaleString('zh-CN', {
          year: 'numeric',
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
  const duration = (ms) => `${Math.floor(ms / 60000)} 分 ${Math.floor(ms / 1000) % 60} 秒`;
  const bar = (n) => `<div class="track"><div style="width:${Math.max(0, Math.min(100, n))}%"></div></div>`;
  const tag = (w) => `<span class="tag ${w.level}">${W.levels[w.level]} · ${w.difficulty}</span>`;
  const head = (title, sub = '', act = '') =>
    `<header><div><h1>${title}</h1><p>${sub}</p></div><div class="row">${act}</div></header>`;
  const title = (t, a = '') => `<div class="spread"><h2>${t}</h2>${a}</div>`;
  const empty = (t, action = '') => `<div class="empty">${icon('leaf', 36)}<p>${t}</p>${action}</div>`;
  const numbers = (items) =>
    `<div class="numbers">${items.map(([k, v]) => `<div><small>${k}</small><strong>${v}</strong></div>`).join('')}</div>`;
  function medal(i) {
    const k = W.medals[i][4],
      color = [
        '#16a34a',
        '#059669',
        '#4286e0',
        '#f59e0b',
        '#d4991d',
        '#dd6744',
        '#7c65db',
        '#eb7143',
        '#2188a6',
        '#ce9324',
      ][i];
    return `<svg width="74" height="80" viewBox="0 0 80 88" aria-hidden="true" style="color:${color}"><path d="M18 45 9 83l16-7 10 10 6-37 5 37 10-10 16 7-13-38Z" fill="currentColor"/><path d="M40 2 65 13 76 38 65 63 40 74 15 63 4 38 15 13Z" fill="currentColor"/><circle cx="40" cy="38" r="29" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/><g transform="translate(21 19) scale(1.58)" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[k]}"/></g></svg>`;
  }
  const nav = {
    home: '学习首页',
    play: '开始学习',
    book: '单词词库',
    mistakes: '错题本',
    stats: '学习统计',
    cup: '成就中心',
    lab: '算法实验室',
    settings: '设置',
  };
  const link = (k, page) => btn('go', nav[k], `nav ${page === k ? 'active' : ''}`, k, k);
  function sidebar(s, page) {
    const r = W.rank(s.user.experience);
    return `<div class="brand"><img src="assets/logo.svg" width="39" alt="">Word<span>Quest</span></div><nav>${Object.keys(
      nav,
    )
      .map((k) => link(k, page))
      .join(
        '',
      )}${btn('more', '更多', 'nav mobile', '', 'more')}</nav><div class="sidefoot"><div class="row"><span class="avatar">${esc(Array.from(s.settings.name)[0])}</span><div><b>${esc(s.settings.name)}</b><small>Lv.${r.level} · ${r.title}</small></div></div>${bar(r.xp / 2)}<small>${r.xp} / 200 XP</small></div>`;
  }
  function formula(w) {
    const { H, R, plus, minus, raw, D } = W.explain(w),
      c = W.config;
    return `<div class="formula">${numbers([
      ['总答题', w.totalAttempts],
      ['历史错误率', (H * 100).toFixed(1) + '%'],
      ['近期错误率', w.totalAttempts ? (R * 100).toFixed(1) + '%' : '—'],
      ['连续答对', w.consecutiveCorrect],
      ['连续答错', w.consecutiveWrong],
      ['抽取权重', W.calculateWeight(w).toFixed(2)],
    ])}<p>${!w.totalAttempts ? '未答题，难度暂定为 50。历史错误率使用平滑先验，尚无近期记录。' : `H = (${w.wrongCount} + ${c.priorWrong}) / (${w.totalAttempts} + ${c.priorCount})，R = ${w.recentResults.filter((x) => !x).length} / ${w.recentResults.length}<br>100 × (${c.history} × ${H.toFixed(4)} + ${c.recent} × ${R.toFixed(4)}) + ${plus} − ${minus} ≈ ${raw.toFixed(2)}<br>限幅后取整：${D} · ${W.levels[w.level]}。${W.reason(w)}。`}</p></div>`;
  }
  Object.assign(W, {
    esc,
    icon,
    btn,
    ib,
    select,
    time,
    duration,
    bar,
    tag,
    head,
    title,
    empty,
    numbers,
    medal,
    nav,
    link,
    sidebar,
    formula,
  });
})(WQ);
