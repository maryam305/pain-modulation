import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {LineChart,Line,XAxis,YAxis,Tooltip,Legend,CartesianGrid,ResponsiveContainer} from 'recharts';
const N=40,h=1/N,dt=.02,T=10,STEPS=500,WMAX=2,EPS=.01,W3=.1,TON=1,TOFF=4,SIG=.08,WID=.15,UMIN=.38;
const X=[...Array(N)].map((_,i)=>(i+.5)*h);
const RN=110,RR=24;
const dotTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.4,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();

/* Real discrete model (paper Eqs 1-6, Table 1, explicit scheme on 1D grid). ctl:{amps}|{fn}, xc = control centre */
function sim(P,ctl){const a=1,r=3,K=1,k=4,Du=.002,Dc=.005,ga=1,al=1,be=.2;
 let u=new Float64Array(N),C=new Float64Array(N),S=new Float64Array(N),nu=new Float64Array(N),nC=new Float64Array(N),nS=new Float64Array(N);let J=0,dose=0,iu=0,pen=0,eff=0;const fr=[],ser=[];
 const L=(z,i)=>(z[Math.max(i-1,0)]-2*z[i]+z[Math.min(i+1,N-1)])/(h*h);
 for(let n=0;n<STEPS;n++){const t=n*dt;let um=0;for(let i=0;i<N;i++)um=Math.max(um,u[i]);
  let A=ctl.amps?ctl.amps[Math.min(19,Math.floor(t/.5))]:ctl.fn(t,um);A=Math.min(WMAX,Math.max(0,A));
  const on=t>=TON&&t<=TOFF;let cm=0,sm=0;
  for(let i=0;i<N;i++){const x=X[i],I=on?P.I0*Math.exp(-((x-P.xs)**2)/(2*SIG*SIG)):0,W=A*Math.exp(-((x-ctl.xc)**2)/(2*WID*WID)),g=1/(1+S[i]),q=1+(x-P.xs)**2;
   nu[i]=u[i]+dt*(Du*L(u,i)-a*u[i]+r*u[i]**2/(K*K+u[i]**2)-k*g*C[i]*u[i]+I);nC[i]=C[i]+dt*(Dc*L(C,i)-ga*C[i]+W);nS[i]=S[i]+dt*(al*C[i]-be*S[i]);
   J+=dt*h*(q*u[i]**2+W3*S[i]**2+EPS/2*W*W);pen+=dt*h*W3*S[i]**2;eff+=dt*h*EPS/2*W*W;dose+=dt*h*W;iu+=dt*h*u[i];cm=Math.max(cm,C[i]);sm=Math.max(sm,S[i])}
  if(n%5===0){ser.push({t:+t.toFixed(1),u:um,C:cm,S:sm,W:A});fr.push({u:Float32Array.from(u),C:Float32Array.from(C),S:Float32Array.from(S)})}
  [u,nu]=[nu,u];[C,nC]=[nC,C];[S,nS]=[nS,S]}
 const peak=Math.max(...ser.map(s=>s.u));return{J,dose,iu,pen,eff,peak,uT:Math.max(...u),ser,fr}}
const win=(s,d,A)=>t=>t>=s&&t<=s+d?A:0;
const zero=()=>Array(20).fill(0);
/* Derivative-free optimizer on the real discrete J (illustrative stand-in for the paper's adjoint L-BFGS-B) */
function optimize(P){const run=a=>sim(P,{amps:a,xc:P.xs});const b=run(zero());
 let ca=0,cr=b;for(let A=0;A<=WMAX+1e-9;A+=.1){const a=zero().map((_,j)=>j>=2&&j<8?A:0),r=run(a);if(r.J<cr.J){cr=r;ca=A}}
 let amps=zero().map((_,j)=>j>=2&&j<8?ca:0),best=run(amps);
 for(const d of [.5,.25,.1])for(let j=0;j<20;j++)for(const s of [1,-1]){const a=[...amps];a[j]=Math.min(WMAX,Math.max(0,a[j]+s*d));const r=run(a);if(r.J<best.J){best=r;amps=a}}
 return{base:b,cst:cr,ca,opt:best,amps}}

