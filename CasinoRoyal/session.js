/* Observable card state. A snapshot contains past exposures and the active
 * hand only. No hole card or later draw is passed to the decision engine. */
(() => {
  'use strict';
  const { BJ } = globalThis;
  const fresh = () => ({ past: [], player: [], dealer: null, hand: 1, target: 'player' });
  const active = state => {
    const cards = state.player.slice();
    if (state.dealer) cards.splice(Math.min(cards.length, 1), 0, state.dealer);
    return cards;
  };
  const visible = state => [...state.past, ...active(state)];
  const ranks = list => list.map(card => card.rank);
  const inputs = (state, rules) => ({
    ...rules, seen: ranks(state.past), player: ranks(state.player), dealer: state.dealer?.rank
  });
  function tag(rank) {
    if (['A','10','J','Q','K'].includes(rank)) return -1;
    return Number(rank) < 7 ? 1 : 0;
  }
  // Suits are assigned for display only. Reserve no rank for a hidden hole.
  function decorator() {
    const times = {};
    return rank => {
      const n = times[rank] || 0;
      times[rank] = n + 1;
      return { rank, suit: [3,1,2,0][(BJ.ranks.indexOf(rank) + 3 * n) % 4] };
    };
  }
  function add(state, rank, decks) {
    if (!BJ.ranks.includes(rank)) throw new RangeError('Choose a valid card rank.');
    const target = state.target;
    // A dealer change replaces the upcard, it never counts two upcards.
    const cards = visible(target === 'dealer' ? { ...state, dealer: null } : state);
    const same = cards.filter(c => c.rank === rank);
    if (same.length >= 4 * decks) throw new RangeError('All ' + rank + ' cards are already visible.');
    if (target === 'player' && state.player.length >= 2 && BJ.hand(ranks(state.player)).total >= 21)
      throw new RangeError('Hand complete. Choose Next hand to keep the exposed cards.');
    const weight = s => same.filter(c => c.suit === s).length;
    const suit = [0,1,2,3].map(s => (s + BJ.ranks.indexOf(rank)) % 4).sort((a,b) => weight(a) - weight(b))[0];
    const card = { rank, suit };
    if (target === 'past') return { ...state, past: [...state.past, card] };
    if (target === 'dealer') return { ...state, dealer: card, target: 'player' };
    return { ...state, player: [...state.player, card],
             target: state.player.length >= 1 && !state.dealer ? 'dealer' : 'player' };
  }
  function advance(state) {
    return { ...fresh(), past: visible(state), hand: state.hand + 1 };
  }
  function replay(decks, seed) {
    const deck = BJ.shoe({decks,seed}).map(decorator());
    const frames = [];
    // One practice snapshot per opening decision. Complete each example
    // under a simple draw-to-17 policy, then expose every card for review.
    let at = 0;
    const value = cards => BJ.hand(ranks(cards));
    while (at < deck.length * 0.78 && at + 12 <= deck.length) {
      const past = deck.slice(0, at);
      const player = [deck[at++]];
      const dealer = [deck[at++]];
      player.push(deck[at++]);
      dealer.push(deck[at++]);
      if (value(dealer).natural) continue; // no decision after a positive peek
      frames.push({ past, player: player.slice(), dealer: dealer[0], hand: frames.length + 1 });
      if (value(player).natural) continue;
      while (value(player).total < 17 && at < deck.length) player.push(deck[at++]);
      if (value(player).bust) continue;
      while (value(dealer).total < 17 && at < deck.length) dealer.push(deck[at++]);
    }
    return frames;
  }
  globalThis.Table = {fresh, active, visible, ranks, inputs, tag, add, advance, replay};
})();
