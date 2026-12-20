'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// Run the shipped scripts and their actual handlers. The stub provides fields,
// buttons and controllable timers only. This does not test layout or rendering.
function boot() {
  const html = readFileSync(join(__dirname, '../../CasinoRoyal.html'), 'utf8');
  const body = html.slice(html.indexOf('<body>'), html.indexOf('<script>'));
  const noop = () => {};
  const element = () => ({
    style: { setProperty: noop }, classList: { toggle: noop }, clientWidth: 600,
    toggleAttribute: noop, removeAttribute: noop, addEventListener: noop,
    setAttribute(k, v) { this[k] = v; },
    showModal() { this.open = true; }, close() { this.open = false; },
    querySelector: () => ({}), click() { if (!this.disabled) this.onclick(); }
  });
  const el = Object.fromEntries([...body.matchAll(/\bid="([^"]+)"/g)].map(m => [m[1], element()]));
  const form = el.config.elements = Object.fromEntries(
    [...body.matchAll(/<select name="(\w+)"/g)].map(m => [m[1], {}]));
  const buttons = {};
  const document = {
    getElementById: id => el[id], addEventListener: noop,
    querySelectorAll(selector) {
      const key = selector.match(/^\[data-(\w+)\]$/)?.[1];
      if (!key) return [];
      const markup = key === 'rank' ? el.ranks.innerHTML : body;
      const matches = [...markup.matchAll(new RegExp('data-' + key + '="([^"]+)"', 'g'))];
      return buttons[key] ??= matches.map(([, value]) => ({ ...element(), dataset: { [key]: value } }));
    }
  };
  let tick, pending;
  const context = vm.createContext({
    document, window: { addEventListener: noop },
    setInterval: fn => tick = fn, clearInterval: () => tick = null,
    setTimeout: fn => pending = fn, clearTimeout: () => pending = null
  });
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(script, context);
  const press = (key, value) => buttons[key].find(b => b.dataset[key] === value).click();
  const enter = (...ranks) => ranks.forEach(rank => press('rank', rank));
  const apply = () => el.config.onsubmit({ currentTarget: el.config, preventDefault: noop });
  return { el, form, enter, apply, press, tick: () => tick(), simulate: () => pending() };
}

test('offline bundle / mock DOM: step, scrub, play and return to independent shoe', () => {
  const { el, enter, tick } = boot();
  assert.equal(el.demo['aria-pressed'], 'true');
  el.reset.click();
  assert.equal(el.prev.disabled, true);
  assert.equal(el.running.textContent, '+2');
  assert.equal(el.trueCount.textContent, '+0.34');
  assert.equal(el.decks.textContent, '5.94');
  el.next.click();
  assert.equal(el.running.textContent, '0');
  el.seek.oninput({ target: { value: '6' } });
  assert.equal(el.running.textContent, '−4');
  el.play.click();
  tick();
  assert.equal(Number(el.seek.value), 7);
  el.prev.click();
  el.manual.click();
  assert.equal(el.entry.hidden, false);
  assert.equal(Number(el.seen.textContent), 0);
  enter('K');
  el.demo.click();
  assert.equal(Number(el.seek.value), 6);
  assert.equal(el.running.textContent, '−4');
  el.manual.click();
  assert.equal(el.running.textContent, '−1');
});

test('offline bundle / mock DOM: action EV, pre-deal estimate, undo and reset', () => {
  const { el, enter, simulate } = boot();
  el.manual.click();
  simulate();
  assert.match(el.interval.textContent, /95% CI/);
  const before = el.edgeValue.textContent;
  enter('5', '6', '6');
  assert.equal(el.running.textContent, '+3');
  assert.match(el.decision.innerHTML, />Double down</);
  assert.match(el.chart.innerHTML, /\+0\.683/);
  enter('8');
  assert.match(el.decision.innerHTML, />Stand</);
  assert.doesNotMatch(el.chart.innerHTML, />Double</);
  assert.equal(el.edgeValue.textContent, before);
  el.finish.click();
  assert.equal(Number(el.seen.textContent), 4);
  assert.match(el.decision.innerHTML, /Waiting/);
  el.undo.click();
  assert.match(el.decision.innerHTML, />Stand</);
  el.undo.click();
  assert.match(el.decision.innerHTML, />Double down</);
  el.reset.click();
  assert.equal(el.confirm.open, true);
  el.clear.click();
  assert.equal(el.running.textContent, '0');
  assert.equal(el.undo.disabled, true);
  enter('10', '6', '10');
  assert.match(el.decision.innerHTML, />Hit</);
  assert.match(el.context.textContent, /no blackjack/);
});

test('offline bundle / mock DOM: changing payout, soft 17, doubling and shoe size', () => {
  const { el, form, enter, apply, press } = boot();
  el.manual.click();
  enter('5', '6', '6');
  press('open', 'rules');
  form.double.value = 'no';
  form.h17.value = 'hit';
  form.payout.value = '1.2';
  apply();
  assert.match(el.summary.innerHTML, /Hit on soft 17.*6:5/);
  assert.match(el.decision.innerHTML, />Hit</);
  assert.doesNotMatch(el.chart.innerHTML, />Double</);
  el.finish.click();
  enter('A', 'K', '7');
  assert.match(el.chart.innerHTML, /\+1\.200/);
  press('open', 'rules');
  form.decks.value = '1';
  form.decks.onchange();
  assert.equal(el.warning.hidden, false);
  apply();
  assert.equal(Number(el.seen.textContent), 0);
  assert.equal(el.decks.textContent, '1.00');
  assert.equal(el.undo.disabled, true);
});
