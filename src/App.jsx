import React,{lazy,Suspense,useDeferredValue,useEffect,useMemo,useRef,useState} from 'react';
import {motion,useReducedMotion} from 'framer-motion';
import LazyMount from './LazyMount.jsx';
import {HeroShell} from './HeroContent.jsx';

const Hero3D=lazy(()=>import('./Hero3D.jsx'));
const AnatomyFigure=lazy(()=>import('./AnatomyFigure.jsx'));
const Challenge=lazy(()=>import('./Challenge.jsx'));
const ActivityChart=lazy(()=>import('./Charts.jsx').then(m=>({default:m.ActivityChart})));
const CostReductionChart=lazy(()=>import('./Charts.jsx').then(m=>({default:m.CostReductionChart})));

/* ---------- navigation ---------- */
const NAV=[
 ['overview','Overview'],['anatomy','Anatomy'],['problem','Problem'],['scenarios','Dynamics'],
 ['model','Optimal control'],['simulator','Simulator'],['results','Results'],['challenge','Challenge'],['takeaways','Takeaways']
];
function Nav(){
 const[open,setOpen]=useState(false),[active,setActive]=useState('overview'),[scrolled,setScrolled]=useState(false),[prog,setProg]=useState(0);
 useEffect(()=>{
  const onScroll=()=>{
   setScrolled(scrollY>30);
   const max=document.documentElement.scrollHeight-innerHeight;setProg(max>0?Math.min(100,scrollY/max*100):0);
   const ids=NAV.map(x=>x[0]);let cur='overview';
   ids.forEach(id=>{const el=document.getElementById(id);if(el&&el.getBoundingClientRect().top<innerHeight*.42)cur=id});
   setActive(cur);
  };
  onScroll();addEventListener('scroll',onScroll,{passive:true});return()=>removeEventListener('scroll',onScroll);
 },[]);
 const go=e=>{e.preventDefault();setOpen(false);document.querySelector(e.currentTarget.getAttribute('href'))?.scrollIntoView({behavior:'smooth'})};
 return <>
  <div className="nav-progress" style={{'--w':prog+'%'}} aria-hidden/>
  <nav className={'nav'+(scrolled?' scrolled':'')} aria-label="Primary">
   <a className="brand" href="#overview" onClick={go}><span className="brand-mark">PM</span><span className="brand-name">Pain Modulation<small>Interactive research model</small></span></a>
   <div className="nav-links">{NAV.map(([id,n])=><a key={id} href={'#'+id} className={active===id?'active':''} onClick={go}>{n}</a>)}<a className="nav-cta" href="#challenge" onClick={go}>Run experiment</a></div>
   <button className="menu-btn" aria-label="Toggle navigation" aria-expanded={open} onClick={()=>setOpen(!open)}><span/></button>
  </nav>
  <div className={'mobile-nav'+(open?' open':'')}>{NAV.map(([id,n])=><a key={id} href={'#'+id} className={active===id?'active':''} onClick={go}>{n}</a>)}<a href="#challenge" onClick={go}>Run experiment</a></div>
 </>;
}

/* ---------- shared section components ---------- */
const Reveal=({children,delay=0,className=''})=>{const reduce=useReducedMotion();return <motion.div className={'section-flow'+(className?' '+className:'')} initial={reduce?false:{opacity:0,y:28}} whileInView={{opacity:1,y:0}} viewport={{once:true,margin:'-80px'}} transition={{duration:reduce?0:.75,delay,ease:[.2,.8,.2,1]}}>{children}</motion.div>};
function SectionHead({index='00',eyebrow,title,lead}){
 return <div className="section-head"><div className="section-index">{index}</div><div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2>{lead&&<p className="lead" style={{marginTop:18}}>{lead}</p>}</div></div>;
}

