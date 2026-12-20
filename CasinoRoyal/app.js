(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const {icon, card, back, symbols} = Art;
  const {visible, ranks, inputs, tag} = Table;
  const names = {hit:'Hit',stand:'Stand',double:'Double down'};
  const trials = 250000;
  const demoSeed = 605;
  let rules = {decks:6,h17:false,payout:1.5,double:true};
  let frames = Table.replay(rules.decks,demoSeed);
  let index = Math.min(13,frames.length-1);
  let manual = Table.fresh(), mode = 'demo', undo = [];
  let playTimer, messageTimer, simTimer, simKey = '';
  const cache = new Map();
  const state = () => mode==='demo' ? frames[index] : manual;
  const pressed = (el,value) => el.setAttribute('aria-pressed',String(value));
  const money = () => rules.payout===1.5 ? '3:2' : '6:5';
  const signed = (v,d=0) => {
    if (v==null) return '—';
    const s=Math.abs(v).toFixed(d);
    return (Number(s) ? (v>0?'+':'−'):'')+s;
  };
  const tint = v => v>0?'pos':v<0?'neg':'';
  const pct = v => signed(v*100,2)+'%';
  const write = (id,s,cls='') => {$(id).textContent=s; $(id).className=cls;};
  function toast(text) {
    clearTimeout(messageTimer);
    $('message').textContent=text;
    $('message').hidden=false;
    messageTimer=setTimeout(()=>{ $('message').hidden=true; },3200);
  }
  function spark(cards,rc) {
    let y=0;
    const values=[0,...cards.map(c=>y+=tag(c.rank))];
    const lo=Math.min(-1,...values), hi=Math.max(1,...values);
    const line=values.map((v,i)=>((i*116)/(values.length-1||1)).toFixed(1)+','+(39-35*(v-lo)/(hi-lo)).toFixed(1));
    if (line.length===1) line.push('116,21.5');
    const color=rc<0?'#f4827d':'#5ddaa9';
    return `<svg viewBox="-2 0 124 44" role="img" aria-label="Running count from zero to ${rc}" preserveAspectRatio="none">
      <defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".25"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      <polygon points="0,44 ${line.join(' ')} 116,44" fill="url(#fade)"/>
      <polyline points="${line.join(' ')}" fill="none" stroke="${color}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="116" cy="${line.at(-1).split(',')[1]}" r="2.75" fill="${color}"/></svg>`;
  }
  function counts(cards) {
    const decks=rules.decks;
    const c=BJ.count({decks,seen:ranks(cards)});
    write('running',signed(c.running),tint(c.running));
    write('trueCount',signed(c.trueCount,2),tint(c.trueCount));
    $('spark').innerHTML=spark(cards,c.running);
    $('decks').textContent=c.decksRemaining.toFixed(2);
    $('totalDecks').textContent='/ '+decks;
    $('seen').textContent=cards.length;
    $('size').textContent='/ '+(decks*52);
    $('meter').innerHTML=Array.from({length:14},(_,i)=>'<i class="'+(i<Math.round(14*cards.length/(52*decks))?'on':'')+'"></i>').join('');
  }
  function seat(id,title,cards,score,isDealer) {
    const node=$(id), interactive=mode==='manual';
    const selected=interactive && manual.target===(isDealer?'dealer':'player');
    node.classList.toggle('selected',selected);
    if (interactive) {
      node.setAttribute('role','button');
      node.setAttribute('aria-label','Select '+title+' cards. '+(ranks(cards).join(', ')||'Empty'));
      node.tabIndex=0;
    } else {
      node.removeAttribute('role');
      node.removeAttribute('aria-label');
      node.removeAttribute('tabindex');
    }
    const n=Math.max(cards.length,2);
    const gap=n===2?(isDealer ? .88 : .83):Math.min(.69,2.45/(n-1));
    const markup=cards.map((c,i)=>{
      const offset=(i-(n-1)/2);
      const rotation=isDealer?0:offset*11/(n-1);
      const lift=isDealer?0:Math.abs(offset)*5/(n-1);
      return card(c).replace('class="card"','class="card" style="--angle:'+rotation+'deg;--lift:'+lift+'%"');
    });
    const ghost='<span class="ghost">+</span>';
    if (isDealer) {
      if (!cards.length) markup.push(ghost);
      markup.push(back());
    } else while (markup.length<2) markup.push(ghost);
    node.innerHTML='<div class="hand-cards" style="--space:calc(var(--card) * '+gap+')">'+
      markup.join('')+'<span class="seat-title">'+title+'</span><span class="score">'+score+'</span></div>';
  }
  function renderTable(s) {
    $('handLabel').textContent='Hand '+String(s.hand).padStart(2,'0');
    $('reset').innerHTML=icon('restart')+'<span>'+(mode==='demo'?'Restart':'Reset shoe')+'</span>';
    $('reset').title=mode==='demo'?'Restart demo':'Reset manual shoe';
    const h=BJ.hand(ranks(s.player));
    seat('dealerHand','Dealer',s.dealer?[s.dealer]:[],s.dealer?.rank||'–',true);
    seat('playerHand','Player',s.player,h.natural?'BJ':s.player.length?h.total:'–',false);
  }
  function renderEV(s) {
    const decision=$('decision'),chart=$('chart'),context=$('context');
    const simple=(label,title,description,note)=>{
      decision.innerHTML='<div class="decision neutral"><span class="act-icon">'+icon('cards')+'</span><div><small>'+label+'</small><strong>'+title+'</strong></div></div>';
      chart.innerHTML='<div class="empty-chart">'+description+'</div>';
      context.textContent=note;
    };
    if (!s.dealer || s.player.length<2) {
      const need=s.player.length<2?(s.player.length?'One more player card':'Two player cards'):'Dealer upcard';
      simple('Waiting for a hand',need,'Enter your cards and the dealer’s upcard to compare the expected net return of each available action.','US peek assumed against an ace or ten. No splits, surrender or insurance.');
      return;
    }
    let result;
    try { result=BJ.solve(inputs(s,rules)); }
    catch (e) {simple('Decision unavailable','Check the shoe',e.message,'Counts still include every entered rank.');return;}
    const vs=s.dealer.rank, peek=['A','10','J','Q','K'].includes(vs);
    const condition=peek?'Assumes the dealer checked and has no blackjack.':'Draws use the remaining ranks without replacement.';
    if (result.best===null) {
      simple('Hand complete',result.natural?'Blackjack':'Bust','<b>'+signed(result.ev,3)+' units</b> · '+(result.natural?'A two-card natural pays '+money()+'.':'The player total exceeds 21.'),condition);
      return;
    }
    const sorted=Object.entries(result.actions).sort((a,b)=>b[1]-a[1]);
    const label=(result.soft?'Soft ':'Hard ')+result.total+' vs '+vs;
    const best=result.best;
    const tied=sorted.filter(([,v])=>Math.abs(v-result.ev)<1e-12);
    const title=tied.length>1?tied.map(([a])=>names[a]).join(' / '):names[best];
    decision.innerHTML=`<div class="decision"><span class="act-icon">${icon(best)}</span><div><small>${sorted.length===1?'Only action':tied.length>1?'Equal EV':'Best action'}</small><strong>${title}</strong></div><span>${label}</span></div>`;
    const positive=Math.max(0,...Object.values(result.actions));
    const negative=-Math.min(0,...Object.values(result.actions));
    const span=(positive+negative)||1;
    const zero=negative/span*100;
    chart.innerHTML=sorted.map(([a,v])=>{
      const x=100*v/span;
      const win=tied.some(([k])=>k===a);
      return `<div class="bar-row ${win?'top-action':''}"><span class="name">${a==='double'?'Double':names[a]}</span>
        <span class="axis" style="--zero:${zero}%"><i class="${v<0?'loss ':''}${win?'best':''}" style="left:${Math.min(zero,zero+x)}%;width:${Math.abs(x)}%"></i></span>
        <strong class="${v<0?'neg':win?'pos':''}">${signed(v,3)}</strong></div>`;
    }).join('');
    const extra=s.player.length>2?'Double only on the first two cards.':!rules.double?'Doubling is off.':'Double takes one card at 2× stake.';
    context.textContent=condition+' '+(result.total===21?'Non-natural 21 stands.':extra)+' No splits or surrender.';
  }
  function simulate(s) {
    // A separate experiment uses only exposures from BEFORE this hand.
    // Debounce replay scrubbing. Never leave a stale estimate on screen.
    const config={...rules,seen:ranks(s.past),trials,seed:42};
    const key=JSON.stringify(config);
    if (simKey===key) return;
    simKey=key;
    clearTimeout(simTimer);
    function display(out) {
      write('edgeValue',pct(out.ev));
      $('interval').textContent='95% CI '+pct(out.lo)+' to '+pct(out.hi)+'  ·  250k hands · Fixed strategy';
    }
    if (cache.has(key)) return display(cache.get(key));
    write('edgeValue','…');
    $('interval').textContent='Simulating 250,000 hands before this deal…';
    simTimer=setTimeout(()=>{
      try {
        const out=BJ.predeal(config);
        if (cache.size>=100) cache.delete(cache.keys().next().value);
        cache.set(key,out);
        display(out);
      } catch (e) {
        write('edgeValue','—');
        $('interval').textContent=e.message;
      }
    },125);
  }
  function recent() {
    const s=state(),cards=visible(s);
    const limit=Math.max(4,Math.floor(($('strip').clientWidth+8)/57));
    const from=Math.max(0,cards.length-limit);
    $('strip').innerHTML=cards.slice(from).map(({rank,suit},i)=>
      `<div class="mini${from+i>=s.past.length?' current':''}" title="Card ${from+i+1} · Hi-Lo ${signed(tag(rank))}">${rank}<span class="${suit<2?'red':''}">${symbols[suit]}</span></div>`
    ).join('') || '<span class="note">No cards recorded yet.</span>';
    $('history').disabled=!cards.length;
  }
  function history() {
    const s=state(),cards=visible(s);
    let running=0;
    const rows=cards.map(({rank,suit},i)=>{
      const v=tag(rank);
      running+=v;
      const source=i<s.past.length?'Earlier':cards[i]===s.dealer?'Dealer':'Player';
      return `<tr><td>${i+1}</td><td>${source}</td><td>${rank} <span class="${suit<2?'red':''}">${symbols[suit]}</span></td><td class="${tint(v)}">${signed(v)}</td><td>${signed(running)}</td></tr>`;
    });
    $('logSummary').textContent=cards.length+' visible cards · Newest first · Suits are illustrative';
    $('logTable').innerHTML='<table><thead><tr><th>#</th><th>Source</th><th>Card</th><th>Hi-Lo</th><th>Count</th></tr></thead><tbody>'+rows.reverse().join('')+'</tbody></table>';
  }
  function entry() {
    all('[data-target]').forEach(el=>pressed(el,el.dataset.target===manual.target));
    $('undo').disabled=!undo.length;
    $('finish').disabled=!Table.active(manual).length;
    const completed=BJ.hand(ranks(manual.player)).total>=21;
    const help={
      player:completed?'Hand complete. Choose Next hand to keep all visible cards in the count.':manual.player.length<2?'Enter two player ranks, then the dealer upcard. Use 0 for 10.':'Enter the next hit, or choose Next hand to keep all visible ranks.',
      dealer:manual.dealer?'Enter a rank to replace the upcard. The hidden card is never counted.':'Choose the dealer’s upcard. Only enter visible cards.',
      past:'Add prior exposures to the shoe, outside the current hand.'
    };
    $('entryHint').textContent=help[manual.target];
    const inventory=ranks(visible(manual));
    all('[data-rank]').forEach(el=>{
      const r=el.dataset.rank;
      const used=inventory.filter(v=>v===r).length;
      const replace=manual.target==='dealer' && manual.dealer?.rank===r;
      el.disabled=(used===4*rules.decks && !replace) || (completed && manual.target==='player');
      el.title=r+' · '+(4*rules.decks-used)+' remaining';
    });
  }
  function render() {
    const s=state(), demo=mode==='demo';
    pressed($('manual'),!demo);pressed($('demo'),demo);
    $('playback').hidden=!demo;
    $('entry').hidden=demo;
    if (demo) {
      $('prev').disabled=index===0;
      $('next').disabled=index===frames.length-1;
      $('seek').max=frames.length;
      $('seek').value=index+1;
      $('seek').style.setProperty('--progress',100*index/(frames.length-1||1)+'%');
      $('progress').innerHTML='<b>'+(index+1)+'</b> / '+frames.length;
    } else entry();
    counts(visible(s));renderTable(s);renderEV(s);simulate(s);recent();
  }
  function describeRules() {
    const n=rules.decks;
    $('summary').innerHTML=[n+(n===1?' deck':' decks'),(rules.h17?'Hit':'Stand')+' on soft 17','Blackjack pays '+money(),'US peek'].join('<b>·</b>');
    $('mark').innerHTML=Art.mark(money().replace(':',' TO '));
  }
  function stop() {
    clearInterval(playTimer);playTimer=null;
    $('play').innerHTML=icon('play');
    $('play').setAttribute('aria-label','Play shoe');$('play').title='Play shoe (Space)';
  }
  function go(i) {
    index=Math.max(0,Math.min(i,frames.length-1));
    if (index===frames.length-1) stop();
    render();
  }
  function play() {
    if (playTimer) return stop();
    if (index===frames.length-1) go(0);
    $('play').innerHTML=icon('pause');
    $('play').setAttribute('aria-label','Pause shoe');$('play').title='Pause shoe (Space)';
    playTimer=setInterval(()=>go(index+1),3000/Number($('speed').value));
  }
  function target(t) {
    if (mode==='manual') {manual={...manual,target:t};renderTable(manual);entry();}
  }
  function edit(fn) {
    try {
      const next=fn(manual);
      undo.push(manual);
      manual=next;
      render();
    } catch (e) {toast(e.message);}
  }
  function open(id, topic) {
    stop();
    if (id==='rules') {
      const f=$('config').elements;
      f.decks.value=rules.decks;
      f.h17.value=rules.h17?'hit':'stand';
      f.payout.value=rules.payout;
      f.double.value=rules.double?'yes':'no';
      deckChange();
    }
    if (id==='log') history();
    $(id).showModal();
    $(id).querySelector('.body').scrollTop=0;
    if (topic) $('help-'+topic).scrollIntoView({block:'start'});
  }
  function deckChange() {
    const change=Number($('config').elements.decks.value)!==rules.decks;
    $('warning').hidden=!change;
    $('apply').textContent=change?'Start new shoes':'Apply rules';
  }
  all('i[data-icon]').forEach(i=>{i.outerHTML=icon(i.dataset.icon);});
  $('chips').innerHTML=Art.chips;
  all('[data-open]').forEach(b=>b.onclick=()=>open(b.dataset.open,b.dataset.topic));
  all('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  all('dialog').forEach(d=>d.addEventListener('click',e=>{
    const box=d.getBoundingClientRect();
    if (e.target===d && (e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)) d.close();
  }));
  $('config').elements.decks.onchange=deckChange;
  $('config').onsubmit=e=>{
    e.preventDefault();
    const f=e.currentTarget.elements, decks=Number(f.decks.value);
    if (decks!==rules.decks) {
      manual=Table.fresh();undo=[];
      frames=Table.replay(decks,demoSeed);index=0;
    }
    rules={decks,h17:f.h17.value==='hit',payout:Number(f.payout.value),double:f.double.value==='yes'};
    $('rules').close();describeRules();render();
  };
  for (const m of ['manual','demo']) $(m).onclick=()=>{stop();mode=m;render();};
  $('play').onclick=play;
  $('speed').onchange=()=>{if (playTimer) {stop();play();}};
  $('seek').oninput=e=>{stop();go(Number(e.target.value)-1);};
  $('prev').onclick=()=>{stop();go(index-1);};
  $('next').onclick=()=>{stop();go(index+1);};
  $('reset').onclick=()=>{
    if (mode==='demo') {stop();go(0);}
    else if (visible(manual).length) open('confirm');
  };
  $('clear').onclick=()=>{manual=Table.fresh();undo=[];$('confirm').close();render();};
  $('undo').onclick=()=>{if (undo.length) {manual=undo.pop();render();}};
  $('finish').onclick=()=>edit(Table.advance);
  $('ranks').innerHTML=BJ.ranks.map(r=>'<button data-rank="'+r+'">'+r+'</button>').join('');
  all('[data-rank]').forEach(b=>b.onclick=()=>edit(s=>Table.add(s,b.dataset.rank,rules.decks)));
  all('[data-target]').forEach(b=>b.onclick=()=>target(b.dataset.target));
  $('playerHand').onclick=()=>target('player');
  $('dealerHand').onclick=()=>target('dealer');
  document.addEventListener('keydown',e=>{
    if (e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]')||e.target.matches('select,input')) return;
    if (e.target.matches('[role=button]') && ['Enter',' '].includes(e.key)) {
      e.preventDefault();e.target.click();return;
    }
    if (mode==='demo') {
      if (e.key==='ArrowRight') $('next').click();
      else if (e.key==='ArrowLeft') $('prev').click();
      else if (e.key===' ' && !e.target.matches('button:focus-visible')) play();
      else return;
    } else {
      const key=e.key.toUpperCase(), r=['0','T'].includes(key)?'10':key;
      if (BJ.ranks.includes(r)) edit(s=>Table.add(s,r,rules.decks));
      else if (key==='BACKSPACE') $('undo').click();
      else if (key==='ENTER' && !e.target.matches('button:focus-visible')) $('finish').click();
      else return;
    }
    e.preventDefault();
  });
  document.addEventListener('visibilitychange',()=>{if (document.hidden) stop();});
  window.addEventListener('resize',recent);
  describeRules();render();
})();
