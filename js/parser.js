((W) => {
  const clean = (s) => s.trim().replace(/\s+/gu, ' ').replace(/’/g, "'");
  const normalizeWord = (s) => clean(s).toLowerCase();
  const validEnglish = /^[a-z]+(?:['-][a-z]+)*(?: [a-z]+(?:['-][a-z]+)*)*$/i;
  const han = /\p{Script=Han}/u;
  const pos = /(?:^|\s)(?:(?:n|v|adj|adv|pron|prep|conj|num|art|interj|aux|vi|vt|det|modal|phr)\.?\s*)+$/i;
  function validatePair(word, meaning) {
    if (!validEnglish.test(word)) throw Error('缺少英文或英文格式不正确');
    if (!han.test(meaning)) throw Error('缺少中文释义');
    if (word.length > 100 || meaning.length > 300) throw Error('英文限 100 字符，释义限 300 字符');
  }
  function parseWordFile(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
    if (!lines.at(-1)) lines.pop();
    const records = [],
      errors = [],
      seen = new Set();
    let duplicates = 0;
    lines.forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith('#')) return;
      try {
        if (line.length > 1200) throw Error('行太长');
        const h = line.search(han);
        if (h < 0) throw Error('缺少中文释义');
        // 只在第一个汉字之前寻找分隔符，保留释义中的逗号、冒号等。
        const sep = /\s+-\s+|[,:，：\t]/.exec(line.slice(0, h));
        let at = sep ? sep.index : h;
        let word = clean(line.slice(0, at)),
          meaning = clean(line.slice(at + (sep ? sep[0].length : 0)));
        const tag = word.match(pos);
        if (tag && tag.index > 0) {
          meaning = clean(tag[0] + ' ' + meaning);
          word = word.slice(0, tag.index).trim();
        }
        validatePair(word, meaning);
        const key = normalizeWord(word);
        if (seen.has(key)) duplicates++;
        seen.add(key);
        records.push({ word, meaning, line: i + 1 });
      } catch (err) {
        errors.push({ line: i + 1, reason: err.message, raw: line.slice(0, 150) });
      }
    });
    return { total: lines.length, valid: seen.size, duplicates, records, errors };
  }
  function planImport(book, records, method, policy) {
    const old = new Map(book.words.map((w) => [normalizeWord(w.word), w]));
    const result = method === 'append' ? new Map(old) : new Map();
    let duplicates = 0,
      changed = 0;
    for (const { word, meaning } of records) {
      const key = normalizeWord(word),
        existing = result.get(key) || (method === 'replace' && old.get(key));
      if (existing) {
        duplicates++;
        let next = existing.meaning;
        if (policy === 'update') next = meaning;
        if (policy === 'merge' && next !== meaning)
          next = [...new Set((next + '；' + meaning).split('；'))].join('；');
        if (next.length > 300) throw Error(word + ' 合并后释义过长，请选择保留或更新');
        if (next !== existing.meaning) changed++;
        result.set(key, { ...existing, meaning: next });
      } else result.set(key, W.createWord(word, meaning, book.id));
    }
    return { words: [...result.values()], duplicates, changed };
  }
  Object.assign(W, { clean, normalizeWord, validatePair, parseWordFile, planImport });
})(WQ);
