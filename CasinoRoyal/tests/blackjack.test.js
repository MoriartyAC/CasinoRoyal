'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const BJ = require('../blackjack.js');

function near(actual,expected,tolerance=1e-12) {
  assert.ok(Math.abs(actual-expected)<=tolerance,
    'got ' + actual + ', expected ' + expected + ' ± ' + tolerance);
}

function removeAllBut(remaining) {
  const deck=BJ.shoe({decks:1});
  for (const c of remaining) {
    assert.ok(deck.includes(c));
    deck.splice(deck.indexOf(c),1);
  }
  return deck;
}

test('seeded shoe contains exactly 4 copies of each rank per deck', () => {
  const a=BJ.shoe({decks:2,seed:73});
  assert.deepEqual(a,BJ.shoe({decks:2,seed:73}));
  assert.notDeepEqual(a,BJ.shoe({decks:2,seed:74}));
  assert.equal(a.length,104);
  for (const rank of BJ.ranks) assert.equal(a.filter(c=>c===rank).length,8);
  assert.deepEqual(BJ.count({decks:2,seen:a}),
    {running:0,remaining:0,decksRemaining:0,trueCount:null});
});

test('Hi-Lo includes all visible cards, supports undo and resets with an empty log', () => {
  const seen=['2','3','4','5','6','7','8','9','A','K'];
  const count=BJ.count({decks:2,seen});
  assert.equal(count.running,3);
  assert.equal(count.remaining,94);
  near(count.decksRemaining,94/52);
  near(count.trueCount,3*52/94);
  assert.equal(BJ.count({decks:2,seen:seen.slice(0,-1)}).running,4);
  assert.equal(BJ.count({decks:2,seen:['10','J','Q','K','A']}).running,-5);
  assert.deepEqual(BJ.count({decks:2,seen:[]}),
    {running:0,trueCount:0,remaining:104,decksRemaining:2});
});

test('invalid cards, unavailable ranks, impossible peek and inadequate reserve are rejected', () => {
  assert.throws(()=>BJ.count({seen:['1']}),RangeError);
  assert.throws(()=>BJ.count({decks:1,seen:Array(5).fill('J')}),RangeError);
  assert.throws(()=>BJ.solve({decks:1,seen:Array(4).fill('K'),player:['3','K'],dealer:'7'}),RangeError);
  const seen=removeAllBut(['A','7','9','10','J','Q','K']);
  assert.throws(()=>BJ.solve({decks:1,seen,player:['7','9'],dealer:'A'}),/hole/);
  assert.throws(()=>BJ.predeal({decks:1,seen:removeAllBut(['2','3','4','5'])}),/Too few/);
});

test('soft aces demote as needed, and only two-card 21 is natural', () => {
  assert.deepEqual(BJ.hand(['A','A','5']), {total:17,soft:true,natural:false,bust:false});
  assert.deepEqual(BJ.hand(['A','A','5','9']), {total:16,soft:false,natural:false,bust:false});
  assert.equal(BJ.hand(['A','A','9']).natural,false);
  assert.equal(BJ.hand(['A','J']).natural,true);
  assert.equal(BJ.hand(['A','K','3','9']).bust,true);
});

test('settlement includes pushes, simultaneous naturals, ordinary 21 and doubled stakes', () => {
  assert.equal(BJ.settle({player:['J','9'],dealer:['Q','9']}),0);
  assert.equal(BJ.settle({player:['A','K'],dealer:['J','A']}),0);
  assert.equal(BJ.settle({player:['A','K'],dealer:['7','7','7']}),1.5);
  assert.equal(BJ.settle({player:['7','7','7'],dealer:['A','10']}),-1);
  assert.equal(BJ.settle({player:['A','K'],dealer:['Q','7'],payout:1.2}),1.2);
  assert.equal(BJ.settle({player:['5','6','K'],dealer:['J','J'],doubled:true}),2);
  assert.equal(BJ.settle({player:['6','6','K'],dealer:['J','7'],doubled:true}),-2);
});

