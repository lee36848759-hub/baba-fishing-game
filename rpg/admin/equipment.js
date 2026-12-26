// Read-only. The account being inspected need not be the one currently playing.
function renderAdminEquipment(container, data, {RPG, BABA} = {}) {
  if (!container?.replaceChildren) return;
  const doc = container.ownerDocument || document;
  function el(tag, cls, text) {
    const node = doc.createElement(tag);
    node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  const root = el('div', 'adminGear');
  container.replaceChildren(root);
  const {hero, equipped, inventory} = data || {};
  if (!RPG?.goods || !BABA || !hero || !equipped || typeof equipped !== 'object') {
    root.append(el('p', 'ae-note', '장비 정보를 불러올 수 없습니다.'));
    return;
  }

  const types = {rod:'로드', reel:'릴', jig:'지그', hat:'모자', shirt:'상의', pants:'하의', boots:'신발', acc:'장신구', part:'보석 · 재료', scrap:'녹슨 장비'};
  const material = type => type === 'part' || type === 'scrap';
  const starters = {
    starterRod: {type:'rod', name:'막대기 낚싯대', style:'S'},
    starterReel: {type:'reel', name:'장난감 릴', style:'S'}
  };
  const heroName = key => RPG.heroes?.[key]?.[0] || String(key);
  const label = type => types[type] || '기타';
  const item = id => typeof id !== 'string' ? null : Object.hasOwn(starters, id) ? starters[id] :
    Object.hasOwn(RPG.goods, id) ? RPG.goods[id] : null;
  const amount = n => n.toLocaleString('ko-KR') + '개';
  const condition = hp => Number.isFinite(hp) ? RPG.scaledWear(Math.max(0, Math.min(100, hp))) : 100;
  const countBy = values => {
    const counts = new Map();
    for (const v of values) counts.set(v, (counts.get(v) || 0) + 1);
    return [...counts].map(([v, n]) => v + (n > 1 ? ' ×' + n : '')).join(', ');
  };
  function effect(id, gear) {
    if (!gear) return '등록되지 않은 장비입니다.';
    try { return BABA.gearEffect(id) || gear.effect || '추가 효과 없음'; }
    catch { return gear.effect || '상세 효과를 확인할 수 없습니다.'; }
  }
  function art(id, gear) {
    const frame = el('span', 'ae-art');
    frame.setAttribute('aria-hidden', 'true');
    // Basic gear can be inspected before its illustrated cabin has ever opened.
    const fallback = el('span', 'ae-placeholder', label(gear?.type));
    if (id === 'starterRod' || id === 'starterReel') {
      fallback.classList.add(id === 'starterRod' ? 'ae-rod' : 'ae-reel');
      fallback.textContent = '';
    }
    frame.append(fallback);
    let src;
    try {
      src = BABA.shopImage(id) || (id === 'starterReel' ? BABA.assets?.toyS?.src : null);
    } catch { return frame; }
    if (typeof src !== 'string' || !src) return frame;
    const img = el('img', 'ae-img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.onload = () => img.naturalWidth > 1 ? fallback.remove() : img.remove();
    img.onerror = () => img.remove();
    img.src = src;
    frame.append(img);
    return frame;
  }
  function title(id, gear) {
    const node = el('strong', 'ae-name', gear?.name || '알 수 없는 장비');
    if (gear && typeof setEpicItemText === 'function') setEpicItemText(node, gear.name, gear);
    return node;
  }
  function card(id, type, slot, {hp, stock} = {}) {
    if (!id) {
      const empty = el('div', 'ae-empty');
      empty.append(el('span', '', slot), el('span', '', '미장착'));
      return empty;
    }
    const gear = stock?.gear || item(id);
    const details = el('details', 'ae-card');
    const summary = el('summary', 'ae-summary');
    const info = el('span', 'ae-info');
    const style = gear?.style === 'E' ? '전동 세트' : gear?.set ? '푸른 지팡이 세트' : gear?.style === 'S' ? '스피닝' : '';
    const meta = [slot, style, gear?.level ? 'Lv.' + gear.level : ''].filter(Boolean);
    info.append(el('span', 'ae-meta', meta.join(' · ')), title(id, gear));
    if (hp != null) {
      const line = el('span', 'ae-condition', '내구도 ' + hp + '/100');
      const bar = el('span', 'ae-bar');
      bar.setAttribute('aria-hidden', 'true');
      const fill = el('span', hp < 50 ? 'ae-low' : '');
      fill.style.width = hp + '%';
      bar.append(fill);
      line.append(bar);
      info.append(line);
      if (hp < 50) {
        const rate = type === 'rod' ? RPG.rodPerformance(equipped) : RPG.reelPerformance(equipped);
        info.append(el('span', 'ae-worn', hp ? '성능 ' + Number((rate * 100).toFixed(1)) + '%' : '수리 필요'));
      }
    }
    if (stock) {
      info.append(el('span', 'ae-count', '보유 ' + amount(stock.qty) + (material(type) ? '' : ' · 미장착 ' + amount(stock.free))));
      if (stock.worn) info.append(el('span', 'ae-worn', '착용 중 · ' + stock.worn));
      if (stock.free && (type === 'rod' || type === 'reel')) {
        const wear = stock.wear.slice(0, stock.free).map(condition).filter(value => value < 100);
        const full = stock.free - wear.length;
        const values = [full ? '100' + (full > 1 ? ' ×' + full : '') : '', countBy(wear)].filter(Boolean);
        info.append(el('span', 'ae-worn', '미장착 내구도 · ' + values.join(', ')));
      }
    }
    summary.append(art(id, gear), info);
    const detail = el('div', 'ae-options');
    let options = stock?.effect || effect(id, gear);
    if (gear?.lab) {
      const grade = gear.grade ? '최초 ' + gear.grade + '등급 유지' : '';
      detail.append(el('div', 'ae-boost', ['연구소 강화 +20%', grade].filter(Boolean).join(' · ')));
      if (grade && options.startsWith(grade + ' · ')) options = options.slice(grade.length + 3);
    }
    detail.append(el('div', '', options));
    if (gear?.baseId) {
      const base = item(gear.baseId);
      if (base) detail.append(el('div', 'ae-base', '강화 전 · ' + effect(gear.baseId, base)));
    }
    if (!gear) detail.append(el('div', 'ae-base', id));
    details.append(summary, detail);
    return details;
  }

  const heading = el('div', 'ae-head');
  heading.append(el('h3', '', heroName(hero) + '의 장착 장비'), el('span', '', '선택하면 옵션 표시'));
  const worn = el('div', 'ae-grid');
  const paired = !item(equipped.rod)?.set && !item(equipped.reel)?.set;
  const expanded = 'hat' in equipped || 'boots' in equipped;
  const clothes = expanded ? ['hat', 'shirt', 'pants', 'boots'] : ['shirt', 'pants'];
  for (const type of ['rod', 'reel', 'jig', ...clothes]) {
    const tackle = type === 'rod' || type === 'reel';
    const starter = type === 'rod' ? 'starterRod' : 'starterReel';
    const id = equipped[type] || (tackle && paired ? starter : null);
    const hp = tackle && id ? condition(equipped.condition?.[type]) : null;
    worn.append(card(id, type, label(type), {hp}));
  }
  for (let i = 0; i < 4; i++) {
    worn.append(card(equipped.slots?.[i], 'acc', '장신구 ' + (i + 1)));
  }
  const used = equipped.labUpgrade;
  const history = used ? '사용 완료 · ' + (item(used)?.name || used) : '미사용';
  root.append(heading, worn, el('div', 'ae-history', '연구소 강화 이력 · ' + history));

  const wing = RPG.wings?.[equipped.wing];
  if (wing) root.append(el('div','ae-history','날개 · '+wing.name+' · '+wing.effect));
  const owned = el('div', 'ae-stock');
  const stockHead = el('div', 'ae-head');
  stockHead.append(el('h3', '', '계정 공용 보관함'));
  owned.append(stockHead);
  root.append(owned);
  if (!Array.isArray(inventory)) {
    owned.append(el('p', 'ae-note', '보관함 정보를 불러올 수 없습니다.'));
    return;
  }
  const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const entries = [];
  let total = 0;
  for (const row of inventory) {
    if (typeof row?.id !== 'string' || !Number.isSafeInteger(row.qty) || row.qty < 1) continue;
    const {id, qty} = row, gear = item(id);
    const type = Object.hasOwn(types, gear?.type) ? gear.type : 'other';
    const wearers = Array.isArray(row.wearers) ? row.wearers : [];
    const worn = countBy(wearers.map(heroName));
    const free = Math.max(0, qty - wearers.length);
    const wear = Array.isArray(row.wear) ? row.wear : [];
    const detail = effect(id, gear);
    const search = normalize([label(type), gear?.name, gear?.grade && '에픽', detail, worn, id].join(' '));
    entries.push({id, type, qty, gear, free, worn, wear, effect:detail, search});
    total += qty;
  }
  stockHead.append(el('span', '', '총 ' + amount(total)));
  if (!entries.length) {
    owned.append(el('p', 'ae-note', '공용 보관함에 아이템이 없습니다.'));
    return;
  }
  const input = el('input', 'ae-search');
  input.type = 'search';
  input.placeholder = '아이템명, 옵션, 착용자 검색';
  input.setAttribute('aria-label', '공용 보관함 아이템 검색');
  input.autocomplete = 'off';
  const groups = el('div', 'ae-groups');
  const result = el('p', 'ae-note');
  result.setAttribute('role', 'status');
  owned.append(input, result, groups);
  const open = new Set();
  function renderStock() {
    const query = normalize(input.value);
    groups.replaceChildren();
    let matches = 0;
    for (const type of [...Object.keys(types), 'other']) {
      const rows = entries.filter(row => row.type === type && row.search.includes(query));
      if (!rows.length) continue;
      const qty = rows.reduce((sum, row) => sum + row.qty, 0);
      const free = rows.reduce((sum, row) => sum + row.free, 0);
      matches += qty;
      const group = el('details', 'ae-group'), head = el('summary', 'ae-group-head');
      head.append(el('strong', '', label(type)), el('span', '', amount(qty) + (material(type) ? '' : ' · 미장착 ' + amount(free))));
      const list = el('div', 'ae-grid');
      group.append(head, list);
      function populate() {
        if (list.childElementCount) return;
        for (const stock of rows) list.append(card(stock.id, type, label(type), {stock}));
      }
      group.open = Boolean(query) || open.has(type);
      if (group.open) populate();
      group.ontoggle = () => {
        if (!groups.contains(group)) return;
        if (group.open) populate();
        if (!query) group.open ? open.add(type) : open.delete(type);
      };
      groups.append(group);
    }
    result.textContent = !query ? '' : matches ? '검색 결과 ' + amount(matches) : '검색 결과가 없습니다.';
  }
  input.oninput = renderStock;
  renderStock();
}
