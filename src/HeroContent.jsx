import React from 'react';

export function HeroContent(){
 const go=id=>document.getElementById(id)?.scrollIntoView({behavior:'smooth'});
 return <>
  <div className="hero-kicker">Interactive neuroscience · PDE-constrained control</div>
  <h1><span className="line">Understanding</span><span className="line"><span className="accent">Pain</span> Modulation</span></h1>
  <p className="hero-sub">Explore how spatial nociceptive activity, descending inhibition, and inhibitory fatigue interact — and how optimal control can regulate their dynamics.</p>
  <div className="hero-actions"><button className="cta" onClick={()=>go('problem')}>Start exploration</button><button className="btn-ghost" onClick={()=>go('challenge')}>Open challenge</button></div>
  <div className="hero-meta"><span><i/>Real-time model</span><span><i/>Conceptual overlays</span><span><i/>Educational simulation</span></div>
 </>;
}

export function HeroShell(){
 return <header className="hero" id="overview">
  <div className="hero-gl" aria-hidden/>
  <div className="hero-copy"><HeroContent/></div>
  <div className="scroll-cue" aria-hidden>Scroll</div>
 </header>;
}