test('post-peek natural pays the selected payout and bust is terminal', () => {
  const p=BJ.solve({decks:1,player:['A','10'],dealer:'A',payout:1.2});
  near(p.dealerNatural,15/49);
  assert.equal(p.ev,1.2);
  assert.equal(p.best,null);
  assert.deepEqual(p.actions,{});
  const bust=BJ.solve({player:['K','9','8'],dealer:'2'});
  assert.equal(bust.ev,-1);
  assert.deepEqual(bust.actions,{});
});

test('known six-deck decisions include low totals, hard 16 and a rule-dependent 11 vs ace', () => {
  for (const [player,dealer,h17,best] of [
    [['2','2'],'2',true,'hit'],
    [['A','A'],'2',false,'hit'],  // no split
    [['10','6'],'6',false,'stand'],
    [['10','6'],'K',false,'hit'],
    [['5','6'],'6',false,'double'],
    [['5','6'],'A',false,'hit'],
    [['5','6'],'A',true,'double'],
    [['A','7'],'2',false,'stand'],
    [['A','7'],'2',true,'double'],
  ]) {
    const result=BJ.solve({player,dealer,h17});
    assert.equal(result.best,best);
    near(result.ev,Math.max(...Object.values(result.actions)));
  }
});

test('double is limited to the first choice, and never doubles subsequent hits', () => {
  const p=BJ.solve({player:['5','6'],dealer:'6'});
  const disabled=BJ.solve({player:['5','6'],dealer:'6',double:false});
  assert.equal(disabled.best,'hit');
  assert.equal(disabled.actions.double,undefined);
  assert.equal(disabled.actions.hit,p.actions.hit);
  assert.equal(BJ.solve({player:['2','3','6'],dealer:'6'}).actions.double,undefined);
  assert.deepEqual(Object.keys(BJ.solve({player:['2','9','J'],dealer:'4'}).actions),['stand']);
});

test('same count and decks remaining can produce different finite-composition EVs', () => {
  const base={decks:1,player:['10','6'],dealer:'10'};
  const a=BJ.solve({...base,seen:['5']});
  const b=BJ.solve({...base,seen:['2']});
  assert.deepEqual(BJ.count({decks:1,seen:['5']}),BJ.count({decks:1,seen:['2']}));
  assert.ok(Math.abs(a.actions.hit-b.actions.hit)>0.001);
});

test('seeded pre-deal estimate matches a shoe of one ace and four tens', () => {
  // Ace dealt to player (2/5): natural. Dealer (2/5): loss. Undealt (1/5): push.
  const options={decks:1,seen:removeAllBut(['A','10','J','Q','K']),seed:115,trials:60000};
  const p=BJ.predeal(options);
  assert.deepEqual(p,BJ.predeal(options));
  near(p.ev,0.2,4*p.se);
  near(p.se,Math.sqrt((0.4*1.5**2+0.4-0.2**2)/p.trials),0.00005);
  near(p.lo,p.ev-1.96*p.se);
  near(p.hi,p.ev+1.96*p.se);
  const allTens=BJ.predeal({decks:1,seen:removeAllBut(['10','J','Q','K']),trials:1000});
  assert.equal(allTens.ev,0);
  assert.equal(allTens.se,0);
});

test('simulated 3:2 to 6:5 cost agrees with exact probability of a winning natural', () => {
  // Same draws for both runs. The only discrepancy is 0.3 per winning natural.
  const opts={decks:6,seed:22,trials:100000};
  const diff=BJ.predeal(opts).ev - BJ.predeal({...opts,payout:1.2}).ev;
  const winProb=(2*24*96/(312*311)) * (1-2*23*95/(310*309));
  near(diff,0.3*winProb,4*0.3*Math.sqrt(winProb*(1-winProb)/opts.trials));
});