/* Conceptual 3D tissue: colours are driven by the simulated u, C, S (not an anatomical reconstruction) */
export function Tissue3D({frame,bg,height=300}){const host=useRef(),fr=useRef(null);fr.current=frame;
 useEffect(()=>{const el=host.current,W=()=>bg?innerWidth:el.clientWidth,H=()=>bg?innerHeight:height;
  const ren=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setSize(W(),H());el.appendChild(ren.domElement);
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(bg?42:48,W()/H(),.1,50);cam.position.set(0,0,bg?6.2:4.6);const grp=new THREE.Group();sc.add(grp);
  sc.add(new THREE.HemisphereLight(0xFFFFFF,0x8FC6CE,.85));const key=new THREE.DirectionalLight(0xFFFFFF,1.8);key.position.set(-4,6,7);sc.add(key);const rim=new THREE.DirectionalLight(0xBFEFF2,1.3);rim.position.set(5,1,-5);sc.add(rim);
  const R=RR,layers=[[.2,.14],[.38,.115],[.56,.085]].map(([rad,size])=>{const g=new THREE.BufferGeometry(),p=new Float32Array(RN*R*3);
   for(let i=0;i<RN;i++)for(let j=0;j<R;j++)p.set([(i/(RN-1)-.5)*4.4,Math.cos(j/R*6.283)*rad,Math.sin(j/R*6.283)*rad],(i*R+j)*3);
   g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(RN*R*3),3));
   const m=new THREE.Points(g,new THREE.PointsMaterial({size,map:dotTex,vertexColors:true,transparent:true,opacity:bg?.5:.95,depthWrite:false,sizeAttenuation:true}));m.frustumCulled=false;grp.add(m);return m});
  const shell=new THREE.Mesh(new THREE.CylinderGeometry(.78,.78,4.5,96,1,true),new THREE.MeshPhysicalMaterial({color:0x2E7E8F,roughness:.22,metalness:.05,clearcoat:.7,clearcoatRoughness:.32,transparent:true,opacity:bg?.08:.32,side:THREE.DoubleSide,depthWrite:false}));shell.rotation.z=Math.PI/2;grp.add(shell);
  const halo=new THREE.Mesh(new THREE.TorusGeometry(.82,.012,8,90),new THREE.MeshBasicMaterial({color:0x0FA3B1,transparent:true,opacity:.4,depthWrite:false}));halo.rotation.y=Math.PI/2;halo.position.x=-2.25;grp.add(halo);
  const dp=new Float32Array(380*3).map(()=>(Math.random()-.5)*7);const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(dp,3));const dust=new THREE.Points(dg,new THREE.PointsMaterial({size:.02,map:dotTex,color:0x9ADFE8,transparent:true,opacity:.5,depthWrite:false}));dust.frustumCulled=false;sc.add(dust);
  let id,t=0,inView=false;const rs=()=>{ren.setSize(W(),H());cam.aspect=W()/H();cam.updateProjectionMatrix()};const io=new IntersectionObserver(([e])=>{inView=e.isIntersecting},{rootMargin:'160px'});io.observe(el);addEventListener('resize',rs);
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches,sh=new Float32Array(RR);
  const smp=(arr,i)=>{const p=i/(RN-1)*(N-1),i0=Math.min(N-2,Math.floor(p)),w=p-i0;return arr[i0]*(1-w)+arr[i0+1]*w};
  const loop=()=>{if(!inView){id=requestAnimationFrame(loop);return}t+=.016;if(!still)grp.rotation.y=Math.sin(t*.22)*.55;const f=fr.current,k=bg?.62:1;
   for(let j=0;j<RR;j++)sh[j]=.6+.4*Math.sin(j/RR*6.283-grp.rotation.y);
   layers.forEach((m,li)=>{const c=m.geometry.attributes.color,fld='uCS'[li],dv=[3,1,2][li],col=[[.1,.8,.95],[.12,.58,.68],[.5,.66,.72]][li];
    for(let i=0;i<RN;i++){let v;if(f)v=smp(f[fld],i)/dv;else v=.32+.28*Math.sin(i*.3-t*(li+1.4));v=Math.min(1,Math.max(0,v))*k;
     for(let j=0;j<RR;j++){const b=sh[j];c.setXYZ(i*RR+j,col[0]*v*b,col[1]*v*b,col[2]*v*b)}}
    c.needsUpdate=true});
   halo.material.opacity=.14+.1*Math.sin(t*2);ren.render(sc,cam);id=requestAnimationFrame(loop)};loop();
  return()=>{cancelAnimationFrame(id);io.disconnect();removeEventListener('resize',rs);sc.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())});ren.dispose();if(ren.domElement.parentNode===el)el.removeChild(ren.domElement)}});
 return <div ref={host} aria-hidden className={bg?'':'tissue'} style={bg?{position:'fixed',inset:0,zIndex:0,pointerEvents:'none',background:'#E4F3F6'}:{height}}/>}

const Sl=({l,v,set,min,max,step,disabled=false,tip})=><label title={tip}>{l}: <b>{v}</b><input type="range" {...{min,max,step}} value={v} disabled={disabled} onChange={e=>set(+e.target.value)}/></label>;
const Gr=({title,data,keys,h=150})=><div className="chart-panel" style={{marginBottom:12}}><div className="chart-title">{title}</div><ResponsiveContainer width="100%" height={h}><LineChart data={data} margin={{top:8,right:12,left:-20,bottom:0}}><CartesianGrid stroke="rgba(15,91,107,.08)" vertical={false}/><XAxis dataKey="t" type="number" domain={[0,10]} stroke="#7C9AA1" tickLine={false} axisLine={{stroke:'rgba(15,91,107,.14)'}}/><YAxis stroke="#7C9AA1" tickLine={false} axisLine={false}/><Tooltip contentStyle={{background:'#fff',border:'1px solid rgba(15,91,107,.2)',borderRadius:12}}/>{keys.map(k=><Line key={k[0]} dataKey={k[0]} name={k[2]||k[0]} stroke={k[1]} dot={false} strokeWidth={2} isAnimationActive={false}/>)}</LineChart></ResponsiveContainer></div>;

/* ---------- the story ---------- */
const clamp01=x=>Math.max(0,Math.min(1,x));
const BUD=[0,2,1.5,1.15]; /* total-cost budget as a multiple of the optimizer's J */
const D={u:UMIN,b:BUD};
const CH=[
 {t:'Make the signal stop',sub:'the bump is over — the signal is not',xs:.5,I0:2,
  story:'Sam bumped a thumb. The bump is over, but the pain signal in the model stays high. Press the brain\'s brake at the right time and strength so it calms down.',
  hint0:'Start the brake right as the bump lands (t ≈ 1) and keep it on through t ≈ 4. Gentle and long beats hard and short.',
  try:{s:1,d:4,tS:1,xc:.5},
  ok:(r,o)=>r.uT<UMIN},
 {t:'Do not wear out the brake',sub:'the brake gets tired (S)',xs:.5,I0:2,
  story:'Press too hard or too long and the brake wears out — that is the tiredness hypothesis S. Calm the signal without wasting effort. A new slider just unlocked: brake duration.',
  hint0:'Watch S — if it climbs, your brake is undoing itself. Try a softer press that lasts the whole bump window.',
  try:{s:.9,d:4,tS:1,xc:.5},
  ok:(r,o)=>r.uT<UMIN&&r.J<=2*o.J},
 {t:'The bump moved. Aim the brake.',sub:'stimulus moved to x = 0.3',xs:.3,I0:2,
  story:'New day, same thumb: the bump moved to x = 0.3. Another slider unlocked — aim the brake in space, not just time.',
  hint0:'The bump moved to x = 0.3. Slide the brake position there, then reuse the timing that worked before.',
  try:{s:.9,d:4,tS:1,xc:.3},
  ok:(r,o)=>r.uT<UMIN&&r.J<=1.5*o.J},
 {t:'Beat the Optimizer',sub:'get close to J*',xs:.7,I0:2,
  story:'x = 0.7, and the last slider unlocked: adaptive mode. The in-browser optimizer has a number in mind — get your total cost J as close as you can.',
  hint0:'The optimizer\'s J is computed live below. Try strength ≈ 1.1, start ≈ 1, duration ≈ 3.5 at x = 0.7, then fine-tune in small steps.',
  try:{s:1.1,d:3.5,tS:1,xc:.7},
  ok:(r,o)=>r.uT<UMIN&&r.J<=1.15*o.J}];
