'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../blackjack.js');

function score(cards) {
  const low = cards.reduce((s, r) => s + (r === 'A' ? 1 : Number(r) || 10), 0);
  const soft = cards.includes('A') && low <= 11;
  return { total: low + (soft ? 10 : 0), soft };
}

// Every permutation represents a physical deal. The first unseen card is
// the hole. Dealer draws start after however many cards the player took.
function* orders(cards) {
  if (!cards.length) yield [];
  for (const [i, card] of cards.entries()) {
    const rest = cards.slice();
    rest.splice(i, 1);
    for (const tail of orders(rest)) yield [card, ...tail];
  }
}

function settle(playerTotal, dealer, draws, h17) {
  if (playerTotal > 21) return -1;
  for (let i = 0; ; i++) {
    const { total, soft } = score(dealer);
    if (total > 21) return 1;
    if (total > 17 || (total === 17 && !(soft && h17))) return Math.sign(playerTotal - total);
    assert.ok(i < draws.length);
    dealer.push(draws[i]);
  }
}

function enumerate(player, up, cards, h17) {
  const node = () => ({ stand: 0, next: new Map() });
  const root = node();
  let deals = 0, eligible = 0;
  for (const [hole, ...draws] of orders(cards)) {
    deals++;
    if (score([up, hole]).total === 21) continue;
    eligible++;
    let choice = root;
    const hand = [...player];
    for (let i = 0; ; i++) {
      const { total } = score(hand);
      choice.stand += settle(total, [up, hole], draws.slice(i), h17);
      if (total >= 21) break;
      assert.ok(i < draws.length);
      const card = draws[i];
      hand.push(card);
      if (!choice.next.has(card)) choice.next.set(card, node());
      choice = choice.next.get(card);
    }
  }

  // Maximize only AFTER pooling identical visible draw histories. The
  // player cannot choose a different action for each hidden hole card.
  function hitSum(choice) {
    let sum = 0;
    for (const child of choice.next.values()) {
      sum += child.next.size ? Math.max(child.stand, hitSum(child)) : child.stand;
    }
    return sum;
  }
  let doubleSum = 0;
  for (const child of root.next.values()) doubleSum += 2 * child.stand;
  return {
    dealerNatural: (deals - eligible) / deals,
    actions: { stand: root.stand / eligible, hit: hitSum(root) / eligible, double: doubleSum / eligible }
  };
}

const cards = ['A', '2', '5', '6', '8', '10', 'K'];
for (const [player, dealer, h17, best] of [
  [['A', '7'], 'A', false, 'stand'],
  [['A', '7'], 'A', true, 'hit'],
  [['5', '6'], 'A', false, 'double'],
  [['10', '6'], '10', false, 'stand'],
  [['2', '5'], '10', false, 'hit'],
  [['10', '4'], '6', false, 'hit'],
  [['10', '4'], '6', true, 'stand']
]) {
  test(`5,040 deals: ${player.join('+')} vs ${dealer}, ${h17 ? 'H17' : 'S17'}`, () => {
    const seen = BJ.ranks.flatMap(rank => Array(4).fill(rank));
    for (const card of [...player, dealer, ...cards]) {
      assert.ok(seen.includes(card));
      seen.splice(seen.indexOf(card), 1);
    }
    const ref = enumerate(player, dealer, cards, h17);
    const result = BJ.solve({ decks: 1, player, dealer, seen, h17, double: true });
    assert.ok(Math.abs(ref.dealerNatural - result.dealerNatural) < 1e-12);
    for (const [action, ev] of Object.entries(ref.actions)) {
      assert.ok(Math.abs(result.actions[action] - ev) < 1e-12,
        `${action}: expected ${ev}, got ${result.actions[action]}`);
    }
    assert.equal(result.best, best);
  });
}
