((W) => {
  const { esc: e, btn, ib, head, title, tag, select, time, rate, empty, numbers, icon } = W;
  const status = (w) => (!w.consecutiveCorrect ? '待复习' : w.consecutiveCorrect < 3 ? '巩固中' : '已攻克');
  const defaultsFilter = () => ({
    query: '',
    difficulty: '',
    master: '',
    fav: '',
    dueFilter: '',
    sort: 'date',
    page: 1,
    hide: false,
  });
  const sorts = {
    date: '导入时间 ↓',
    abc: '字母顺序',
    high: '难度 ↓',
    low: '难度 ↑',
    errors: '错误次数 ↓',
  };
  const order = {
    date: (a, b) => b.createdAt - a.createdAt,
    abc: (a, b) => a.word.localeCompare(b.word),
    high: (a, b) => b.difficulty - a.difficulty,
    low: (a, b) => a.difficulty - b.difficulty,
    errors: (a, b) => b.wrongCount - a.wrongCount,
  };
  const bookSelect = (s) =>
    select('bookId', Object.fromEntries(s.books.map((b) => [b.id, b.name])), s.bookId, '切换词库');
  const filters = (f, m) =>
    `<div class="row filter"><input id="query" type="search" maxlength="100" placeholder="搜索单词或中文释义" value="${e(f.query)}">${m ? `<label><input id="hide" type="checkbox" ${f.hide ? 'checked' : ''}> 隐藏已攻克</label>` : select('difficulty', { '': '全部难度', ...W.levels, weak: '较难及困难' }, f.difficulty) + select('master', { '': '全部状态', yes: '已掌握', no: '未掌握', learned: '已学习' }, f.master) + select('fav', { '': '全部收藏状态', yes: '只看收藏' }, f.fav) + select('dueFilter', { '': '全部复习时间', yes: '已到期' }, f.dueFilter)}${select('sort', sorts, f.sort)}${btn('filterClear', '重置筛选', 'ghost')}</div>`;
  function library(s, f, m) {
    return (
      head(
        m ? '错题本' : '单词词库',
        m ? '答错自动收录，连续答对 3 次即为已攻克。' : '各词库的学习记录相互独立。',
        m
          ? btn('clearMistakes', '清空错题本', 'danger')
          : W.importBtn() + btn('edit', '添加单词', 'primary', '', 'add'),
      ) +
      `<section><div class="row">${bookSelect(s)}${m ? ['全部错题', '高频错题', '最近错题', '已到期错题'].map((k, i) => btn('wrongPractice', k, 'soft', i)).join('') : btn('newBook', '新建词库', '', '', 'add') + btn('rename', '重命名') + btn('export', '导出 TXT', '', '', 'down') + ib('deleteBook', 'trash', '删除词库')}</div>${m ? '<small>练习范围跟随搜索与隐藏条件。高频指累计错 ≥ 2 次，最近指 7 天内。</small>' : ''}</section><section>${filters(f, m)}<div id="list">${table(s, f, m)}</div></section>`
    );
  }
  function filtered(s, f, m) {
    const query = W.normalizeWord(f.query);
    return W.book(s)
      .words.filter((w) => {
        if (query && !W.normalizeWord(w.word + ' ' + w.meaning).includes(query)) return false;
        if (m) return w.mistake && (!f.hide || w.consecutiveCorrect < 3);
        if (f.difficulty && !(f.difficulty === 'weak' ? W.group(w) === 0 : w.level === f.difficulty))
          return false;
        if (f.master && !(f.master === 'learned' ? w.totalAttempts : w.isMastered === (f.master === 'yes')))
          return false;
        return (!f.fav || w.isFavorite) && (!f.dueFilter || W.due(w));
      })
      .sort(order[f.sort]);
  }
  function table(s, f, m) {
    const rows = filtered(s, f, m),
      pages = Math.ceil(rows.length / 12);
    if (!rows.length)
      return empty(
        m ? '当前没有符合条件的错词。' : '暂无符合条件的单词。',
        m ? W.startBtn() : W.importBtn(),
      );
    f.page = Math.min(pages, f.page);
    const offset = 12 * (f.page - 1);
    const headers = m
      ? ['单词 / 释义', '状态', '最近错误答案', '类型', '错次', '错时难度', '错误时间', '操作']
      : ['单词 / 释义', '难度', '答题', '正确率', '错次', '下次复习', '操作'];
    return `<table><thead><tr>${headers.map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${rows
      .slice(offset, offset + 12)
      .map((w) => {
        const r = w.mistake;
        const actions = m
          ? btn('one', '练习', 'soft', w.id)
          : ib('fav', 'star', w.isFavorite ? '取消收藏' : '收藏', w.id, w.isFavorite ? 'gold' : '') +
            ib('edit', 'pen', '编辑单词', w.id) +
            ib('deleteWord', 'trash', '删除单词', w.id);
        const cells = [
          btn('detail', e(w.word), 'ghost word', w.id) + `<small>${e(w.meaning)}</small>`,
          ...(m
            ? [
                `<span class="tag ${w.consecutiveCorrect >= 3 ? 'easy' : w.consecutiveCorrect ? 'normal' : 'hard'}">${status(w)}</span>`,
                e(r.answer),
                W.modes[r.type],
                w.wrongCount,
                r.after,
                time(r.time),
              ]
            : [
                tag(w) + (w.isMastered ? '<small>已掌握</small>' : ''),
                w.totalAttempts,
                rate(w.correctCount, w.totalAttempts),
                w.wrongCount,
                time(w.nextReviewAt),
              ]),
          `<div class="row ops">${actions}</div>`,
        ];
        return `<tr>${cells.map((x, i) => `<td data-label="${headers[i]}">${x}</td>`).join('')}</tr>`;
      })
      .join(
        '',
      )}</tbody></table><div class="spread pager"><small>共 ${rows.length} 词 · ${f.page} / ${pages} 页</small><div class="row">${btn('turn', '上一页', '', -1, '', f.page === 1)}${btn('turn', '下一页', '', 1, '', f.page === pages)}</div></div>`;
  }
  function detail(s, w) {
    const mistakes = s.history.filter((r) => r.id === w.id && !r.ok).reverse();
    if (w.mistake && !mistakes.some((r) => r.token === w.mistake.token)) mistakes.unshift(w.mistake);
    return `<p>${e(w.meaning)}　${tag(w)} ${w.isMastered ? '已掌握' : '未掌握'}</p><p>${W.reason(w)}</p>${numbers(
      [
        ['共答题', w.totalAttempts],
        ['正确', w.correctCount],
        ['错误', w.wrongCount],
        ['正确率', rate(w.correctCount, w.totalAttempts)],
        ['连对', w.consecutiveCorrect],
        ['近 5 次', w.recentResults.map((x) => (x ? '✓' : '×')).join(' ') || '—'],
      ],
    )}<p>上次学习：${time(w.lastReviewedAt)}<br>下次建议：${time(w.nextReviewAt)}</p><details><summary>为什么是这个难度？</summary>${W.formula(w)}</details><h3>难度趋势 · 最近 30 次</h3>${W.trend(w)}${mistakes.length ? `<details><summary>错误历史 · 保留 ${mistakes.length} 条</summary>${mistakes.map((r) => `<p>${time(r.time)} · ${W.modes[r.type]} · D ${r.after}<br>${e(r.answer)} → ${e(r.correct)}</p>`).join('')}</details>` : ''}<div class="row">${btn('one', '立即练习', 'primary', w.id)}${btn('fav', w.isFavorite ? '取消收藏' : '加入收藏', '', w.id, 'star')}${btn('edit', '编辑单词', '', w.id, 'pen')}</div>`;
  }
  function importForm() {
    return `<label>二十万词库 · 扩展包（每组 500 词）<select id="pack"><option value="">选择分组，预览后导入</option>${(W.packs||[]).map((s,i)=>`<option value="${i}">第 ${i+1} 组 · ${s.split(" ")[0]} – ${s.trim().split("\n").pop().split(" ")[0]}</option>`).join("")}</select></label><label id="drop">${icon('up', 30)}<b>点击选择或拖入 TXT 文件</b><small>UTF-8 · 最大 2 MiB</small><input hidden type="file" accept=".txt,text/plain" id="txtFile"></label><textarea id="paste" maxlength="2097152" rows="4" placeholder="也可以直接粘贴：&#10;look after 照顾&#10;abandon v. 放弃；抛弃"></textarea><div class="row">${btn('sample', '加载内置示例')}${btn('example', '下载示例 TXT', 'ghost', '', 'down')}</div><label>导入方式${select('method', { append: '追加到当前词库', replace: '替换当前词库', new: '创建新词库' }, 'append')}</label><input hidden id="newName" maxlength="40" placeholder="输入新词库名称"><label>重复词释义${select('policy', { keep: '保留原释义', update: '更新释义', merge: '合并释义' }, 'keep')}</label><div id="preview"></div><div class="row sticky">${btn('confirmImport', '确认导入', 'primary', '', '', true)}${btn('close', '取消')}</div>`;
  }
  function preview(file, p, plan) {
    return `<h3>${e(file)}</h3><p>总行数 ${p.total} · 有效词 ${p.valid}（去重） · 重复 ${plan.duplicates} · 无效 ${p.errors.length}</p><small>重复含文件内及与目标库重合的条目。保留同名单词进度。导入后共 ${plan.words.length} 词。</small>${p.errors.length ? `<details><summary>查看错误详情</summary>${p.errors.map((x) => `<p>第 ${x.line} 行 · ${x.reason}：${e(x.raw)}</p>`).join('')}</details>` : ''}<h3>解析预览 · 前 10 条</h3>${
      p.records
        .slice(0, 10)
        .map((r) => `<div class="line"><b>${e(r.word)}</b>　${e(r.meaning)}</div>`)
        .join('') || '<p>未识别到有效词条。</p>'
    }`;
  }
  Object.assign(W, { defaultsFilter, library, table, filtered, detail, importForm, preview });
})(WQ);
