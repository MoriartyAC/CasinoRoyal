'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const BJ = require('../blackjack.js');
require('../session.js');

test('one replay stop per visible starting hand, no hidden hole or future rank in decision input', () => {
  for (const decks of [1,2,4,6,8]) {
    const shoe = BJ.shoe({decks,seed:605});
    const frames = Table.replay(decks,605);
    assert.deepEqual(frames, Table.replay(decks,605));
    assert.ok(frames.length > 1);
    for (const [i, s] of frames.entries()) {
      const cards = Table.visible(s);
      const options = Table.inputs(s,{decks});
      const hole = shoe[cards.length];
      assert.deepEqual(Table.ranks(cards),shoe.slice(0,cards.length));
      assert.equal(cards.length,s.past.length+3);
      assert.equal(BJ.hand([s.dealer.rank,hole]).natural,false);
      assert.deepEqual(Object.keys(options).sort(),['dealer','decks','player','seen']);
      assert.deepEqual(options.seen,shoe.slice(0,cards.length-3));
      assert.deepEqual(options.player,[shoe[cards.length-3],shoe[cards.length-1]]);
      assert.equal(options.dealer,shoe[cards.length-2]);
      assert.equal(s.hand,i+1);
      if (i) assert.ok(s.past.length>=frames[i-1].past.length+4);
      const total = cards.reduce((n,c)=>n+Table.tag(c.rank),0);
      const count = BJ.count({decks,seen:Table.ranks(cards)});
      assert.equal(count.running,total);
      assert.equal(count.remaining,shoe.length-cards.length);
    }
  }
});

test('default example uses only the first 84 exposed ranks for action EV',()=>{
  const s = Table.replay(6,605)[13];
  const options = Table.inputs(s,{decks:6});
  assert.equal(options.seen.length,81);
  assert.equal(options.dealer,'6');
  assert.deepEqual(options.player,['7','4']);
  const c=BJ.count({seen:Table.ranks(Table.visible(s))});
  assert.equal(c.running,8);
  assert.equal(c.decksRemaining,228/52);
  assert.equal(c.trueCount,8*52/228);
  const decision=BJ.solve(options);
  assert.equal(decision.best,'double');
  assert.deepEqual(Object.values(decision.actions).map(v=>v.toFixed(3)),['-0.070','0.401','0.802']);
  assert.equal(BJ.predeal({seen:options.seen,seed:42,trials:250000}).ev,-0.00948);
});

test('replacing the dealer upcard, finishing a hand and clearing the shoe never double count',()=>{
  let s = Table.fresh();
  for (const rank of ['10','6','7']) s = Table.add(s,rank,1);
  assert.equal(s.target,'player');
  const original = s;
  s = Table.add({...s,target:'dealer'},'5',1);
  assert.equal(original.dealer.rank,'7');
  assert.deepEqual(Table.ranks(Table.visible(s)),['10','5','6']);
  s = Table.add(s,'4',1);
  assert.equal(BJ.hand(Table.ranks(s.player)).total,20);
  const next = Table.advance(s);
  assert.deepEqual(next.past,Table.visible(s));
  assert.equal(next.hand,2);
  assert.equal(next.dealer,null);
  assert.deepEqual(next.player,[]);
  const withHole = Table.add({...next,target:'past'},'J',1);
  assert.equal(withHole.past.length,5);
  assert.deepEqual(Table.ranks(withHole.past),['10','5','6','4','J']);
  assert.equal(BJ.count({decks:1,seen:Table.ranks(withHole.past)}).running,1);
  assert.equal(Table.visible(Table.fresh()).length,0);
});

test('an exhausted rank can be replaced in place, never added twice',()=>{
  let s={...Table.fresh(),target:'past'};
  for(let n=0;n<3;n++) s=Table.add(s,'A',1);
  s=Table.add({...s,target:'dealer'},'A',1);
  assert.throws(()=>Table.add(s,'A',1),/already visible/);
  assert.deepEqual(Table.add({...s,target:'dealer'},'A',1),s);
  s=Table.add({...s,target:'dealer'},'K',1);
  s=Table.add(s,'A',1);
  s=Table.add(s,'J',1);
  assert.throws(()=>Table.add(s,'5',1),/Hand complete/);
  assert.equal(BJ.solve(Table.inputs(s,{decks:1})).ev,1.5);
});