/* ---------- actual model (paper Eqs. 1-6, nominal Table 1), 1D explicit scheme ---------- */
const N=60,h=1/N,dt=.01,T=10;
function simulate({I0=2,dur=3,Wc=0,phi=1,ton=1}){
 const a=1,r=3,K=1,k=4,Du=.002,Dc=.005,ga=1,al=1,be=.2,sg=.08,toff=ton+dur,steps=T/dt;
 let u=new Float64Array(N),C=new Float64Array(N),S=new Float64Array(N),nu=new Float64Array(N),nC=new Float64Array(N),nS=new Float64Array(N);const xs=[...Array(N)].map((_,i)=>(i+.5)*h);
 const lap=(z,i)=>(z[Math.max(i-1,0)]-2*z[i]+z[Math.min(i+1,N-1)])/(h*h);
 const out=[];let J=0,dose=0;
 for(let n=0;n<steps;n++){const t=n*dt,on=t>=ton&&t<=toff,wOn=Wc>0&&on;
  for(let i=0;i<N;i++){const x=xs[i],I=on?I0*Math.exp(-((x-.5)**2)/(2*sg*sg)):0,W=wOn?Wc*Math.exp(-((x-.5)**2)/(2*.15*.15)):0,g=1/(1+phi*S[i]);
   nu[i]=u[i]+dt*(Du*lap(u,i)-a*u[i]+r*u[i]**2/(K*K+u[i]**2)-k*g*C[i]*u[i]+I);
   nC[i]=C[i]+dt*(Dc*lap(C,i)-ga*C[i]+W);nS[i]=S[i]+dt*(al*C[i]-be*S[i]);
   J+=dt*h*(u[i]**2*(1+(x-.5)**2)+.1*S[i]**2);dose+=dt*h*W}
  [u,nu]=[nu,u];[C,nC]=[nC,C];[S,nS]=[nS,S];if(n%20===0)out.push({t:+t.toFixed(1),u:[...u],C:[...C],S:[...S],max:Math.max(...u)})}
 return{frames:out,J,dose,uT:Math.max(...u)};
}

function Heat({frames,key2,color,label}){
 const r=useRef();
 useEffect(()=>{const c=r.current,x=c.getContext('2d');c.width=frames.length;c.height=N;
  const im=x.createImageData(c.width,N);let mx=Math.max(.5,...frames.flatMap(f=>f[key2]));
  frames.forEach((f,j)=>f[key2].forEach((v,i)=>{const p=((N-1-i)*c.width+j)*4,s=Math.min(v/mx,1);im.data.set(color(s),p)}));x.putImageData(im,0,0)},[frames,key2]);
 return <div className="heat-wrap"><b>{label}</b><canvas className="heat" ref={r} role="img" aria-label={label+' over space and time'}/></div>;
}
const hx=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
const ramp=(a,b)=>{const A=hx(a),B=hx(b);return s=>[...A.map((v,i)=>Math.round(v+(B[i]-v)*s)),255]};
const amb=ramp('#E4F3F6','#0F5B6B'),cyan=ramp('#A8E4EA','#0E7C8C'),vio=ramp('#CFE9EE','#2E7E8F'),ice=ramp('#DFF4F7','#5B8B93');

const Sl=({l,v,set,min,max,step,unit=''})=><label>{l}: <b className="mono" style={{color:'var(--ice)'}}>{v}{unit}</b><input type="range" {...{min,max,step}} value={v} onChange={e=>set(+e.target.value)}/></label>;