const LV=CH;
const M=[['peak','Peak activity u'],['uT','Final activity u(T)'],['iu','Integrated activity'],['pen','Adaptation penalty'],['eff','Control effort cost'],['J','Total cost J']];
const RANKS=[[92,'Optimizer Whisperer'],[75,'Principal Investigator'],[55,'Researcher'],[35,'Lab Assistant'],[0,'Intern']];
const BADGES={
 gentle:{t:'Gentle Touch',d:'Passed a chapter with control effort as the smallest cost term.'},
 timing:{t:'Perfect Timing',d:'Passed with the brake covering most of the bump window (t ≈ 1–4).'},
 fatigue:{t:'Fatigue Dodger',d:'Passed while peak S stayed well below the optimizer\'s.'},
 close:{t:'Close Call',d:'Got within ~10% of the optimizer\'s total cost J.'}};
const pick=(arr,k)=>arr[Math.abs(k)%arr.length];
const SAM_LINES={
 idle:['Ready?','This is my face. Try not to bump it again.','Day one. The model is judging me.'],
 up:['Signal is climbing — here we go.','Ooh, it is waking up.','Here comes the spike.'],
 down:['Easing off — that is better.','Coming down, coming down.','The spike is backing off.'],
 okay:['Watching the numbers.','Still deciding in here.','Hmm. Interesting.'],
 worried:['The signal is still partying. Rude.','Still up there. Rude.','It is not leaving. At all.'],
 relaxed:['Okay, that is a dull throb. I can live with that.','Down to a faint flicker. We did a thing.','Signal clocked out. My thumb sends its regards.'],
 happy:['Now that is a happy model.','Look at it go. Calm.','Peak performance. Barely.'],
 tired:['Whoa, that brake was strong. My brake is tired.','Sam felt that.','The brake needs a lie-down.'],
 win:['Chapter complete. I am basically fine.','We did it. The signal is resting.','Tell the committee I said wow.']};
const MOOD_LABEL={idle:'calm and waiting',up:'concerned while the signal rises',down:'relieved as the signal falls',okay:'neutral',worried:'worried',relaxed:'relaxed',happy:'happy',tired:'tired',win:'celebrating'};
const NOCY=[
 'Fascinating. The tissue remains politely unimpressed.',
 'Noted for the methods section: the thumb disagrees.',
 'Bold strategy. The optimizer is taking notes.',
 'In other news, S remains a hypothesis and is proud of it.',
 'The data is in. My eyebrows remain neutral.',
 'Every run is real compute. Every joke is free.',
 'I have seen stronger brakes on a bicycle. A stressed bicycle.',
 'The cost function believes in second chances. A little.',
 'Reminder: this is a model of a model of a hypothesis.',
 'If the signal will not leave, neither does the line item.'];

/* ---------- characters ---------- */
/* Sam: a made-up face in a round glass frame. Moods crossfade (<0.5s); eyes blink via CSS;
   prefers-reduced-motion makes the global rule collapse transitions, so faces just switch. */
