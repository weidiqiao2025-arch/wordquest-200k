((W) => {
  'use strict';
  const $ = (id) => document.getElementById(id),
    dialog = document.querySelector('dialog'),
    pageEl = $('page'),
    side = document.querySelector('aside'),
    { esc: e, btn, ib } = W;
  const loaded = W.loadData();
  let s = loaded.state,
    blocked = !!loaded.error,
    warning = loaded.error || '',
    page = 'home',
    filter = W.defaultsFilter(),
    count = s.settings.count,
    seconds = 60,
    resultIndex = 0,
    sim = null;
  let timer,
    auto,
    toastTimer,
    previewTimer,
    readVersion = 0,
    fileName = '粘贴文本',
    lastTick = null,
    guardUntil = 0,
    audio;
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const activeBook = () => W.book(s),
    find = (id) => W.all(s).find((w) => w.id === id);
  const pref = () => {
    const t = s.settings;
    document.documentElement.dataset.theme = (t.theme === 'system' ? dark.matches : t.theme === 'dark')
      ? 'dark'
      : 'light';
    document.documentElement.dataset.motion = t.motion ? 'on' : 'off';
  };
  dark.addEventListener('change', pref);
  function toast(text, award = false) {
    clearTimeout(toastTimer);
    let el = $('toast');
    el.classList.remove('show');
    if (dialog.open) {
      el = dialog.querySelector('.notice') || dialog.appendChild(document.createElement('div'));
      el.className = 'notice';
    }
    el.textContent = text;
    el.classList.add('show');
    if (award !== false) el.insertAdjacentHTML('afterbegin', W.medal(award));
    toastTimer = setTimeout(() => el.classList.remove('show'), award !== false ? 3100 : 2400);
  }
  function unlock(ids) {
    if (ids.length) toast('解锁成就 · ' + ids.map((i) => W.medals[i][0]).join('、'), ids[0]);
  }
  function warn() {
    $('warning').innerHTML = warning
      ? e(warning) +
        btn('backup', '导出 JSON', 'soft') +
        (loaded.raw != null ? btn('raw', '下载原始存档') : '')
      : '';
  }
  function save() {
    if (!blocked) {
      warning = W.saveData(s);
      warn();
    }
  }
  function close() {
    clearTimeout(previewTimer);
    readVersion++;
    dialog.close();
    dialog.innerHTML = '';
  }
  function modal(t, body) {
    if (dialog.open) close();
    dialog.innerHTML = `<div class="spread"><h2>${e(t)}</h2>${ib('close', 'x', '关闭')}</div>${body}`;
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  function sound(ok) {
    if (!s.settings.sound) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        t = audio.currentTime;
      osc.frequency.value = ok ? 550 : 260;
      osc.frequency.setValueAtTime(ok ? 825 : 185, t + 0.085);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    } catch {
      toast('浏览器未允许播放音效');
    }
  }
  function download(name, text) {
    const url = URL.createObjectURL(
      new Blob([text], { type: name.endsWith('.txt') ? 'text/plain;charset=utf-8' : 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function initSim(id) {
    const w =
      activeBook().words.find((x) => x.id === id) || activeBook().words[0] || W.createWord('apple', '苹果');
    sim = { word: JSON.parse(JSON.stringify(w)), n: sim?.n || 1000, rows: sim?.rows || null };
  }
  function clearTimers() {
    clearInterval(timer);
    clearTimeout(auto);
  }
  // 练习用时只累计前台活动区间。提交之间的时间归在对应答题日；跨日后首答创建新日桶。
  function tick(now = Date.now()) {
    const g = s.session;
    if (!g || page !== 'quiz' || lastTick === null) return;
    const end = g.deadline ? Math.min(now, g.deadline) : now,
      delta = Math.max(0, end - lastTick);
    lastTick = end;
    g.elapsed += delta;
    g.unallocated = (g.unallocated || 0) + delta;
    if (g.n) {
      const d = s.days[W.day(now)] || s.days[W.day(s.history.at(-1).time)];
      d.ms += g.unallocated;
      g.unallocated = 0;
    }
  }
  function draw(scroll = false) {
    clearTimers();
    pref();
    warn();
    document.body.classList.toggle('playing', page === 'quiz');
    side.innerHTML = W.sidebar(s, page);
    const views = {
      home: () => W.home(s),
      play: () => W.play(s, count, seconds),
      book: () => W.library(s, filter, false),
      mistakes: () => W.library(s, filter, true),
      stats: () => W.stats(s),
      cup: () => W.awards(s),
      lab: () => W.lab(s, sim),
      settings: () => W.settings(s),
      quiz: () => W.quiz(s),
      result: () => W.result(s, resultIndex),
    };
    pageEl.innerHTML = views[page]();
    if (scroll) window.scrollTo(0, 0);
    if (page === 'quiz') {
      const g = s.session;
      lastTick = document.hidden ? null : Date.now();
      if (g.deadline) {
        const run = () => {
          const left = g.deadline - Date.now();
          if (left <= 0) {
            end();
            return;
          }
          if ($('clock')) {
            $('clock').textContent = Math.ceil(left / 1000) + ' 秒';
            pageEl.querySelector('.track div').style.width = Math.min(100, left / (g.seconds * 10)) + '%';
          }
        };
        timer = setInterval(run, 120);
        run();
      }
      if (page !== 'quiz') return;
      if (g.q.result?.ok && s.settings.auto) {
        const token = g.q.token;
        auto = setTimeout(() => {
          if (page === 'quiz' && !dialog.open && s.session?.q.token === token) advance();
        }, 1100);
      }
      if ($('spelling') && !g.q.result) $('spelling').focus({ preventScroll: true });
    } else lastTick = null;
  }
  function go(k) {
    if (dialog.open) close();
    if (k === 'lab' && (!sim || page !== 'lab')) {
      sim = null;
      initSim();
    }
    if (page !== k) {
      filter = W.defaultsFilter();
      if (k === 'mistakes') filter.sort = 'errors';
    }
    page = k;
    draw(true);
  }
  function redraw(text) {
    if (dialog.open) close();
    save();
    draw();
    if (text) toast(text);
  }
  function updateList() {
    filter.page = Math.max(1, filter.page);
    $('list').innerHTML = W.table(s, filter, page === 'mistakes');
  }
  function end() {
    const now = Date.now();
    tick(now);
    const out = W.finish(s, now);
    if (!out) return;
    resultIndex = 0;
    save();
    go('result');
    unlock(out.awards);
  }
  function advance() {
    const g = s.session;
    if (!g?.q.result || performance.now() < guardUntil) return;
    if (W.complete(g) || W.expired(g, Date.now())) return end();
    tick();
    W.next(s);
    guardUntil = performance.now() + 160;
    save();
    draw(true);
  }
  function answer(a, token) {
    const g = s.session,
      now = Date.now();
    if (!g || page !== 'quiz' || g.q.result || performance.now() < guardUntil) return;
    if (W.expired(g, now)) return end();
    tick(now);
    const out = W.submit(s, token, a, now);
    if (!out) return;
    tick(now);
    guardUntil = performance.now() + 220;
    save();
    draw();
    sound(out.r.ok);
    unlock(out.awards);
    const el = pageEl.querySelector('.feedback');
    if (el && el.getBoundingClientRect().bottom > innerHeight) el.scrollIntoView({ block: 'nearest' });
  }
  function pause() {
    if (s.session.deadline) return;
    if (W.complete(s.session)) return end();
    tick();
    save();
    go('play');
    toast('本轮已暂停，已答题目计入统计。');
  }
  function allowChange() {
    if (!s.session) return true;
    if (!confirm('此操作需结束未完成的练习。已答记录保留，但本轮不会获得完成奖励。继续吗？')) return false;
    W.abandon(s);
    save();
    return true;
  }
  function start(mode, ids = null, n = count, sec = seconds) {
    const b = activeBook();
    if (!b.words.length) return modal('当前词库为空', W.empty('导入词表后就能开始学习。', W.importBtn()));
    if (mode === 'hard' && !b.words.some(W.weak))
      return modal(
        '还没有需要攻克的难词',
        W.empty('先进行智能练习，系统会根据表现找出薄弱词。', W.startBtn()),
      );
    if (ids) {
      ids = ids.filter((id) => b.words.some((w) => w.id === id));
      if (!ids.length) return toast('没有符合条件的单词');
    }
    if (!allowChange()) return;
    W.begin(s, mode, n, sec, ids);
    guardUntil = performance.now() + 120;
    save();
    go('quiz');
  }
  function jumpWord(id, action) {
    const w = find(id);
    if (!w) return toast('词条已不在当前存档中');
    if (w.bookId !== s.bookId) {
      if (!allowChange()) return;
      s.bookId = w.bookId;
      save();
    }
    action(w);
  }
  function review(words) {
    start(
      'review',
      words.map((w) => w.id),
      Math.min(50, words.length || 1),
    );
  }
  function dateScore() {
    if ($('record')) $('record').textContent = '该时长最高分 ' + s.scores[seconds];
  }
  function bookName(name, ignore = '') {
    const value = name.trim();
    if (!value || value.length > 40 || s.books.some((b) => b.name === value && b.id !== ignore))
      throw Error('名称为空、过长或已存在');
    return value;
  }
  function changeBook(id) {
    if (id === s.bookId) return;
    if (!allowChange()) {
      draw();
      return;
    }
    s.bookId = id;
    filter = W.defaultsFilter();
    redraw('已切换词库');
  }
  function openImport() {
    fileName = '粘贴文本';
    modal('导入 TXT 词表', W.importForm());
    $('pack').onchange=()=>{
      const v=$('pack').value;if(!v)return;
      readVersion++; fileName='扩展词库 '+(Number(v)+1);
      $('paste').value=W.packs[v];$('method').value='new';$('newName').value=fileName;preview();
    };
    preview();
  }
  function plan() {
    const parsed = W.parseWordFile($('paste').value);
    if (parsed.total > 20000) throw Error('单次最多解析 20,000 行');
    const method = $('method').value,
      target = method === 'new' ? W.makeBook('新词库') : activeBook();
    return {
      parsed,
      method,
      target,
      data: W.planImport(target, parsed.records, method, $('policy').value),
    };
  }
  function preview() {
    if (!$('preview')) return;
    const button = dialog.querySelector('[data-act="confirmImport"]');
    button.disabled = true;
    try {
      const { parsed, data, method } = plan();
      $('newName').hidden = method !== 'new';
      $('preview').innerHTML = W.preview(fileName, parsed, data);
      button.disabled = !parsed.valid;
    } catch (err) {
      $('preview').textContent = err.message;
    }
  }
  function confirmImport() {
    const { parsed, data, method, target } = plan();
    if (!parsed.valid) return toast('没有有效词条');
    if (method === 'new') target.name = bookName($('newName').value);
    if (
      (method === 'replace' || data.changed) &&
      !confirm(
        `确认${method === 'replace' ? '替换当前词库？未出现在文件中的词将移除。' : '修改重复词释义？'}同名单词保留原有学习记录。`,
      )
    )
      return;
    if (!allowChange()) return;
    target.words = data.words;
    if (method === 'new') {
      s.books.push(target);
      s.bookId = target.id;
    }
    W.prune(s);
    filter = W.defaultsFilter();
    save();
    go('book');
    toast(`导入完成，当前共 ${data.words.length} 个词`);
  }
  async function read(file, json = false) {
    if (!file) return;
    const version = ++readVersion;
    try {
      if (!(json ? /\.json$/i : /\.txt$/i).test(file.name)) throw Error('文件扩展名不正确');
      if (file.size > (json ? 24 : 2) * 1024 * 1024)
        throw Error('文件过大，' + (json ? 'JSON 限 24' : 'TXT 限 2') + ' MiB');
      const text = await file.text();
      if (version !== readVersion) return;
      if (json) {
        const restored = W.importData(text);
        if (
          !confirm(
            `确认覆盖全部本地数据？备份有 ${restored.books.length} 个词库、${restored.user.totalAnswers} 道答题记录。`,
          )
        )
          return;
        s = restored;
        count = s.settings.count;
        blocked = false;
        loaded.raw = null;
        save();
        resumeOrHome();
        toast('已恢复备份');
      } else if ($('paste')) {
        fileName = file.name;
        $('paste').value = text;
        preview();
      }
    } catch (err) {
      toast('读取失败：' + err.message);
    }
  }
  function resumeOrHome() {
    if (s.session?.deadline || (s.session && W.complete(s.session))) {
      if (W.complete(s.session) || W.expired(s.session, Date.now())) end();
      else go('quiz');
    } else go('home');
  }
  function edit(id) {
    const w = id ? find(id) : null;
    modal(
      w ? '编辑单词' : '添加单词',
      `<label>英文<input id="word" maxlength="100" value="${e(w?.word)}"></label><label>中文释义<input id="meaning" maxlength="300" value="${e(w?.meaning)}"></label>${btn('saveWord', '保存单词', 'primary', id)}`,
    );
  }
  function saveWord(id) {
    const word = W.clean($('word').value),
      meaning = W.clean($('meaning').value);
    W.validatePair(word, meaning);
    const w = find(id);
    if (
      s.books
        .find((b) => b.id === (w?.bookId || s.bookId))
        .words.some((x) => x.id !== id && W.normalizeWord(x.word) === W.normalizeWord(word))
    )
      throw Error('词库中已有这个单词');
    if (w && !confirm('确认编辑此词并保留原学习记录？')) return;
    if (!allowChange()) return;
    if (w) Object.assign(w, { word, meaning, updatedAt: Date.now() });
    else activeBook().words.unshift(W.createWord(word, meaning, s.bookId));
    filter = W.defaultsFilter();
    redraw('词条已保存');
  }
  function updateSetting(el) {
    const k = el.id,
      t = s.settings;
    let val = el.type === 'checkbox' ? el.checked : el.value.trim();
    if (['count', 'goal'].includes(k)) val = Number(val);
    if ((k === 'name' && !val) || (k === 'goal' && (!Number.isInteger(val) || val < 1 || val > 9999))) {
      el.value = t[k];
      return toast('请检查昵称或目标，目标应为 1–9999 的整数');
    }
    t[k] = val;
    if (k === 'count') count = val;
    if (k === 'sound' && val) sound(true);
    pref();
    save();
    side.innerHTML = W.sidebar(s, page);
    toast('设置已更新');
  }
  const actions = {
    go,
    close,
    tip: (v) => toast(v),
    more: () =>
      modal(
        '更多功能',
        Object.keys(W.nav)
          .map((k) => W.link(k, page))
          .join(''),
      ),
    theme: () => {
      s.settings.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      pref();
      save();
    },
    overview: (v) => {
      go('book');
      if (v === '1') filter.master = 'learned';
      if (v === '2') filter.master = 'yes';
      if (v === '3') filter.difficulty = 'weak';
      draw();
    },
    main: () => (s.session ? go('quiz') : start(s.settings.mode)),
    resume: () => go('quiz'),
    start: (v) => start(v),
    quick: (v) => (v === 'timed' ? go('play') : start(v)),
    focus: () => review(W.focus(s)),
    due: () => review(activeBook().words.filter((w) => W.due(w))),
    one: (v) => jumpWord(v, (w) => review([w])),
    answer: (v) => answer(s.session.q.options[+v], s.session.q.token),
    unknown: (v) => answer(null, v),
    submit: (v) => answer($('spelling').value, v),
    hint: (v) => {
      const q = s.session.q;
      if (q.result || q.hints.includes(v)) return;
      tick();
      q.hints.push(v);
      save();
      draw();
    },
    next: advance,
    pause,
    exit: () => {
      const g = s.session;
      if (g.deadline) {
        if (confirm('提前结束限时挑战？已答题保留，不结算完成奖励或最高分。')) {
          if (W.expired(g, Date.now())) return end();
          tick();
          W.abandon(s);
          save();
          go('home');
        }
        return;
      }
      if (W.complete(g)) return end();
      tick();
      clearTimeout(auto);
      lastTick = null;
      modal(
        '退出本轮练习？',
        `<p>已答题目和经验会保留。是否保存本轮位置，稍后继续？</p><div class="row">${btn('pause', '保存进度并退出', 'primary')}${btn('quit', '不保存本轮位置', 'danger')}${btn('cancelExit', '继续答题')}</div>`,
      );
    },
    cancelExit: () => {
      close();
      draw();
    },
    quit: () => {
      if (confirm('确认放弃本轮位置？')) {
        W.abandon(s);
        save();
        go('home');
      }
    },
    result: (v) => {
      resultIndex = +v;
      go('result');
    },
    again: () => repeat(false),
    retry: () => repeat(true),
    import: openImport,
    confirmImport,
    example: () => download('example.txt', W.sample),
    sample: () => {
      readVersion++;
      fileName = 'example.txt';
      $('paste').value = W.sample;
      preview();
    },
    export: () =>
      download(
        activeBook().name + '.txt',
        activeBook()
          .words.map((w) => w.word + '\t' + w.meaning)
          .join('\n'),
      ),
    newBook: () => {
      const name = prompt('新词库名称（最多 40 字）');
      if (name === null) return;
      const b = W.makeBook(bookName(name));
      if (!allowChange()) return;
      s.books.push(b);
      s.bookId = b.id;
      filter = W.defaultsFilter();
      redraw('词库已创建');
    },
    rename: () => {
      const b = activeBook(),
        name = prompt('重命名词库', b.name);
      if (name !== null && confirm('确认修改词库名称？')) {
        b.name = bookName(name, b.id);
        redraw('名称已保存');
      }
    },
    deleteBook: () => {
      if (
        !confirm('删除「' + activeBook().name + '」和其中所有词条？累计成绩仍保留。') ||
        !confirm('此操作不可撤销，确认删除词库？') ||
        !allowChange()
      )
        return;
      s.books = s.books.filter((b) => b.id !== s.bookId);
      if (!s.books.length) s.books.push(W.makeBook('我的词库'));
      s.bookId = s.books[0].id;
      filter = W.defaultsFilter();
      redraw('已删除词库');
    },
    edit,
    saveWord,
    deleteWord: (v) => {
      if (confirm('确认删除 ' + find(v).word + ' 及其当前学习记录？') && allowChange()) {
        W.removeWord(s, v);
        redraw('已删除词条');
      }
    },
    detail: (v) => {
      const w = find(v);
      if (w) modal(w.word, W.detail(s, w));
    },
    fav: (v) => {
      const w = find(v);
      w.isFavorite = !w.isFavorite;
      save();
      if (dialog.open) actions.detail(v);
      else draw();
    },
    turn: (v) => {
      filter.page += +v;
      updateList();
      $('list').scrollIntoView({ block: 'start' });
    },
    filterClear: () => {
      filter = W.defaultsFilter();
      draw();
    },
    wrongPractice: (v) => {
      const words = W.filtered(s, filter, true).filter(
        (w) => [true, w.wrongCount >= 2, w.mistake.time >= Date.now() - 604800000, W.due(w)][+v],
      );
      review(words);
    },
    clearMistakes: () => {
      if (
        confirm('清空本词库错题本及待重练队列？不删除历史、难度、累计错误和间隔安排。') &&
        allowChange()
      ) {
        activeBook().words.forEach((w) => (w.mistake = null));
        activeBook().pending = [];
        redraw('已清空错题本');
      }
    },
    simulate: (v) => {
      if (v === 'reset') initSim(sim.word.id);
      else W.updateWordRecord(sim.word, v === 'yes');
      draw();
    },
    experiment: () => {
      sim.n = +$('trials').value;
      sim.rows = W.experiment(sim.n);
      draw();
    },
    restore: () => $('jsonFile').click(),
    backup: () => download(`WordQuest-${W.day()}.json`, W.exportData(s)),
    raw: () => download('原始存档.json', loaded.raw),
    defaults: () => {
      if (confirm('恢复所有偏好默认值？学习记录不受影响。')) {
        s.settings = W.defaults();
        count = s.settings.count;
        redraw('已恢复默认设置');
      }
    },
    reset: () => {
      if (
        confirm('确认重置当前词库？保留单词与收藏，全局累计答题、历史快照和成就不会扣除。') &&
        allowChange()
      ) {
        W.resetBook(s);
        redraw('已重置当前词库');
      }
    },
    clear: () => {
      if (
        confirm('这将移除所有词库、记录、设置与成就，请先备份。') &&
        confirm('确定清除全部数据并重新载入内置词库？')
      ) {
        s = W.initial();
        blocked = false;
        loaded.raw = null;
        count = s.settings.count;
        seconds = 60;
        save();
        go('home');
      }
    },
  };
  function repeat(wrong) {
    const g = s.sessions[resultIndex],
      b = s.books.find((b) => b.id === g.bookId);
    if (!b) return toast('原词库已删除');
    if (!allowChange()) return;
    s.bookId = b.id;
    save();
    if (wrong) review(b.words.filter((w) => g.mistakes.some((x) => x.id === w.id)));
    else start(g.mode, g.ids, g.limit, g.seconds);
  }
  function invoke(el) {
    if (!el || el.disabled) return;
    try {
      const a = el.dataset.act;
      if (a === 'close' && page === 'quiz') actions.cancelExit();
      else actions[a](el.dataset.v);
    } catch (err) {
      toast(err.message);
    }
  }
  document.addEventListener('click', (ev) => invoke(ev.target.closest('[data-act]')));
  dialog.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    if (page === 'quiz') actions.cancelExit();
    else close();
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.id === 'query') {
      filter.query = el.value;
      filter.page = 1;
      updateList();
    }
    if (el.id === 'spelling') {
      s.session.q.draft = el.value;
    }
    if (el.id === 'paste') {
      fileName = '粘贴文本';
      readVersion++;
      clearTimeout(previewTimer);
      previewTimer = setTimeout(preview, 180);
    }
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target,
      k = el.id;
    try {
      if (el.closest('#prefs')) return updateSetting(el);
      if (el.type === 'file') {
        read(el.files[0], k === 'jsonFile');
        el.value = '';
        return;
      }
      if (k === 'count') count = +el.value;
      if (k === 'seconds') {
        seconds = +el.value;
        dateScore();
      }
      if (k === 'bookId') changeBook(el.value);
      if (k === 'method' || k === 'policy') preview();
      if (k === 'simWord') {
        initSim(el.value);
        draw();
      }
      if (k === 'trials') {
        sim.n = +el.value;
        sim.rows = null;
        draw();
      }
      if (el.closest('.filter') && k !== 'query') {
        filter[k] = el.type === 'checkbox' ? el.checked : el.value;
        filter.page = 1;
        updateList();
      }
    } catch (err) {
      toast(err.message);
    }
  });
  for (const kind of ['dragover', 'drop'])
    document.addEventListener(kind, (ev) => {
      if (!$('drop')) return;
      ev.preventDefault();
      if (kind === 'drop') read(ev.dataTransfer.files[0]);
    });
  document.addEventListener('keydown', (ev) => {
    if (ev.isComposing || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (ev.target.matches('g[data-act],rect[data-act],circle[data-act]') && ev.key === 'Enter') {
      invoke(ev.target);
      return;
    }
    if (page !== 'quiz' || dialog.open || !s.settings.keys) return;
    const q = s.session.q,
      key = ev.key.toLowerCase();
    if (key === 'enter') {
      ev.preventDefault();
      if (ev.repeat) return;
      if (q.result) advance();
      else if (q.type === 'spell') invoke(pageEl.querySelector('[data-act="submit"]'));
      return;
    }
    if (q.type === 'spell' || q.result || ev.repeat) return;
    const i = /^[1-4]$/.test(key) ? +key - 1 : 'abcd'.indexOf(key);
    if (i >= 0) invoke(pageEl.querySelectorAll('.answer')[i]);
  });
  function suspend() {
    if (page === 'quiz') {
      tick();
      lastTick = null;
      save();
    }
  }
  // 保持首页的到期数、问候语与跨日目标同步，不打断输入或模态框。
  setInterval(() => {
    if (!document.hidden && page === 'home' && !dialog.open && !pageEl.contains(document.activeElement))
      draw();
  }, 60000);
  window.addEventListener('pagehide', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else if (page === 'quiz' && !dialog.open) {
      lastTick = Date.now();
      if (W.expired(s.session, lastTick)) end();
    } else if (page === 'home') draw();
  });
  window.addEventListener('storage', (ev) => {
    if (ev.key === W.key && ev.newValue !== W.exportData(s)) {
      blocked = true;
      warning = '另一个标签页修改了存档，已暂停写入。请备份或刷新后继续。';
      warn();
    }
  });
  resumeOrHome();
  if (!warning && !s.user.totalAnswers && location.protocol === 'file:')
    toast('本地文件模式：已检测存储，建议定期导出 JSON。');
})(WQ);