/* ---------- sections ---------- */
function Problem(){const[i,setI]=useState(0);return <section id="problem"><Reveal><SectionHead index="02" eyebrow="Research problem" title="One stimulus. Three coupled fields." lead="The model separates effective nociceptive activity, descending inhibition, and a slower history-dependent adaptation state. Select a field to inspect its role."/>
 <div className="tabs">{CONC.map((c,j)=><button key={j} aria-pressed={i===j} className={i===j?'on':''} onClick={()=>setI(j)}>{c.n}</button>)}</div>
 <div className="grid grid-2"><div className="panel">
  <div className="panel-title"><h3 style={{color:'#0F5B6B'}}>{CONC[i].n}</h3><small>field selector</small></div>
  <svg viewBox="0 0 520 150" width="100%" aria-hidden><defs><linearGradient id="pg" x1="0" x2="1"><stop offset="0" stopColor="#9ADFE8"/><stop offset="1" stopColor="#2E7E8F"/></linearGradient></defs>
   <path d="M45 75 H180" stroke="url(#pg)" strokeWidth="2" opacity=".8"/><path d="M300 75 H455" stroke="url(#pg)" strokeWidth="2" opacity=".8"/>
   {[0,1,2].map(j=><g key={j}><circle cx={120+j*140} cy="75" r={i===j?38:25} fill={CONC[j].c} opacity={i===j?.92:.22} style={{transition:'all .4s'}}/><text x={120+j*140} y="80" textAnchor="middle" fill="#fff" fontWeight="700" fontSize="26">{'uCS'[j]}</text></g>)}
   <text x="45" y="30" fill="#7C9AA1" fontSize="12">peripheral input</text><text x="455" y="30" fill="#7C9AA1" fontSize="12">modulated output</text></svg>
  <p style={{marginTop:18}}>{CONC[i].t}</p><p className="note blue">C → S: inhibition accumulates fatigue · S weakens C's effect on u · C suppresses u. Interpretations remain model-level hypotheses.</p>
 </div><div className="panel"><div className="panel-title"><h3>Coupling logic</h3><small>equation view</small></div>
  <div className="eq">k·g(S)·C·u</div><p className="muted">The inhibitory term is gated by fatigue. As S rises, the same descending inhibition produces less suppression of u.</p>
  <div className="eq" style={{marginTop:14}}>g(S)=1/(1+φS)</div><p className="muted">φ controls attenuation strength in the interactive model; it is not a direct clinical measurement.</p>
  <div className="kpi" style={{marginTop:22}}><div><b>u</b><span>activity field</span></div><div><b>C</b><span>descending inhibition</span></div><div><b>S</b><span>adaptation state</span></div></div>
 </div></div></Reveal></section>}

const CONC=[
 {n:'Nociceptive activity (u)',c:'#0FA3B1',t:'Effective nociceptive activity — not a direct measure of perceived pain. It spreads in space and, because the model is bistable, a finite stimulus can push it into a persistent high-activity state.'},
 {n:'Descending inhibition (C)',c:'#2E7E8F',t:'Inhibitory modulation from descending pathways. It is driven only by the control W and suppresses u through the term k·g(S)·C·u.'},
 {n:'Inhibitory fatigue (S)',c:'#7C9AA1',t:'A slower history-dependent adaptation state: it accumulates with C (rate α) and recovers (rate β). Its reading as "inhibitory fatigue" is a hypothesis, not an established mechanism.'}];

const SC={A:{t:'A · Uncontrolled activity',d:'A localized stimulus (t = 1…4) is applied. Activity grows, spreads, and stays high after the stimulus ends (bistability).',p:{Wc:0}},
 B:{t:'B · Descending inhibition',d:'Inhibition is engaged during the stimulus. Compare it with the uncontrolled run. (Control here is a simple user-set profile, not the optimum.)',p:{Wc:2}},
 C:{t:'C · Inhibitory fatigue',d:'Same control, with and without fatigue attenuation g(S). Fatigue weakens inhibition in the model — whether it exists is a hypothesis.',p:{Wc:2}}};
function Scenarios(){const[k,setK]=useState('A');const s=SC[k];
 const base=useMemo(()=>simulate({Wc:0}),[]);
 const ctl=useMemo(()=>k==='A'?null:simulate({Wc:2,phi:1}),[k]);const nof=useMemo(()=>k==='C'?simulate({Wc:2,phi:0}):null,[k]);
 return <section id="scenarios"><Reveal><SectionHead index="03" eyebrow="Scenario laboratory" title="Watch persistence emerge — then be challenged by it." lead="These panels are computed live from the paper's equations (1)–(6) with Table 1 parameters using a simplified explicit solver. They are illustrative, not patient data."/>
 <div className="tabs">{Object.entries(SC).map(([q,v])=><button key={q} aria-pressed={k===q} className={k===q?'on':''} onClick={()=>setK(q)}>{v.t}</button>)}</div>
 <div className="panel"><div className="panel-title"><h3>{s.t}</h3><small>scenario {k}</small></div><p className="editorial" style={{fontSize:'1.08rem'}}>{s.d}</p>
 <div className="grid grid-2" style={{marginTop:20}}>
  <Heat frames={base.frames} key2="u" color={amb} label="u(x,t) · uncontrolled"/>
  {ctl&&<Heat frames={ctl.frames} key2="u" color={cyan} label="u(x,t) · with control"/>}
  {k==='C'&&<Heat frames={ctl.frames} key2="S" color={vio} label="S(x,t) · fatigue state"/>}
  <LazyMount minHeight={280} style={{gridColumn:'1/-1'}}>{k==='A'&&<ActivityChart a={base} la="no control" title="Maximum activity over time"/>}{k==='B'&&<ActivityChart a={base} b={ctl} la="no control" lb="with inhibition" title="Maximum activity over time"/>}{k==='C'&&<ActivityChart a={nof} b={ctl} la="no fatigue (g=1)" lb="with fatigue g=1/(1+S)" title="Maximum activity over time"/>}</LazyMount>
 </div>
 <div className="kpi" style={{marginTop:22}}><div><b>{base.uT.toFixed(2)}</b><span>uncontrolled u(T)</span></div>{ctl&&<div><b>{ctl.uT.toFixed(2)}</b><span>controlled u(T)</span></div>}{nof&&<div><b>{nof.uT.toFixed(2)}</b><span>no-fatigue u(T)</span></div>}<div><b>{base.J.toFixed(2)}</b><span>baseline cost J</span></div></div>
 <p className="note">Heatmaps show space vertically and time horizontally. Bright regions indicate higher modeled activity; they are not anatomical images.</p></div></Reveal></section>}