function SamFace({mood}){
 const F=({m,children})=><g style={{opacity:mood===m?1:0,transition:'opacity .45s ease'}}>{children}</g>;
 const eo=(x,y,r=4.2)=><g className="eo"><circle cx={x} cy={y} r={r} fill="#0C3A44"/><circle cx={x+1.4} cy={y-1.4} r="1.3" fill="#fff" opacity=".85"/></g>;
 const eh=(x,y)=><path d={`M${x-5} ${y+1} Q${x} ${y-4.5} ${x+5} ${y+1}`} stroke="#0C3A44" strokeWidth="2.6" fill="none" strokeLinecap="round"/>;
 const el=(x,y)=><path d={`M${x-5} ${y-1} Q${x} ${y+3.5} ${x+5} ${y-1}`} stroke="#0C3A44" strokeWidth="2.6" fill="none" strokeLinecap="round"/>;
 const spark=(x,y,c)=> <path d={`M${x} ${y-6} L${x+1.8} ${y-1.8} L${x+6} ${y} L${x+1.8} ${y+1.8} L${x} ${y+6} L${x-1.8} ${y+1.8} L${x-6} ${y} L${x-1.8} ${y-1.8} Z`} fill={c}/>;
 const sweat=<path d="M91 38 q6.5 9 0 13 q-6.5 -4 0 -13" fill="#8FD0E8" stroke="#5FA8CC" strokeWidth="1.2"/>;
 const grin=<g><path d="M47 74 Q60 97 73 74 Q60 84 47 74 Z" fill="#0F5B6B" stroke="#0C3A44" strokeWidth="2"/><path d="M52 79 Q60 85 68 79" stroke="#7FD4DE" strokeWidth="2" fill="none" strokeLinecap="round"/></g>;
 const thumbsup=<g transform="translate(84,80) rotate(-14)"><rect x="0" y="14" width="30" height="36" rx="10" fill="#2E7E8F" stroke="#0C3A44" strokeWidth="2"/><rect x="-9" y="4" width="15" height="28" rx="7" fill="#2E7E8F" stroke="#0C3A44" strokeWidth="2"/><rect x="5" y="46" width="20" height="9" rx="4" fill="#0FA3B1" stroke="#0C3A44" strokeWidth="2"/></g>;
 return <svg className="samface" viewBox="0 0 120 120" role="img" aria-label={'Sam looks ' + (MOOD_LABEL[mood]||'calm')}>
  <defs><linearGradient id="samGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".9"/><stop offset="1" stopColor="#DFF2F5" stopOpacity=".5"/></linearGradient>
  <linearGradient id="samRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0FA3B1"/><stop offset="1" stopColor="#2E7E8F"/></linearGradient></defs>
  <circle cx="60" cy="60" r="57" fill="url(#samGlass)" stroke="url(#samRing)" strokeWidth="4"/>
  <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="1.2"/>
  <rect x="27" y="18" width="66" height="82" rx="30" fill="#F2FAFB" stroke="#2E7E8F" strokeWidth="3"/>
  <ellipse cx="37" cy="72" rx="6" ry="3.4" fill="#C9B8E8" opacity=".4"/><ellipse cx="83" cy="72" rx="6" ry="3.4" fill="#C9B8E8" opacity=".4"/>
  {/* calm, waiting */}
  <F m="idle"><g stroke="#42696F" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M38 48 Q45 45.5 52 48"/><path d="M82 48 Q75 45.5 68 48"/></g>{eo(45,60)}{eo(75,60)}<path d="M53 80 Q60 82.5 67 80" stroke="#42696F" strokeWidth="2.4" fill="none" strokeLinecap="round"/></F>
  {/* signal rising: brows tighten, eyes squeeze */}
  <F m="up"><g stroke="#42696F" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M38 51 L52 47"/><path d="M82 51 L68 47"/></g><ellipse cx="45" cy="60" rx="4" ry="2.5" fill="#0C3A44"/><ellipse cx="75" cy="60" rx="4" ry="2.5" fill="#0C3A44"/><path d="M54 82 Q60 79 66 82" stroke="#42696F" strokeWidth="2.4" fill="none" strokeLinecap="round"/></F>
  {/* signal falling: face softens */}
  <F m="down"><g stroke="#42696F" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M38 46 Q45 43.5 52 46"/><path d="M82 46 Q75 43.5 68 46"/></g>{eo(45,60)}{eo(75,60)}<path d="M52 79 Q60 84.5 68 79" stroke="#42696F" strokeWidth="2.4" fill="none" strokeLinecap="round"/></F>
  {/* neutral while deciding */}
  <F m="okay"><g stroke="#42696F" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M39 48.5 L51 48.5"/><path d="M81 48.5 L69 48.5"/></g>{eo(45,60)}{eo(75,60)}<path d="M54 81 Q60 82 66 81" stroke="#42696F" strokeWidth="2.4" fill="none" strokeLinecap="round"/></F>
  {/* final signal still high: worried + sweat */}
  <F m="worried"><g stroke="#42696F" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M38 51 Q45 45 52 49"/><path d="M82 51 Q75 45 68 49"/></g>{eo(45,60)}{eo(75,60)}<path d="M52 82 Q56 79 60 82 Q64 85 68 82" stroke="#42696F" strokeWidth="2.4" fill="none" strokeLinecap="round"/>{sweat}</F>
  {/* final signal low: relaxed smile */}
  <F m="relaxed"><g stroke="#42696F" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M38 47 Q45 44.5 52 47"/><path d="M82 47 Q75 44.5 68 47"/></g>{eo(45,60)}{eo(75,60)}<path d="M51 79 Q60 86 69 79" stroke="#42696F" strokeWidth="2.6" fill="none" strokeLinecap="round"/></F>
  {/* low signal + close to optimizer: happy + sparkles */}
  <F m="happy">{spark(22,30,'#0FA3B1')}{spark(98,26,'#8E7CC3')}<g stroke="#42696F" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M38 46 Q45 43.5 52 46"/><path d="M82 46 Q75 43.5 68 46"/></g>{eh(45,60)}{eh(75,60)}<path d="M50 76 Q60 90 70 76" stroke="#42696F" strokeWidth="3" fill="none" strokeLinecap="round"/></F>
  {/* too much effort: tired face */}
  <F m="tired"><g stroke="#42696F" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M39 52.5 L51 52"/><path d="M81 52.5 L69 52"/></g>{el(45,59)}{el(75,59)}<path d="M54 83 Q60 85 66 83" stroke="#42696F" strokeWidth="2.4" fill="none" strokeLinecap="round"/></F>
  {/* level complete: big smile + thumbs up */}
  <F m="win">{spark(22,30,'#0FA3B1')}{spark(98,26,'#8E7CC3')}{eh(45,60)}{eh(75,60)}{grin}{thumbsup}</F>
 </svg>}
function Thermo({pt,mx}){
 const v=pt?pt.u:0,top=Math.max(mx||1,.5),pct=clamp01(v/top)*100,tick=clamp01(UMIN/top)*100;
 const col=pct<33?'#0FA3B1':pct<66?'#8E7CC3':'#E58BB4';
 return <div className="thermo" role="img" aria-label={'Pain signal (model): ' + v.toFixed(2)}>
  <div className="thermo-tube"><div className="thermo-fill" style={{'--p':pct+'%','--c':col}}/><div className="thermo-tick" style={{'--tk':tick+'%'}} title="calm line ≈ 0.38"/></div>
  <div className="thermo-label"><b>{v.toFixed(2)}</b><span>Pain signal (model)</span></div>
 </div>}
function SamCard({mood,line,nocy,pt,mx}){
 return <div className="panel sam-card"><div className="panel-title"><h3>Sam</h3><small>made-up character · model face</small></div>
  <div className="sam-body"><SamFace mood={mood}/>
   <div className="sam-talk"><div className="bubble"><p>{line}</p></div>{nocy&&<div className="nocy-line">Dr. Nocy: {nocy}</div>}</div>
   <Thermo pt={pt} mx={mx}/></div></div>}

function captionAt(s){
 const t=s.t;
 if(t<TON-.2)return 'Pre-bump calm. The hammer has not landed yet.';
 if(t<=TOFF+.2)return s.W>0.05?'Bump! The signal is spiking — and the brake is on.':'Bump! Signal spiking, no brake yet.';
 if(s.u>0.6)return 'Bump is over, but u will not clock out — that is the persistence problem.';
 if(s.u<0.4)return 'Bump is over and u is drifting back toward baseline.';
 if(s.S>1)return 'The brake is tired — S is high and weakening C.';
 return 'Quiet-ish. The fields are settling.';}

