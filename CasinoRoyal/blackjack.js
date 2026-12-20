/* CasinoRoyal • blackjack. Classic script, also loadable by Node. No dependencies. */
(function (root) {
  'use strict';
  const ranks = Object.freeze(['A','2','3','4','5','6','7','8','9','10','J','Q','K']);
  function requireThat(condition, message) {
    if (!condition) throw new RangeError(message);
  }
  function index(card) {
    const i = ranks.indexOf(String(card).toUpperCase());
    requireThat(i >= 0, 'Enter A, 2 through 10, J, Q or K.');
    return i;
  }
  function value(card) { return Math.min(index(card) + 1, 10); }
  function total(low, ace) { return low + (ace && low <= 11 ? 10 : 0); }
  function hand(cards) {
    let low = 0, ace = false;
    for (const c of cards) {
      const v = value(c);
      low += v;
      if (v === 1) ace = true;
    }
    const t = total(low, ace);
    return {total:t, soft:t > low, natural:cards.length === 2 && t === 21, bust:t > 21};
  }
  function pack(decks, exposed) {
    requireThat(Number.isInteger(decks) && decks >= 1 && decks <= 12, 'Choose 1 to 12 decks.');
    const byRank = ranks.map(() => 4 * decks);
    let running = 0;
    for (const c of exposed) {
      const i = index(c);
      requireThat(--byRank[i] >= 0, 'All copies of ' + ranks[i] + ' have already been seen.');
      running += i === 0 || i >= 9 ? -1 : i <= 5 ? 1 : 0;
    }
    // Ten-valued ranks merge only after validating the inventory per rank.
    const freq = [0,...byRank.slice(0,9),byRank.slice(9).reduce((s,x) => s+x, 0)];
    const remaining = 52*decks - exposed.length;
    return {freq, remaining, running, decksRemaining:remaining/52,
      trueCount:remaining ? running*52/remaining : null};
  }
  function count({decks=6, seen=[]}={}) {
    const {running, trueCount, remaining, decksRemaining} = pack(decks, seen);
    return {running, trueCount, remaining, decksRemaining};
  }
  function rng(seed) {
    requireThat(Number.isInteger(seed), 'The simulation seed must be an integer.');
    let state = seed >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shoe({decks=6, seed=42}={}) {
    pack(decks, []);
    const random = rng(seed);
    const cards = Array.from({length:52*decks}, (_,i) => ranks[i%13]);
    for (let i = cards.length-1; i>0; i--) {
      const j = Math.floor(random()*(i+1));
      [cards[i],cards[j]] = [cards[j],cards[i]];
    }
    return cards;
  }
  function checkPayout(payout) {
    requireThat(Number.isFinite(payout) && payout > 0, 'Choose a positive blackjack payout.');
  }
  function settle({player, dealer, payout=1.5, doubled=false}) {
    checkPayout(payout);
    const p = hand(player), d = hand(dealer);
    if (d.natural) return p.natural ? 0 : -1;
    if (p.natural) return payout;
    return (doubled ? 2 : 1) * compare(p.total,d.total);
  }
  function compare(p,d) {
    if (p>21) return -1;
    return d>21 || p>d ? 1 : p===d ? 0 : -1;
  }
  function requireReserve(freq, onTable) {
    // Before the dealer's last draw, player low sum <=21 and dealer low sum <=16
    // (hitting soft 17 has low sum 7). A combined low sum >=38 guarantees a draw.
    const sum = freq.reduce((s,n,v) => s+n*v, onTable);
    requireThat(sum >= 38, 'Too few cards to guarantee a complete hand. Reset the shoe.');
  }
  const forbidden = up => up === 1 ? 10 : up === 10 ? 1 : 0;
  const mustHit = (t,soft,h17) => t < 17 || (t === 17 && soft && h17);

  // Numeric mixed-radix keys for multiplicities of ranks drawn. Nonterminal
  // states consume at most 37 low points, so these keys cannot carry or collide.
  const stride = [0,1];
  for (let v=2; v<=10; v++) stride[v] = stride[v-1]*(Math.floor(37/(v-1))+1);

  function solve({decks=6, seen=[], player=[], dealer, h17=false, payout=1.5, double=true}={}) {
    requireThat(player.length>=2, 'Enter at least two player cards.');
    checkPayout(payout);
    const up = value(dealer);
    const info = hand(player);
    const {freq:f, remaining:n} = pack(decks, [...seen,...player,dealer]);
    const low = info.total - (info.soft ? 10 : 0);
    const excluded = forbidden(up);
    const allowed = n - f[excluded];
    requireThat(allowed > 0, 'No possible hole card after a negative peek. Reset the shoe.');
    const result = {...info, actions:{}, best:null, ev:0, dealerNatural:f[excluded]/n};
    if (info.natural || info.bust) {
      result.ev = info.bust ? -1 : payout;
      return result;
    }
    requireReserve(f, low+up);
    const playerMemo = new Map(), dealerMemo = new Map();

    // Once the player stands, sample the hole first, then normal dealer draws.
    // The stake here is always one. Double scales this whole payoff by two.
    function dealerEV(low, ace, left, code, target) {
      const t = total(low, ace);
      if (!mustHit(t,t>low,h17)) return compare(target,t);
      const key = ((code*32+low)*2+(ace?1:0))*6+(target-16);
      const cached = dealerMemo.get(key);
      if (cached !== undefined) return cached;
      let ev=0;
      for (let v=1; v<=10; v++) {
        const copies = f[v];
        if (!copies) continue;
        f[v]--;
        ev += copies*dealerEV(low+v,ace||v===1,left-1,code+stride[v],target);
        f[v]++;
      }
      ev /= left;
      dealerMemo.set(key,ev);
      return ev;
    }
    function standEV(t,left,eligible,code) {
      // Player totals below 17 all win only against a dealer bust.
      const target = Math.max(16,t);
      let ev=0;
      for (let v=1; v<=10; v++) {
        const copies = f[v];
        if (!copies || v===excluded) continue;
        f[v]--;
        ev += copies*dealerEV(up+v,up===1||v===1,left-1,code+stride[v],target);
        f[v]++;
      }
      return ev/eligible;
    }
    function play(low,ace,left,eligible,code) {
      const t = total(low,ace);
      if (t>21) return {stand:-1,ev:-1};
      const cached = playerMemo.get(code);
      if (cached) return cached;
      const stand = standEV(t,left,eligible,code);
      let ev=stand, best='stand';
      const choices = {stand};
      if (t<21) {
        let hit=0, forced=0;
        for (let v=1; v<=10; v++) {
          const copies=f[v];
          if (!copies) continue;
          // The hidden hole is uniform among eligible cards. Marginalize over
          // its unknown value without giving that information to the player.
          const canBeHole = v!==excluded ? 1 : 0;
          const p = copies*(1-canBeHole/eligible)/(left-1);
          if (!p) continue;
          f[v]--;
          const child = play(low+v,ace||v===1,left-1,eligible-canBeHole,code+stride[v]);
          f[v]++;
          hit += p*child.ev;
          forced += p*child.stand;
        }
        choices.hit=hit;
        if (hit>ev+1e-13) { ev=hit; best='hit'; }
        if (code===0 && player.length===2 && double) {
          choices.double=2*forced;
          if (choices.double>ev+1e-13) { ev=choices.double; best='double'; }
        }
      }
      if (code===0) Object.assign(result,{actions:choices,ev,best});
      const answer = {stand,ev};
      playerMemo.set(code,answer);
      return answer;
    }
    play(low,info.soft,n,allowed,0);
    return result;
  }

  // A fixed decision table for the separate pre-deal experiment. Optimize at
  // the starting frequencies with replacement, including negative-peek holes.
  // Actual simulated rounds below deal without replacement and do include naturals.
  const STAND=0, HIT=1, DOUBLE=2;
  function policy(freq, n, h17, double) {
    const table = new Uint8Array(11*2*44);
    for (let up=1; up<=10; up++) {
      const excluded=forbidden(up), eligible=n-freq[excluded];
      if (!freq[up] || !eligible) continue;
      const stand = new Float64Array(22);
      for (let target=4; target<=21; target++) {
        const memo = [];
        function dealerValue(low,ace) {
          const t=total(low,ace);
          if (!mustHit(t,t>low,h17)) return compare(target,t);
          const key = t + (t>low ? 22 : 0);
          if (memo[key] !== undefined) return memo[key];
          let sum=0;
          for (let v=1; v<=10; v++) {
            if (freq[v]) sum+=freq[v]*dealerValue(low+v,ace||v===1);
          }
          return memo[key]=sum/n;
        }
        for (let v=1; v<=10; v++) {
          if (v!==excluded && freq[v]) {
            stand[target]+=freq[v]*dealerValue(up+v,up===1||v===1)/eligible;
          }
        }
      }
      const memo = [];
      function playerValue(low,ace) {
        const t=total(low,ace);
        if (t>21) return -1;
        if (t===21) return stand[21];
        const key=t + (t>low ? 22 : 0);
        if (memo[key] !== undefined) return memo[key];
        let hit=0,forced=0;
        for (let v=1; v<=10; v++) {
          if (!freq[v]) continue;
          const next=total(low+v,ace||v===1);
          hit += freq[v]*playerValue(low+v,ace||v===1)/n;
          forced += freq[v]*(next>21 ? -1 : stand[next])/n;
        }
        const action=hit>stand[t] ? HIT : STAND;
        const best=Math.max(hit,stand[t]);
        table[up*88+key] = action;
        table[up*88+44+key] = double && 2*forced>best ? DOUBLE : action;
        return memo[key]=best;
      }
      for (let low=4; low<=20; low++) playerValue(low,false);
      for (let low=2; low<=10; low++) playerValue(low,true);
    }
    return table;
  }

  function predeal({decks=6, seen=[], h17=false, payout=1.5, double=true, seed=42, trials=100000}={}) {
    requireThat(Number.isInteger(trials) && trials>=2, 'Set at least two simulation trials.');
    checkPayout(payout);
    const {freq,remaining:n}=pack(decks,seen);
    requireReserve(freq,0);
    const random=rng(seed);
    const table=policy(freq,n,h17,double);
    let left, sum=0, sumSquares=0;
    function draw() {
      let k=Math.floor(random()*left--);
      let v=1;
      while (k>=freq[v]) k-=freq[v++];
      freq[v]--;
      return v;
    }
    function round() {
      const first=draw(), up=draw(), second=draw(), hole=draw();
      let low=first+second, ace=first===1||second===1;
      let dLow=up+hole, dAce=up===1||hole===1;
      let t=total(low,ace), d=total(dLow,dAce);
      if (d===21) return t===21 ? 0 : -1;
      if (t===21) return payout;
      let firstChoice=44, stake=1;
      while (t<21) {
        const action=table[up*88+firstChoice+t+(t>low ? 22 : 0)];
        if (action===STAND) break;
        const v=draw();
        low+=v; ace=ace||v===1; t=total(low,ace);
        firstChoice=0;
        if (action===DOUBLE) { stake=2; break; }
      }
      if (t>21) return -stake;
      while (mustHit(d,d>dLow,h17)) {
        const v=draw();
        dLow+=v; dAce=dAce||v===1; d=total(dLow,dAce);
      }
      return stake*compare(t,d);
    }
    const initial=freq.slice();
    for (let i=0; i<trials; i++) {
      left=n;
      const payoff=round();
      sum+=payoff; sumSquares+=payoff*payoff;
      for (let v=1; v<=10; v++) freq[v]=initial[v];
    }
    const ev=sum/trials;
    const se=Math.sqrt(Math.max(0,sumSquares-sum*ev)/(trials*(trials-1)));
    return {ev,se,lo:ev-1.96*se,hi:ev+1.96*se,trials,seed};
  }
  const api=Object.freeze({ranks, hand, count, settle, shoe, solve, predeal});
  root.BJ=api;
  if (typeof module!=='undefined' && module.exports) module.exports=api;
})(globalThis);