const EQ=[
 {e:'∂t u = Du Δu − a u + f(u) − k g(S) C u + Is(x,t)',t:'Activity: spatial coupling (Du Δu), decay (a u), saturating self-excitation f(u)=r u²/(K²+u²), inhibitory gating k·g(S)·C·u, and the stimulus Is.'},
 {e:'∂t C = DC ΔC − γ C + W(x,t)',t:'Descending inhibition decays at rate γ and spreads in space; the control W is its only source.'},
 {e:'∂t S = α C − β S',t:'Fatigue accumulates in proportion to inhibition (α) and recovers at rate β. No spatial coupling.'},
 {e:'J(W) = ∬ [ q(x)u² + w₃S² + (ε/2)W² ] dx dt,  0 ≤ W ≤ Wmax',t:'The cost penalizes activity (more far from the stimulus), fatigue, and control effort, with pointwise bounds on W. The optimum is W* = Proj[0,Wmax](−pC/ε), where pC is the adjoint state.'}];
const FLOW=['Stimulus enters','Activity u evolves','Inhibition C introduced','Fatigue S evolves','Adjoint + L-BFGS-B compute W*','W* reduces activity'];
function Solution(){const[i,setI]=useState(0);const[f,setF]=useState(0);useEffect(()=>{const id=setInterval(()=>setF(x=>(x+1)%6),1400);return()=>clearInterval(id)},[]);
 return <section id="model"><Reveal><SectionHead index="04" eyebrow="Mathematical framework" title="PDE-constrained optimal control" lead="The method computes where and when descending inhibition should be applied to minimize nociceptive activity while accounting for effort and bounds."/>
 <div className="panel" style={{marginBottom:22}}><div className="panel-title"><h3>Optimization loop</h3><small>forward–adjoint cycle</small></div>
  <div className="row" style={{gap:8}}>{FLOW.map((s,j)=><button key={j} aria-pressed={f===j} className={'stage-btn'+(f===j?' on':'')} style={{flex:'1 1 130px',padding:'12px 10px',fontSize:'.75rem'}} onClick={()=>setF(j)}>{String(j+1).padStart(2,'0')} · {s}</button>)}</div>
  <p className="small" style={{marginTop:14}}>The highlighted stage advances automatically; equations below remain selectable for close reading.</p></div>
 <div className="tabs">{EQ.map((q,j)=><button key={j} aria-pressed={i===j} className={i===j?'on':''} onClick={()=>setI(j)}>Eq. {j+1}</button>)}</div>
 <div className="grid grid-2"><div><span className="eq">{EQ[i].e}</span></div><div className="panel"><p className="editorial">{EQ[i].t}</p><p className="note blue">The simulator below implements a simplified explicit forward solve; the paper's reported optimization uses the discrete adjoint and L-BFGS-B.</p></div></div></Reveal></section>}

function Simulator(){const[I0,setI0]=useState(2),[dur,setDur]=useState(3),[Wc,setWc]=useState(2),[phi,setPhi]=useState(1),[eps,setEps]=useState(.01);
 const dI0=useDeferredValue(I0),dDur=useDeferredValue(dur),dWc=useDeferredValue(Wc),dPhi=useDeferredValue(phi);
 const A=useMemo(()=>simulate({I0:dI0,dur:dDur,Wc:0,phi:dPhi}),[dI0,dDur,dPhi]),B=useMemo(()=>simulate({I0:dI0,dur:dDur,Wc:dWc,phi:dPhi}),[dI0,dDur,dWc,dPhi]);
 const cost=B.J+eps/2*B.dose*2;
 return <section id="simulator"><Reveal><SectionHead index="05" eyebrow="Computational sandbox" title="Interactive simulator" lead="Runs the paper's 1D equations with nominal Table 1 parameters in your browser (simplified explicit scheme). The control is a user-chosen Gaussian pulse around x = 0.5 during the stimulus window — it is NOT the computed optimum."/>
 <div className="grid grid-2"><div className="panel"><div className="panel-title"><h3>Parameter controls</h3><small>live solve</small></div>
  <div className="field-grid"><Sl l="Stimulus intensity I0" v={I0} set={setI0} min={0} max={4} step={.1}/><Sl l="Stimulus duration" v={dur} set={setDur} min={.5} max={6} step={.5} unit=" s"/><Sl l="Control strength Wc" v={Wc} set={setWc} min={0} max={2} step={.1}/><Sl l="Fatigue attenuation φ" v={phi} set={setPhi} min={0} max={3} step={.25}/><Sl l="Control effort penalty ε" v={eps} set={setEps} min={0} max={1} step={.01}/></div>
  <p className="note">Illustrative, nondimensional, not patient data. Every change recomputes the coupled fields immediately.</p></div>
 <div className="panel"><div className="panel-title"><h3>Field outputs</h3><small>u · C · S</small></div>
  <Heat frames={A.frames} key2="u" color={amb} label="u · no control"/><Heat frames={B.frames} key2="u" color={cyan} label="u · with control"/><div className="grid" style={{gridTemplateColumns:'1fr 1fr'}}><Heat frames={B.frames} key2="C" color={vio} label="C · inhibition"/><Heat frames={B.frames} key2="S" color={ice} label="S · fatigue"/></div></div></div>
 <div className="panel" style={{marginTop:20}}><LazyMount minHeight={280}><ActivityChart a={A} b={B} la="max u, no control" lb="max u, with control" title="Maximum activity comparison"/></LazyMount>
 <div className="kpi"><div><b>{A.uT.toFixed(2)} → {B.uT.toFixed(2)}</b><span>u(T), no control → controlled</span></div><div><b>{A.J.toFixed(2)} → {cost.toFixed(2)}</b><span>cost proxy (this solver)</span></div><div><b>{B.dose.toFixed(3)}</b><span>control dose</span></div><div><b>{(100*(1-B.uT/Math.max(A.uT,.001))).toFixed(0)}%</b><span>final-activity change</span></div></div>
 <p className="note">Cost here uses the displayed effort proxy; it is not the paper's optimized objective value.</p></div></Reveal></section>}

const GEO=[{n:'Blob (2D)',t:'Smooth curved region. Spatial optimum: cost 6.3765 → 0.1569 (97.5%).'},{n:'Kidney (2D)',t:'Best uniform control W = 0.279: cost 6.933 → 0.574 (91.7%). Used for the mass-matrix comparison.'},{n:'L-shape (2D)',t:'Re-entrant corner. L-shape A spatial optimum: 6.3818 → 0.1580 (97.5%). L-shape B uniform control: 6.601 → 0.760 (88.5%).'},{n:'Bean (3D)',t:'Curved domain, volume 0.15526. Cost 1.0626 → 5.976×10⁻³ (inv), 99.4%. Mesh under-resolved, so indicative.'},{n:'Notched cube (3D)',t:'Coarse-mesh comparison (illustrative): spatial optimum 0.0408 vs best constant 0.3328.'}];
function Results(){const[g,setG]=useState(0);return <section id="results"><Reveal><SectionHead index="06" eyebrow="Published numerical evidence" title="Numerical results from the paper" lead="Reported cost reductions are qualitative numerical findings with illustrative nondimensional parameters — not clinically validated outcomes."/>
 <div className="stat-rail"><div className="stat"><b>95.7%</b><span>1D cost reduction</span></div><div className="stat"><b>≈97.5%</b><span>2D spatial optimization</span></div><div className="stat"><b>≈99%</b><span>3D result, indicative</span></div><div className="stat"><b>≈71%</b><span>peak-activity reduction under nominal fatigue law</span></div></div>
 <div className="grid grid-2" style={{marginTop:20}}><LazyMount minHeight={330}><CostReductionChart/></LazyMount>
 <div className="panel"><div className="panel-title"><h3>Domain geometry</h3><small>schematic, not paper meshes</small></div><div className="tabs">{GEO.map((q,j)=><button key={j} aria-pressed={g===j} className={g===j?'on':''} onClick={()=>setG(j)}>{q.n}</button>)}</div><div className="row"><svg viewBox="0 0 220 120" width="230" aria-hidden>{[<path key="0" d="M30 60C20 20 90 10 140 30C190 50 150 100 90 95C50 92 35 85 30 60Z" fill="rgba(15,163,177,.12)" stroke="#0FA3B1"/>,<path key="1" d="M40 30C90 10 170 30 160 70C150 100 110 85 90 70C60 95 20 80 40 30Z" fill="rgba(46,126,143,.12)" stroke="#2E7E8F"/>,<path key="2" d="M30 15H85V55H160V95H30Z" fill="rgba(15,163,177,.12)" stroke="#0E7C8C"/>,<path key="3" d="M40 70C30 30 80 10 120 30C150 45 170 40 170 70C170 100 120 80 90 90C60 100 45 95 40 70Z" fill="rgba(15,163,177,.12)" stroke="#0FA3B1"/>,<path key="4" d="M30 20H170V90H100V50H30Z" fill="rgba(46,126,143,.12)" stroke="#2E7E8F"/>][g]}</svg><p className="editorial" style={{flex:1,minWidth:220}}>{GEO[g].t}</p></div></div></div>
 <p className="note">Costs are not comparable across dimensions. Shapes are schematic, not the paper's meshes.</p></Reveal></section>}

function Takeaways(){return <section id="takeaways"><Reveal><SectionHead index="08" eyebrow="Synthesis" title="Scientific takeaways" lead="The strongest control is not necessarily the best control: the objective balances activity suppression, adaptation, and effort."/>
 <div className="takeaway-list">{['A spatially distributed nociceptive model','Coupled activity u, descending inhibition C, and a history-dependent adaptation state S','Optimal control acting on descending inhibition','Extension to irregular 2D and 3D domains','Verification by gradient (Taylor), manufactured-solution, and dimension-reduction tests'].map((t,i)=><div className="takeaway" key={i}><span className="takeaway-num">{String(i+1).padStart(2,'0')}</span><p>{t}</p></div>)}</div>
 <p className="note" style={{marginTop:22}}>Educational visualization only. Parameters are illustrative and nondimensional; whether inhibitory fatigue exists remains a hypothesis these simulations cannot test. Source: Sayed et al., Cairo University.</p>
 <button className="cta" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>Restart exploration</button></Reveal></section>}

function Footer(){return <footer className="footer"><div><b>Understanding Pain Modulation</b><br/>Educational interactive model</div><div>Not clinical guidance</div></footer>}

/* ---------- cursor: soft turquoise glow that follows the pointer ---------- */
function CursorFX(){
 useEffect(()=>{
  if(!matchMedia('(pointer:fine)').matches)return;
  const mv=e=>{const d=document.documentElement.style;d.setProperty('--mx',e.clientX+'px');d.setProperty('--my',e.clientY+'px')};
  addEventListener('mousemove',mv,{passive:true});
  return()=>removeEventListener('mousemove',mv);
 },[]);
 return null;
}

export default function App(){return <><CursorFX/><Nav/><main><Suspense fallback={<HeroShell/>}><Hero3D/></Suspense><LazyMount id="anatomy" minHeight={720}><AnatomyFigure/></LazyMount><Problem/><Scenarios/><Solution/><Simulator/><Results/><LazyMount id="challenge" minHeight={620}><Challenge/></LazyMount><Takeaways/></main><Footer/></>}