function hintFor(lv,r,o,best){
 if(!o)return 'The optimizer is still computing — one sec.';
 if(!r)return LV[lv].hint0;
 const act=r.J-r.pen-r.eff,dom=act>=r.pen&&act>=r.eff?'activity':r.pen>=r.eff?'fatigue':'effort';
 if(lv===0)return r.uT<D.u?'It held — now try easing the brake and see if it still calms down.':dom==='effort'?'The brake is stomping — ease the strength and let it run longer.':dom==='fatigue'?'S built up and undid the brake — try a gentler, longer press instead of a hard shove.':'The signal is still parked high — start the brake as the bump lands (t ≈ 1) and keep it on through t ≈ 4.';
 if(lv===1){if(r.uT>=D.u)return 'First calm the signal, then worry about the bill.';
  return r.J<=D.b[1]*o.J?'Within budget — now shave effort for a better score.':dom==='fatigue'?'J is inflated by the fatigue term — shorten the brake or start it later.':dom==='effort'?'Effort is the biggest line item — lower the strength.':'Activity is still costly — hold the brake through the whole bump window.'}
 if(lv===2){if(Math.abs(r.xc-.3)>.15)return 'The bump moved to x = 0.3 — slide the brake position there, not the middle.';
  return r.J<=D.b[2]*o.J?'Nice — now nudge timing by 0.5 steps to shave cost.':'Right spot, wrong schedule — the optimizer brakes roughly t = 1 to 4.'}
 return r.J<=D.b[3]*o.J?'Boss status: nearly matching the optimizer. Fine-tune start and strength in small steps.':`Optimizer J ≈ ${o.opt.J.toFixed(2)}; your best so far is ${best?best.J.toFixed(2):'—'}. Try strength ≈ 1.1, start ≈ 1, duration ≈ 3.5 at x = 0.7.`}

