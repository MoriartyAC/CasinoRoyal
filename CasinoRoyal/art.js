/* Inline vector art. No fonts, images, or scripts fetched at runtime. */
(() => {
  const glyphs = {
    book: '<path d="M12 6C9 3 4 4 2 4v15q7-1 10 2 3-3 10-2V4c-2 0-7-1-10 2v15"/>',
    settings: '<path d="M3 6h3m5 0h10M3 12h10m5 0h3M3 18h5m5 0h8"/><circle cx="8.5" cy="6" r="2.3"/><circle cx="15.5" cy="12" r="2.3"/><circle cx="10.5" cy="18" r="2.3"/>',
    keyboard: '<rect x="1.5" y="5" width="21" height="14" rx="3"/><path d="M5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12.5h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 16h8"/>',
    film: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-5m0-3h.01"/>',
    layers: '<path d="M2 8l10-5 10 5-10 5zm0 4 10 5 10-5M2 16l10 5 10-5"/>',
    undo:'<path d="M3 10h12a6 6 0 0 1 0 12h-4M3 10l6-6m-6 6 6 6"/>',
    restart:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
    prev:'<path d="M18 5v14L7 12z" fill="currentColor"/><path d="M5 5v14" stroke-width="2.5"/>',
    next:'<path d="M6 5v14l11-7z" fill="currentColor"/><path d="M19 5v14" stroke-width="2.5"/>',
    play:'<path d="M7 4.5v15L20 12z" fill="currentColor"/>',
    pause:'<path d="M8 6v12m8-12v12" stroke-width="4"/>',
    down:'<path d="M6 9l6 6 6-6"/>', arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
    x:'<path d="M6 6l12 12M6 18 18 6"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    double:'<rect x="9" y="5" width="11" height="16" rx="2" transform="rotate(10 14 13)"/><path d="M9 3l-5 1a2 2 0 0 0-2 2l2.5 13 2 .5M12 13h5M14.5 10.5v5"/>',
    hit:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 12h6m-3-3v6"/>',
    stand:'<path d="M5.5 13V6a1.6 1.6 0 0 1 3.2 0v5-7a1.65 1.65 0 0 1 3.3 0v7-6a1.65 1.65 0 0 1 3.3 0v6-4a1.65 1.65 0 0 1 3.3 0v8q0 7-7 7-3 0-5-3l-4-6a1.7 1.7 0 0 1 3-1l2 2"/>',
    check:'<path d="M5 12l5 5L20 7"/>',
    cards:'<rect x="9" y="5" width="11" height="16" rx="2" transform="rotate(10 14 13)"/><path d="M9 3l-5 1a2 2 0 0 0-2 2l2.5 13 2 .5"/>'
  };
  const icon = name => '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>';
  const paths = [
    'M0 9Q-3 6-8 1C-15-6-5-14 0-7C5-14 15-6 8 1Z',
    'M0-11 8.5 0 0 11 -8.5 0Z',
    'M0-11C-3-7-10-3-10 2C-10 7-5 9-1 5Q-1 8-4 10H4Q1 8 1 5C5 9 10 7 10 2C10-3 3-7 0-11Z',
    'M-3-1C-11-11 11-14 3-1C14-6 12 13 1 5L4 10H-4L-1 5C-12 13-14-6-3-1Z'
  ];
  const symbols = ['♥','♦','♠','♣'];
  const suitName = ['hearts','diamonds','spades','clubs'];
  const pip = (s,x,y,z=1,flip=false) => '<path transform="translate('+x+' '+y+') scale('+z+') rotate('+(flip?180:0)+')" d="'+paths[s]+'"/>';
  const spots = {
    2:[[50,29],[50,111]], 3:[[50,29],[50,70],[50,111]],
    4:[[33,30],[67,30],[33,110],[67,110]],
    6:[[33,27],[67,27],[33,70],[67,70],[33,113],[67,113]],
    9:[[33,23],[67,23],[33,54],[67,54],[33,86],[67,86],[33,117],[67,117],[50,70]]
  };
  spots[5]=[...spots[4],[50,70]];
  spots[7]=[...spots[6],[50,48]];
  spots[8]=[...spots[7],[50,92]];
  spots[10]=[...spots[9].slice(0,8),[50,38],[50,102]];
  const rotate = s => '<g transform="rotate(180 50 70)">'+s+'</g>';
  function court(rank,suit) {
    let half='<path fill="#bd3833" d="M24 70V20H76V70Z"/><path fill="#172845" d="M24 70V48L76 70Z"/><path fill="#ead291" d="M45 58L33 52 37 31H61L68 59 52 65Z"/><path fill="#fff0cd" stroke="#162740" d="M43 35V48L40 51H44V57Q49 60 57 54L58 36Z"/><path stroke="#162740" fill="none" d="M44 43H49L47 45M44 54H48M54 37V52L64 56M56 36L58 50 63 52"/><path fill="#f1c86a" stroke="#172845" stroke-width="1.3" d="'+(rank==='J'?'M35 32Q46 14 65 29L60 39H39Z':'M37 26L45 32 50 23 56 32 63 26 60 39H40Z')+'"/><path fill="#162740" d="M49 30h3v5h-3Z"/><path stroke="#efd988" stroke-width="3" d="M25 61L49 70M48 61L74 69"/><circle fill="#fff9e7" cx="32" cy="43" r="7"/>'+pip(suit,32,43,.52);
    if (rank==='Q') {
      half=half.replaceAll('#172845','#28604e').replaceAll('#bd3833','#b12248')
        + '<path fill="#d59139" stroke="#172845" stroke-width=".9" d="M54 37Q66 42 60 53Q57 58 67 60Q54 65 54 53Z"/><circle cx="51" cy="32" r="3.2" fill="#ca2b38"/><circle cx="67" cy="51" r="3" fill="#fff5cd"/>';
    }
    return '<rect x="23" y="19" width="54" height="102" stroke="#182337" stroke-width="2" fill="none"/>'+half+rotate(half);
  }
  function card({rank:r,suit:s}) {
    const color=s<2?'#c42635':'#17191f';
    const corner='<text x="12.5" y="24" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="24" '+(r==='10'?'textLength="20" lengthAdjust="spacingAndGlyphs"':'')+'>'+r+'</text>'+pip(s,12.5,35,.66);
    const body = r==='A'?pip(s,50,70,2.35):spots[r]?spots[r].map(([x,y])=>pip(s,x,y,Number(r)>8 ? .81 : .96,y>70)).join(''):court(r,s);
    return '<svg class="card" role="img" aria-label="'+r+' of '+suitName[s]+'" viewBox="0 0 100 140" fill="'+color+'">'+corner+rotate(corner)+body+'</svg>';
  }
  const crown='<path d="M-14-7L-7-2 -6-8 0-3 6-8 7-2 14-7 10 6H-10ZM-9 8H9V10H-9Z"/><circle cy="-9" r="1.7"/>';
  function back() {
    return `<svg class="card back" role="img" aria-label="Hidden hole card" viewBox="0 0 100 140">
    <defs>
    <pattern id="lattice" width="10" height="12" patternUnits="userSpaceOnUse">
      <path d="M5 0L10 6 5 12 0 6Z" fill="none" stroke="#bbcea9" stroke-width=".65"/><circle cx="5" cy="6" r="1" fill="#afa77d"/>
    </pattern></defs>
    <rect x="5" y="5" width="90" height="130" rx="4" fill="#112c3a"/>
    <g stroke="#e0c888" fill="none"><rect x="8" y="8" width="84" height="124" rx="3" stroke-width="1.2"/><rect x="11" y="11" width="78" height="118" rx="2" fill="url(#lattice)"/>
    <path d="M12 48Q42 48 50 12Q58 48 88 48Q64 70 88 92Q58 92 50 128Q42 92 12 92Q36 70 12 48Z" stroke-width="1.6"/>
    <g transform="translate(50 70)">
      ${Array.from({length:14},(_,i)=>'<ellipse rx="18" ry="35" transform="rotate('+i*180/14+')" stroke-width=".7"/>').join('')}
      <circle r="22" fill="#112c3a"/><circle r="19" stroke-dasharray="2 1"/>
      <g fill="#f0d694" stroke="none">${crown}</g>
    </g></g></svg>`;
  }
  function chip(x,y,color,edge,n,angle) {
    const steps=Array.from({length:n},(_,i)=>'<g transform="translate(0 '+(-5*i)+')"><ellipse cy="5" rx="37" ry="30" fill="'+edge+'" stroke="#101515"/><ellipse cy="4.4" rx="36.7" ry="29.8" fill="none" stroke="#e9dfbf" stroke-width="2.5" stroke-dasharray="10 16" stroke-dashoffset="'+(i*4)+'"/></g>').join('');
    return `<g transform="translate(${x} ${y})">${steps}
      <g transform="translate(0 ${-5*(n-1)}) scale(1 .82) rotate(${angle})">
        <circle r="37" fill="${color}" stroke="#0006" stroke-width="1.8"/>
        <circle r="32.8" fill="none" stroke="#f5ebd2" stroke-width="8.5" stroke-dasharray="11 14.76"/>
        <circle r="27.5" fill="none" stroke="#f4d088" stroke-width=".9"/>
        <circle r="24.3" fill="none" stroke="#efdcb6" stroke-width="2.5" stroke-dasharray="2 4.36"/>
        <circle r="21" fill="${edge}" stroke="#d8b978" stroke-width=".9"/>
        <g fill="#f9dea4">${crown}</g>
      </g></g>`;
  }
  const chips = '<svg viewBox="0 0 180 140">'+chip(58,74,'#ac3138','#74212a',8,-13)+chip(111,92,'#182733','#101922',5,12)+chip(54,99,'#182733','#101922',1,-24)+'</svg>';
  function mark(payout) {
    return `<svg viewBox="0 0 800 150" preserveAspectRatio="none">
    <defs><path d="M-10 35Q400 196 810 35" id="arc"/></defs>
    <g fill="none" stroke="currentColor">
      <path d="M-10 8Q400 169 810 8" opacity=".4"/>
      <path d="M-10 14Q400 175 810 14" stroke-width="1.7"/>
      <path d="M-10 44Q400 205 810 44" stroke-width="1.4"/>
      <path d="M-10 50Q400 211 810 50" opacity=".4"/>
    </g>
    <text font-family="Georgia,serif" font-weight="bold" font-size="17" letter-spacing="3.5" fill="currentColor">
    <textPath href="#arc" startOffset="50%" text-anchor="middle">BLACKJACK PAYS ${payout}</textPath></text>
    <path fill="currentColor" d="M250 93l5 7-7 5-5-7zM550 93l-5 7 7 5 5-7z"/>
    </svg>`;
  }
  globalThis.Art = {icon, card, back, symbols, chips, mark};
})();
