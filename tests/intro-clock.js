(() => {
  const params = new URLSearchParams(location.search);
  const targetTime = Number(params.get('time') || 1000);
  const nativeFrame = window.requestAnimationFrame.bind(window);
  const queue = new Map();
  let id = 0;
  let time = 0;
  const animations = new Map();
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (frames, options) {
    const animation = animate.call(this, frames, options);
    animation.pause();
    animation.currentTime = 0;
    animations.set(animation, time);
    return animation;
  };
  function advance(t) {
    time = t;
    const callbacks = [...queue.values()];
    queue.clear();
    callbacks.forEach(callback => callback(t));
    for (const [animation, start] of animations) {
      const end = animation.effect.getComputedTiming().endTime;
      animation.currentTime = Math.min(t - start, end);
      if (t - start >= end) {
        animations.delete(animation);
        animation.onfinish?.();
      }
    }
  }
  window.requestAnimationFrame = callback => { queue.set(++id, callback); return id; };
  window.cancelAnimationFrame = key => queue.delete(key);
  const mediaQueries = [];
  const nativeMatch = window.matchMedia.bind(window);
  window.matchMedia = query => {
    const result = nativeMatch(query);
    if (query.includes('prefers-reduced-motion')) {
      mediaQueries.push(result);
      if (params.get('reduce') === '1') Object.defineProperty(result, 'matches', { value: true });
    }
    return result;
  };
  window.addEventListener('DOMContentLoaded', () => {
    const report = document.createElement('pre');
    report.id = 'qa-report';
    report.style = 'display:none;position:fixed;left:8px;top:8px;z-index:2000;padding:8px;max-width:95vw;background:#000b;color:#efe2ce;font:11px monospace;pointer-events:none;white-space:pre-wrap';
    document.body.append(report);
    function snapshot(t) {
      const current = document.querySelector('.intro-logo');
      const header = document.querySelector('.header .brand-image img');
      const rect = element => element ? Object.fromEntries(['x','y','width','height'].map(key=>[key,element.getBoundingClientRect()[key]])) : null;
      return { t, intro: !!document.querySelector('#site-intro'), logo: rect(current), header: rect(header),
        headerVisibility: getComputedStyle(header).visibility,
        lit: [...document.querySelectorAll('.neon-letter')].map(e=>Number(e.style.opacity || 0)),
        inert: document.querySelector('main').inert,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
    }
    const samples = [];
    function controls() {
      const button = document.createElement('button');
      button.textContent = 'QA: finish after resize';
      button.style = 'position:fixed;left:8px;top:8px;z-index:3000';
      button.onclick = () => {
        let before;
        for (let t=targetTime+16; t<=targetTime+4000; t+=16) {
          advance(t);
          const state=snapshot(t);
          if (!state.intro && before?.intro) {
            state.finalGap = Object.fromEntries(['x','y','width','height'].map(key=>[key,before.logo[key]-state.header[key]]));
            report.textContent=JSON.stringify(state); break;
          }
          before=state;
        }
      };
      if(params.get('controls')==='1') document.body.append(button);
    }
    controls();
    if(params.get('controls')==='1') {
      const reduce = document.createElement('button');
      reduce.textContent='QA: reduce motion';
      reduce.style='position:fixed;left:8px;top:40px;z-index:3000';
      reduce.onclick=()=> {
        mediaQueries.forEach(query=>query.dispatchEvent(new MediaQueryListEvent('change',{matches:true,media:query.media})));
        report.textContent=JSON.stringify(snapshot(targetTime));
      };
      document.body.append(reduce);
    }
    function waitReady() {
      if (!queue.size) {
        if (params.get('reduce') === '1' || !document.querySelector('#site-intro')) { report.textContent=JSON.stringify(snapshot(0)); return; }
        nativeFrame(waitReady); return;
      }
      const times = new Set([0,targetTime]);
      for(let t=0;t<targetTime;t+=1000/60) times.add(Math.round(t*1000)/1000);
      for(let t=1000;t<=2250;t+=250) if(t<=targetTime) times.add(t);
      [...times].sort((a,b)=>a-b).forEach(t => {
        advance(t);
        samples.push(snapshot(t));
      });
      const last = samples.at(-1);
      const handoff = samples.findIndex((s,i)=>i && !s.intro && samples[i-1].intro);
      const lastFlight = handoff > 0 ? samples[handoff-1] : last;
      report.textContent=JSON.stringify({ ...last, finalGap: lastFlight.logo ? Object.fromEntries(['x','y','width','height'].map(key=>[key,lastFlight.logo[key]-lastFlight.header[key]])):null,
        impacts: samples.filter(s=>[1000,1250,1500,1750,2000,2250].includes(s.t)).map(s=>({t:s.t,lit:s.lit})),
        errors: window.qaErrors || [],
        checks: {
          orderedLight: samples.every(s=>s.lit.every((value,index)=>s.t < 1000+index*250 ? value===0 : value>=.64)),
          monotonicLight: samples.every((s,i)=>!i || s.lit.every((value,j)=>value>=samples[i-1].lit[j])),
          noOverflow: samples.every(s=>!s.overflow),
          noErrors: window.qaErrors.length===0,
          handoff: targetTime<6000 || (!last.intro && last.headerVisibility==='visible' && !last.inert && lastFlight.logo && ['x','y','width','height'].every(key=>Math.abs(lastFlight.logo[key]-last.header[key])<.01))
        }
      },null,2);
    }
    nativeFrame(waitReady);
  });
  window.qaErrors = [];
  window.addEventListener('error', event=>window.qaErrors.push(event.message));
})();