export default function Challenge(){
 const[st,setSt]=useState(false),[lv,setLv]=useState(0),[unl,setUnl]=useState(0),[busy,setBusy]=useState(false),[O,setO]=useState(null);
 const[I0,setI0]=useState(2),[s,setS]=useState(1),[d,setD]=useState(3),[tS,setTS]=useState(1),[xc,setXc]=useState(.5),[mode,setMode]=useState('Constant');
 const[sAim,setSAim]=useState(true),sDir=useRef(1);
 const[run,setRun]=useState(null),[idx,setIdx]=useState(0),[play,setPlay]=useState(false),[hist,setHist]=useState([]),[cmp,setCmp]=useState([]),[rev,setRev]=useState(false);
 const[seen,setSeen]=useState([]),[badges,setBadges]=useState([]),[hintTxt,setHintTxt]=useState(''),[done,setDone]=useState([]),[opts,setOpts]=useState({});
 const L=LV[lv],P={I0,xs:L.xs};
 const load=n=>{setBusy(true);setRun(null);setRev(false);setO(null);setPlay(false);setI0(LV[n].I0);setXc(LV[n].xs);setSAim(true);sDir.current=1;setTimeout(()=>{const o=optimize({I0:LV[n].I0,xs:LV[n].xs});setOpts(x=>({...x,[n]:o}));setO(o);setBusy(false)},50)};
 const go=n=>{setLv(n);setI0(LV[n].I0);setHintTxt('');load(n)};
 useEffect(()=>{if(!play)return;const id=setInterval(()=>setIdx(i=>Math.min(i+1,(run?run.ser.length-1:i))),40);return()=>clearInterval(id)},[play,run]);
 useEffect(()=>{if(play&&run&&idx>=run.ser.length-1)setPlay(false)},[idx,play,run]);
 /* tower-stack style charge: strength sweeps 0→2→0 while aiming; press to lock, press again to re-aim */
 useEffect(()=>{if(!sAim)return;const id=setInterval(()=>setS(v=>{let n=v+sDir.current*.09;if(n>=2){n=2;sDir.current=-1}if(n<=0){n=0;sDir.current=1}return +n.toFixed(3)}),50);return()=>clearInterval(id)},[sAim]);
 /* controls unlock as the story goes on: duration ch.2, position ch.3, adaptive ch.4 */
 const params=()=>({s,d:lv>=1?d:4,tS,xc:lv>=2?xc:L.xs,mode:lv>=3?mode:'Constant'});
 const exec=(ov={})=>{if(!O)return;const p={...params(),...ov};setSAim(false);
  if(lv<1)p.d=4;if(lv<2)p.xc=L.xs;if(lv<3)p.mode='Constant';
  const fn=p.mode==='Adaptive'?(t,um)=>t>=p.tS&&t<=p.tS+p.d?p.s*Math.min(1.5,um):0:win(p.tS,p.d,p.s);
  const r=sim(P,{fn,xc:p.xc});
  const e={...r,id:hist.length+1,lv,tS:p.tS,d:p.d,s:p.s,xc:p.xc,mode:p.mode,score:Math.round(100*Math.min(1,O.opt.J/r.J))};
  setRun(e);setHist(x=>[...x,e]);setIdx(0);setPlay(true);setHintTxt('');
  if(L.ok(r,O.opt)){setDone(x=>x.includes(lv)?x:[...x,lv]);
   const ms=Math.max(...r.ser.map(q=>q.S)),oms=Math.max(...O.opt.ser.map(q=>q.S));
   const earn=[];
   if(r.eff<=0.25*r.J)earn.push('gentle');
   if(p.tS<=1.5&&p.tS+p.d>=3.5&&p.tS+p.d<=4.6)earn.push('timing');
   if(ms<0.6*oms)earn.push('fatigue');
   if(r.J<=1.1*O.opt.J&&r.uT<UMIN)earn.push('close');
   if(earn.length)setBadges(x=>[...x,...earn.filter(b=>!x.includes(b))]);}
  else if(r.J<=1.1*O.opt.J&&r.uT<UMIN)setBadges(x=>x.includes('close')?x:[...x,'close'])};
 const tryThis=()=>{const t=L.try;setS(t.s);setD(t.d);setTS(t.tS);setXc(t.xc);setMode(t.mode||'Constant');setSAim(false);exec({s:t.s,d:t.d,tS:t.tS,xc:t.xc,mode:t.mode||'Constant'})};
 const score=r=>O?Math.round(100*Math.min(1,O.opt.J/r.J)):0;
 const mine=hist.filter(x=>x.lv===lv),bestE=mine.reduce((a,b)=>!a||b.J<a.J?b:a,null),lastE=mine[mine.length-1]||null;
 const passed=bestE&&O&&L.ok(bestE,O.opt);
 const bestScore=hist.reduce((a,b)=>Math.max(a,b.score||0),0),rankTitle=(RANKS.find(([t])=>bestScore>=t)||RANKS[4])[1];
 const cur=run?run.fr[Math.min(idx,run.fr.length-1)]:null,base=O?O.base.fr[Math.min(idx,O.base.fr.length-1)]:null;
 const pt=run?run.ser[Math.min(idx,run.ser.length-1)]:null;
 const maxU=Math.max(O?O.base.peak:1,run?run.peak:0,1);
 const data=run?run.ser.slice(0,idx+1).map((p,i)=>({...p,...Object.fromEntries(cmp.map(id=>[`u${id}`,hist.find(x=>x.id===id).ser[i]?.u]))})):[];
 const cols=[run&&['Your run',run],O&&['No control',O.base],O&&[`Best constant (W=${O.ca.toFixed(1)})`,O.cst],O&&['Optimizer',O.opt]].filter(Boolean);
 const meter=(()=>{if(!run||!O)return 0;const uP=clamp01((O.base.uT-run.uT)/(O.base.uT-D.u));
  if(lv===0)return uP;return Math.min(uP,clamp01(D.b[lv]*O.opt.J/run.J))})();
 const meterTxt=run&&O?(L.ok(run,O.opt)?'Chapter objective met — nicely braked.':meter>.66?'Close — keep tuning.':meter>.33?'Signal improving.':'Still early — the signal is loud.'):!run?'Run an experiment to see your meter.':'Computing…';
 const stars=run?score(run)>=90?5:score(run)>=70?4:score(run)>=50?3:score(run)>=30?2:1:0;
 /* Sam's mood comes only from the real simulation numbers */
 const uNow=pt?pt.u:0,uAgo=run?run.ser[Math.max(0,idx-6)].u:uNow;
 const live=!!run&&(play||idx<run.ser.length-1);
 const mood=(()=>{if(!run)return'idle';
  if(live)return uNow-uAgo>.05?'up':uNow-uAgo<-.05?'down':'okay';
  if(O&&L.ok(run,O.opt))return'win';
  if(run.uT>UMIN)return'worried';
  const act=run.J-run.pen-run.eff;
  if(run.eff>act&&run.eff>run.pen&&run.eff>.012)return'tired';
  if(run.uT<.25&&O&&run.J<=1.3*O.opt.J)return'happy';
  return'relaxed'})(),
  samLine=run?pick(SAM_LINES[mood]||SAM_LINES.okay,run.id+lv):'Ready?',
  nocyLine=run?pick(NOCY,run.id*5+lv*11):pick(NOCY,lv*7+3);
 return <section><div className="section-head"><div className="section-index">07</div><div><div className="eyebrow">The Lab · interactive scenario</div><h2>Can you beat the optimizer?</h2><p className="lead">You are the research assistant. Sam's bump is over, but the pain signal won't switch off. Design the brain's brake so it calms down — without wasting effort.</p></div></div>
 {!st?<div className="challenge-hero"><div className="eyebrow">Chapter 0 · orientation</div>
 <p className="editorial" style={{fontSize:'1.12rem'}}>Sam bumped a thumb. The bump is over, but the pain signal u in this model stays high — it is stuck in a persistent state. You are the lab helper: press the brain's brake (descending inhibition C) at the right time and strength so the signal calms down. Press too hard and you waste effort — the brake can even wear out (the tiredness hypothesis S).</p>
 <p className="note">Sam is made up — the numbers are examples, not patient data. The pain signal u is not the same as real pain. "Brake tiredness" (S) is only an idea the model explores. The optimizer here is a simple version that runs in the browser, not the paper's solver. This is for learning — not medical advice. Be kind: no jokes about real people in pain. If you or someone you know is in pain, talk to a health professional.</p>
 <button className="cta" onClick={()=>{setSt(true);go(0)}}>Clock in — start the experiment</button></div>:<>
 <div className="row" style={{justifyContent:'flex-end',gap:8,marginBottom:6}}><span className="badge rank" title="Best score so far: optimizer J ÷ your J, ×100"><i/>Rank · {rankTitle}</span>{badges.map(b=><span key={b} className="badge" title={BADGES[b].d}><i/>{BADGES[b].t}</span>)}</div>
 <div className="level-tabs">{LV.map((l,j)=><button key={j} className={(lv===j?'on':'')+(j>unl?' lock':'')} disabled={j>unl} aria-pressed={lv===j} onClick={()=>go(j)}><b>Ch. {j+1} · {l.t}</b><small>{l.sub}{done.includes(j)?' · ✓':j>unl?' · locked':''}</small></button>)}</div>
 <div className="progress-track" style={{margin:'-6px 0 18px'}}><div className="progress-fill" style={{'--w':Math.max(4,done.length/4*100)+'%'}}/></div>
 {!seen.includes(lv)&&<div className="story-card"><div className="eyebrow">Chapter {lv+1} of 4</div><h3>{LV[lv].t}</h3><p className="editorial">{LV[lv].story}</p><div className="row"><button className="cta" onClick={()=>setSeen(x=>[...x,lv])}>Let's go</button><small className="muted">Pass: u(T) below {D.u.toFixed(2)}{lv>0?` and J within ${D.b[lv]}× the optimizer`:''}.</small></div></div>}
 <div className="panel" style={{marginBottom:18}}><div className="panel-title"><h3>Chapter objective</h3><small>{busy?'computing optimizer…':'ready'}</small></div><p className="editorial" style={{margin:0}}>{L.sub}. {lv===0?'Get final activity u(T) below the unstable level ≈ 0.38.':lv===3?'Get total cost J as close to the optimizer as you can.':`Get u(T) below ${D.u.toFixed(2)} with J ≤ ${D.b[lv]}× the optimizer's J.`}</p>{O&&lv>0&&<p className="note blue" style={{margin:'10px 0 0'}}>Cost budget: J ≤ {(D.b[lv]*O.opt.J).toFixed(3)} · optimizer J {O.opt.J.toFixed(3)} × {D.b[lv]}</p>}{busy&&<p className="note blue" style={{marginBottom:0}}>Computing optimizer on the real model…</p>}</div>
 <div className="grid grid-2" style={{marginBottom:18}}><div className="panel"><div className="panel-title"><h3>Your run · tissue view</h3><small>u · C · S along x</small></div><Tissue3D frame={cur}/><p className="small" style={{marginTop:8}}><span style={{color:'#0FA3B1'}}>● turquoise core: u activity</span> · <span style={{color:'#2E7E8F'}}>● deep-teal ring: C descending inhibition</span> · <span style={{color:'#7C9AA1'}}>● muted shell: S adaptation buildup</span>. Sam's card beside it shows a model face driven by the same numbers — it is not a real person's feelings.</p></div>
 <SamCard mood={mood} line={samLine} nocy={nocyLine} pt={pt} mx={maxU}/>
 <div className="panel" style={{marginBottom:18,gridColumn:'1/-1'}}><div className="panel-title"><h3>Brake controls</h3><small>1D model</small></div>{lv>=3&&<div className="tabs">{['Constant','Adaptive'].map(m=><button key={m} aria-pressed={mode===m} className={mode===m?'on':''} onClick={()=>setMode(m)}>{m}</button>)}</div>}
  <Sl l="Bump intensity I0 (fixed this chapter)" v={I0} set={()=>{}} min={0} max={4} step={.1} disabled tip="Strength of Sam's bump. Fixed per chapter."/>
  <div className="charge">
   <div className="charge-head"><label style={{margin:0}}>Brake strength</label><b className="mono">{s.toFixed(2)}</b></div>
   <div className="charge-track" role="meter" aria-valuemin={0} aria-valuemax={2} aria-valuenow={+s.toFixed(2)} aria-label="Brake strength, sweeping value"><div className="charge-fill" style={{width:(s/2*100)+'%'}}/><div className="charge-thumb" style={{left:(s/2*100)+'%'}}/></div>
   <button className="charge-btn" aria-pressed={!sAim} onClick={()=>setSAim(a=>!a)}>{sAim?'Press to set the brake':'Re-aim — hand slipped?'}</button>
   <p className="small" style={{margin:'8px 0 0'}}>{sAim?'Sweeping 0 → 2 → 0 on its own. Press the button to lock a value.':'Locked. Press again to sweep a new value.'}</p>
  </div>
  {lv>=1?<Sl l="Brake duration" v={d} set={setD} min={.5} max={8} step={.5} tip="How long the brake stays on once started."/>:<p className="small" style={{margin:'10px 0 0'}}>Brake duration unlocks in chapter 2.</p>}
  {lv>=2?<Sl l="Brake position x" v={xc} set={setXc} min={0} max={1} step={.05} tip="Where along the tissue the brake is centered. Match it to the bump."/>:<p className="small" style={{margin:'10px 0 0'}}>Brake position unlocks in chapter 3.</p>}
  <Sl l="When to start" v={tS} set={setTS} min={0} max={6} step={.5} tip="Time the brake engages. The bump window is t = 1 to 4."/>
  <p className="note">Control is capped at Wmax = 2. Adaptive mode (chapter 4) scales strength with the live signal.</p>
  <div className="row"><button className="cta" onClick={()=>exec()} disabled={busy||!O}>Run experiment</button><button onClick={tryThis}>Try this</button><button onClick={()=>setHintTxt(hintFor(lv,bestE||lastE,O,bestE))}>Hint</button><button onClick={()=>{setIdx(0);if(run)setPlay(true)}}>Replay</button><button onClick={()=>{setRun(null);setPlay(false);setIdx(0)}}>Reset</button></div>
  {hintTxt&&<p className="note blue" style={{marginBottom:0}}><b>Dr. Nocy's hint:</b> {hintTxt}</p>}</div></div>
 <div className="panel"><div className="panel-title"><h3>Readouts</h3><small>live playback</small></div><Gr title="Pain signal u (peak over space) vs time" data={data} keys={[['u','#0FA3B1','this run'],...cmp.map((id,i)=>[`u${id}`,['#2E7E8F','#0C3A44','#7C9AA1'][i%3],`#${id}`])]}/><Gr title="Brake C (descending inhibition)" data={data} keys={[['C','#2E7E8F']]} h={110}/><Gr title="Brake tiredness S (hypothesis)" data={data} keys={[['S','#7C9AA1']]} h={110}/><Gr title="Brake command W(t)" data={data} keys={[['W','#0C3A44']]} h={110}/></div>
 {run&&<div className="panel" style={{marginTop:18}}><div className="panel-title"><h3>Replay</h3><small>slow motion · what just happened</small></div>
  <input type="range" min={0} max={run.ser.length-1} step={1} value={Math.min(idx,run.ser.length-1)} onChange={e=>{setIdx(+e.target.value);setPlay(false)}} aria-label="Replay position"/>
  <div className="row" style={{justifyContent:'space-between'}}><small className="mono">t = {run.ser[Math.min(idx,run.ser.length-1)].t.toFixed(1)}</small><small className="muted" style={{flex:1,textAlign:'right'}}>{captionAt(run.ser[Math.min(idx,run.ser.length-1)])}</small></div></div>}
 {run&&O&&<div className="panel" style={{marginTop:18}}><div className="panel-title"><h3>How did we do?</h3><small>latest run · chapter {lv+1}</small></div>
  <div className="meter-big"><div className="meter-track"><div className="meter-fill" style={{width:Math.max(3,meter*100)+'%'}}/></div><div className="row" style={{justifyContent:'space-between',marginTop:8}}><b>{Math.round(meter*100)}%</b><span className="small">{meterTxt}</span></div>
  {run&&<div className="stars" title={'Score ' + score(run) + ' / 100'} aria-label={stars + ' out of 5 stars'}>{'★'.repeat(stars)}{'☆'.repeat(5-stars)}</div>}</div>
  <details className="nums"><summary>Show the numbers</summary>
  <div style={{overflowX:'auto',marginTop:12}}><table className="tbl" style={{minWidth:540}}><thead><tr><th/><th>Your run</th>{cols.slice(1).map(c=><th key={c[0]}>{c[0]}</th>)}</tr></thead><tbody>{M.map(([k,n])=><tr key={k}><td>{n}</td>{cols.map(c=><td key={c[0]}>{c[1][k].toFixed(3)}</td>)}</tr>)}</tbody></table></div>
  {cols.map(c=><div key={c[0]} style={{margin:'8px 0'}}><small>{c[0]} · J</small><div className="bar" style={{'--w':Math.max(2,100*c[1].J/O.base.J)+'%'}}/></div>)}
  <div className="kpi" style={{marginTop:18}}><div><b>{run.J.toFixed(3)}</b><span>Total cost (J)</span></div><div><b>{O.opt.J.toFixed(3)}</b><span>Optimizer cost (J)</span></div><div><b>{score(run)}</b><span>Score /100</span></div><div><b>{run.uT.toFixed(3)}</b><span>Final u(T)</span></div></div>
  <p className="small" style={{marginTop:8}}>Cost ratio vs optimizer: {(run.J/O.opt.J).toFixed(2)}× · Score is optimizer J ÷ your J. Strongest inhibition is penalized through S and effort. {L.ok(run,O.opt)?<b className="pass">Chapter objective met.</b>:<b className="fail">Chapter objective not met yet.</b>}</p></details>
  <div className="row" style={{marginTop:14}}>{passed&&lv<3&&<button className="cta" onClick={()=>{setUnl(Math.max(unl,lv+1));go(lv+1)}}>Next chapter</button>}{lv===3&&bestE&&<button className="cta" onClick={()=>setRev(true)}>Submit best attempt &amp; reveal optimizer</button>}</div></div>}
 <div className="panel" style={{marginTop:18}}><div className="panel-title"><h3>Lab notebook</h3><small>{hist.length} runs stored</small></div><div className="experiment-log">{!hist.length&&<p className="muted">No experiments yet. Run one.</p>}{hist.map(e=><div key={e.id}><span>Ch{e.lv+1} {e.mode} s={e.s} d={e.d} t0={e.tS} x={e.xc} · J={e.J.toFixed(3)} u(T)={e.uT.toFixed(3)}{bestE&&e.id===bestE.id?' ★ best this chapter':''}</span><label style={{margin:0,display:'flex',gap:6,alignItems:'center'}}><input type="checkbox" checked={cmp.includes(e.id)} onChange={()=>setCmp(c=>c.includes(e.id)?c.filter(x=>x!==e.id):[...c,e.id].slice(-3))}/> compare</label><button onClick={()=>{const oo=opts[e.lv];if(oo){setLv(e.lv);setI0(LV[e.lv].I0);setXc(LV[e.lv].xs);setO(oo);setRun(e);setIdx(0);setPlay(true)}else go(e.lv)}}>Replay</button></div>)}</div>
  {hist.length>0&&<button style={{marginTop:14}} onClick={()=>{setHist([]);setCmp([]);setRun(null);setUnl(0);setLv(0);setDone([]);setBadges([]);load(0)}}>Reset the story</button>}</div>
 <p className="note" style={{marginTop:18}}>All numbers (J, peak u, final u, effort, S) are computed live by the in-browser simulation — nothing is scripted. Sam is fictional; u is modeled activity, not perceived pain; S is a hypothesis; the optimizer is an approximation. Educational model, not medical advice. If you or someone you know is in pain, talk to a health professional.</p>
</>}
 {rev&&O&&bestE&&<Reveal O={O} b={bestE}/>}</section>}

function Reveal({O,b}){const on=O.opt.ser.filter(p=>p.W>.1),t0=on[0]?.t,t1=on[on.length-1]?.t,mx=O.opt.ser.filter(p=>p.W>=1.99).length;
 const d=O.opt.ser.map((p,i)=>({t:p.t,opt:p.W,you:b.ser[i].W,uo:p.u,uy:b.ser[i].u}));
 return <div className="panel reveal-box" style={{marginTop:20}}><h2>The optimal strategy</h2>
 <Gr title="Brake command W(t): optimizer vs your best" data={d} keys={[['opt','#0FA3B1','optimizer'],['you','#2E7E8F','your best']]}/><Gr title="Activity u: optimizer vs your best" data={d} keys={[['uo','#0FA3B1','optimizer'],['uy','#2E7E8F','your best']]}/>
 <p><b>When:</b> the optimizer applied inhibition from t≈{t0} to t≈{t1} (bump window {TON}–{TOFF}). <b>Strength:</b> at Wmax for {(mx*.1).toFixed(1)} time units, otherwise lower. <b>Activity:</b> peak u {O.opt.peak.toFixed(2)} vs {O.base.peak.toFixed(2)} uncontrolled; final u {O.opt.uT.toFixed(3)}. <b>Adaptation:</b> peak S {Math.max(...O.opt.ser.map(p=>p.S)).toFixed(2)}, with fatigue penalized in J. <b>Cost:</b> your J {b.J.toFixed(3)} vs {O.opt.J.toFixed(3)} (score {Math.round(100*Math.min(1,O.opt.J/b.J))}).</p>
 <p><b>"The strongest control is not necessarily the best control. The objective is to balance activity suppression, adaptation, and control effort."</b></p><p className="note">Values come from this in-browser 1D approximation, not from the paper's reported results.</p></div>}
