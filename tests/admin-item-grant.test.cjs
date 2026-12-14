'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const page = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const rules = readFileSync(join(__dirname, '..', 'rpg/model.js'), 'utf8');
function section(start, end) {
  const i = page.indexOf(start), j = page.indexOf(end, i);
  assert.ok(i >= 0 && j > i);
  return page.slice(i, j);
}

function form() {
  const fields = new Map(), requests = [], stored = new Map(), confirmations = [];
  function element(id) {
    if (!fields.has(id)) fields.set(id, {
      value: '', validity: { valid: true }, attrs: {}, get valueAsNumber() { return Number(this.value); },
      setAttribute(k,v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
      append() {}, replaceChildren() {}, addEventListener() {},
    });
    return fields.get(id);
  }
  let failNext = false;
  const context = vm.createContext({
    $: element, targetSelect: { value: 'member', selectedOptions: [{ textContent: '회원' }] },
    memberId: 'admin', canResetQuota: true, payingMember: false, loadingMembers: false,
    confirm: s => { confirmations.push(s); return true; },
    crypto: require('node:crypto').webcrypto, readStored: (_,k) => stored.get(k),
    writeStored: (_,k,v) => v === null ? stored.delete(k) : stored.set(k,v),
    gameApi: async (_,p) => { requests.push(p); if(failNext) { failNext=false; throw Error('network'); } },
    document: { createElement: () => ({}) }, setEpicItemText: () => ({}), renderEpicFields() {},
    refreshTreasureNews() {}, selectedEpicKey: () => 'knightv2_30_10_160_10_10',
  });
  vm.runInContext(rules + '\n' + section('function showGrantNews(', 'const boardScroller='), context);
  context.showGrantNews(true);
  function select(item, quantity) {
    element('grantItem').value = item;
    element('grantQuantity').value = String(quantity);
  }
  return { element, requests, confirmations, select, fail: () => { failNext=true; }, send: () => element('grantSubmit').onclick() };
}

test('one bulk grant includes the quantity and optional news and reuses a failed request ID', async () => {
  const f = form();
  f.select('rubyGem', 5);
  f.element('grantNewsMessage').value = '  이벤트 보상  ';
  f.fail();
  await f.send();
  await f.send();
  assert.equal(f.requests.length, 2);
  assert.equal(f.requests[0].requestId, f.requests[1].requestId);
  assert.equal(f.requests[1].quantity, 5);
  assert.equal(f.requests[1].newsMessage, '이벤트 보상');
  assert.equal(f.requests[1].publishNews, true);
  assert.match(f.confirmations[0], /5개/);
  f.select('rubyGem', 5);
  f.element('grantNewsMessage').value = '이벤트 보상';
  await f.send();
  assert.notEqual(f.requests[1].requestId, f.requests[2].requestId);
});

test('one silent epic grant uses the selected options for every copy and ignores a hidden comment', async () => {
  const f = form();
  f.select('epic:knight', 3);
  f.element('grantNewsMessage').value = '숨긴 멘트';
  f.element('grantNewsToggle').onclick();
  assert.equal(f.element('grantMessageField').hidden, true);
  await f.send();
  assert.equal(f.requests[0].item, 'knightv2_30_10_160_10_10');
  assert.equal(f.requests[0].quantity, 3);
  assert.equal(f.requests[0].publishNews, false);
  assert.equal(f.requests[0].newsMessage, null);
});

test('rod materials and moon scales remain grantable and never publish a treasure message',async()=>{
  for(const id of ['whiteHorn','rodScroll','moonScale']){
    const f=form();
    f.select(id,2);
    f.element('grantNewsMessage').value='previous treasure';
    await f.send();
    assert.equal(f.requests[0].item,id);
    assert.equal(f.requests[0].quantity,2);
    assert.equal(f.requests[0].publishNews,false);
    assert.equal(f.requests[0].newsMessage,null);
  }
});
test('an empty, zero or fractional quantity cannot submit an item grant', async () => {
  const f = form();
  for(const qty of ['',0,1.5]) { f.select('rubyGem',qty); await f.send(); }
  assert.equal(f.requests.length,0);
});
