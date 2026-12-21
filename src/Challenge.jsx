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

const Sl=({l,v,set,min,max,step,disabled=false})=><label>{l}: <b>{v}</b><input type="range" {...{min,max,step}} value={v} disabled={disabled} onChange={e=>set(+e.target.value)}/></label>;
const Gr=({title,data,keys,h=150})=><div className="chart-panel" style={{marginBottom:12}}><div className="chart-title">{title}</div><ResponsiveContainer width="100%" height={h}><LineChart data={data} margin={{top:8,right:12,left:-20,bottom:0}}><CartesianGrid stroke="rgba(15,91,107,.08)" vertical={false}/><XAxis dataKey="t" type="number" domain={[0,10]} stroke="#7C9AA1" tickLine={false} axisLine={{stroke:'rgba(15,91,107,.14)'}}/><YAxis stroke="#7C9AA1" tickLine={false} axisLine={false}/><Tooltip contentStyle={{background:'#fff',border:'1px solid rgba(15,91,107,.2)',borderRadius:12}}/>{keys.map(k=><Line key={k[0]} dataKey={k[0]} name={k[2]||k[0]} stroke={k[1]} dot={false} strokeWidth={2} isAnimationActive={false}/>)}</LineChart></ResponsiveContainer></div>;
const LV=[
 {n:'Level 1 · Stop the signal',o:'Prevent the persistent high-activity state: final u below the unstable level ≈0.38.',xs:.5,I0:2,m:null,ok:(r,o)=>r.uT<UMIN},
 {n:'Level 2 · The fatigue problem',o:'Prevent persistence with total cost J within 2× the optimizer\'s.',xs:.5,I0:2,m:2,ok:(r,o)=>r.uT<UMIN&&r.J<=2*o.J},
 {n:'Level 3 · Spatial control',o:'Stimulus is off-centre (x = 0.3). Move the control there. J within 1.5× optimum.',xs:.3,I0:2,m:1.5,ok:(r,o)=>r.uT<UMIN&&r.J<=1.5*o.J},
 {n:'Final · Beat the optimizer',o:'Stimulus at x = 0.7. Get J as close as you can to the optimizer, then submit.',xs:.7,I0:2,m:1.15,ok:(r,o)=>r.uT<UMIN&&r.J<=1.15*o.J}];
const M=[['peak','Peak activity u'],['uT','Final activity u(T)'],['iu','Integrated activity'],['pen','Adaptation penalty'],['eff','Control effort cost'],['J','Total cost J']];

export default function Challenge(){
 const[st,setSt]=useState(false),[lv,setLv]=useState(0),[unl,setUnl]=useState(0),[busy,setBusy]=useState(false),[O,setO]=useState(null);
 const[I0,setI0]=useState(2),[s,setS]=useState(1),[d,setD]=useState(3),[tS,setTS]=useState(1),[xc,setXc]=useState(.5),[mode,setMode]=useState('Constant');
 const[run,setRun]=useState(null),[idx,setIdx]=useState(0),[play,setPlay]=useState(false),[hist,setHist]=useState([]),[cmp,setCmp]=useState([]),[rev,setRev]=useState(false);
 const L=LV[lv],P={I0,xs:L.xs};
 const load=n=>{setBusy(true);setRun(null);setRev(false);setO(null);setPlay(false);setI0(LV[n].I0);setXc(LV[n].xs);setTimeout(()=>{setO(optimize({I0:LV[n].I0,xs:LV[n].xs}));setBusy(false)},50)};
 const go=n=>{setLv(n);setI0(LV[n].I0);load(n)};
 useEffect(()=>{if(!play)return;const id=setInterval(()=>setIdx(i=>Math.min(i+1,(run?run.ser.length-1:i))),40);return()=>clearInterval(id)},[play,run]);
 useEffect(()=>{if(play&&run&&idx>=run.ser.length-1)setPlay(false)},[idx,play,run]);
 const exec=()=>{const start=tS;
  const fn=mode==='Adaptive'?(t,um)=>t>=start&&t<=start+d?s*Math.min(1.5,um):0:win(start,d,s);
  const r=sim(P,{fn,xc});const e={...r,id:hist.length+1,lv,label:`#${hist.length+1} ${mode} s=${s} d=${d} t0=${start} x=${xc}`};
  setRun(e);setHist(x=>[...x,e]);setIdx(0);setPlay(true)};
 const score=r=>O?Math.round(100*Math.min(1,O.opt.J/r.J)):0;
 const mine=hist.filter(x=>x.lv===lv),bestE=mine.reduce((a,b)=>!a||b.J<a.J?b:a,null);
 const passed=bestE&&O&&L.ok(bestE,O.opt);
 const cur=run?run.fr[Math.min(idx,run.fr.length-1)]:null,base=O?O.base.fr[Math.min(idx,O.base.fr.length-1)]:null;
 const data=run?run.ser.slice(0,idx+1).map((p,i)=>({...p,...Object.fromEntries(cmp.map(id=>[`u${id}`,hist.find(x=>x.id===id).ser[i]?.u]))})):[];
 const cols=[run&&['Your run',run],O&&['No control',O.base],O&&[`Best constant (W=${O.ca.toFixed(1)})`,O.cst],O&&['Optimizer',O.opt]].filter(Boolean);
 return <section><div className="section-head"><div className="section-index">07</div><div><div className="eyebrow">Interactive experiment</div><h2>Can you beat the optimizer?</h2><p className="lead">Become the researcher. Experiment with descending inhibition, control neural activity, and discover the optimal intervention strategy.</p></div></div>
 {!st?<div className="challenge-hero"><p className="editorial" style={{fontSize:'1.12rem'}}>A stimulus triggers strong nociceptive activity u. Descending inhibition C can suppress it, but sustained inhibition also builds a modeled adaptation state S ("inhibitory fatigue", a hypothesis). Find a control W that balances activity, adaptation and effort.</p>
 <div className="eq" style={{margin:'20px 0'}}>J = ∬ [q u² + 0.1 S² + (ε/2) W²]</div>
 <p className="note">Educational 1D simulation of the paper's equations with illustrative, nondimensional parameters. The "optimizer" here is a derivative-free search on the same discrete cost, not the paper's adjoint L-BFGS-B solver or its reported numbers. 3D tissue is a conceptual visualization; u is not perceived pain.</p>
 <button className="cta" onClick={()=>{setSt(true);go(0)}}>Start challenge</button></div>:<>
 <div className="level-tabs">{LV.map((l,j)=><button key={j} className={(lv===j?'on':'')+(j>unl?' lock':'')} disabled={j>unl} aria-pressed={lv===j} onClick={()=>go(j)}><b>{l.n}</b><small>{l.o}{j>unl?' · locked':''}</small></button>)}</div>
 <div className="progress-track" style={{margin:'-6px 0 18px'}}><div className="progress-fill" style={{'--w':Math.max(8,(unl+1)/4*100)+'%'}}/></div>
 <div className="panel" style={{marginBottom:18}}><div className="panel-title"><h3>Level objective</h3><small>{busy?'computing optimizer…':'ready'}</small></div><p className="editorial" style={{margin:0}}>{L.o}</p>{O&&L.m&&<p className="note blue" style={{margin:'10px 0 0'}}>Total cost budget: J ≤ {(L.m*O.opt.J).toFixed(3)} · optimizer J {O.opt.J.toFixed(3)} × {L.m}</p>}{busy&&<p className="note blue" style={{marginBottom:0}}>Computing optimizer on the real model…</p>}</div>
 <div className="grid grid-2" style={{marginBottom:18}}><div className="panel"><div className="panel-title"><h3>No control</h3><small>baseline field</small></div><Tissue3D frame={base}/></div><div className="panel"><div className="panel-title"><h3>Your control</h3><small>latest run</small></div><Tissue3D frame={cur}/></div></div>
 <p className="small" style={{marginTop:-8}}><span style={{color:'#0FA3B1'}}>● turquoise core: u activity</span> · <span style={{color:'#2E7E8F'}}>● deep-teal ring: C descending inhibition</span> · <span style={{color:'#7C9AA1'}}>● muted shell: S adaptation buildup</span>. Colours are driven by the simulated values along x.</p>
 <div className="grid"><div className="panel"><div className="panel-title"><h3>Experiment controls</h3><small>1D model</small></div><div className="tabs">{['Constant','Adaptive'].map(m=><button key={m} aria-pressed={mode===m} className={mode===m?'on':''} onClick={()=>setMode(m)}>{m}</button>)}</div>
  <Sl l="Stimulus intensity I0 (fixed per level)" v={I0} set={()=>{}} min={0} max={4} step={.1} disabled/><Sl l="Control strength" v={s} set={setS} min={0} max={2} step={.1}/><Sl l="Control duration" v={d} set={setD} min={.5} max={8} step={.5}/><Sl l="Control timing (start)" v={tS} set={setTS} min={0} max={6} step={.5}/><Sl l="Control position x" v={xc} set={setXc} min={0} max={1} step={.05}/>
  <p className="note">Adaptive scales strength with current peak u. Control is capped at Wmax=2.</p>
  <div className="row"><button className="cta" onClick={exec} disabled={busy}>Run experiment</button><button onClick={()=>{setIdx(0);if(run)setPlay(true)}}>Replay</button><button onClick={()=>{setRun(null);setPlay(false);setIdx(0)}}>Reset</button></div></div>
 <div className="panel"><div className="panel-title"><h3>Simulation readouts</h3><small>live playback</small></div><Gr title="u (max over space) vs time" data={data} keys={[['u','#0FA3B1','this run'],...cmp.map((id,i)=>[`u${id}`,['#2E7E8F','#0C3A44','#7C9AA1'][i%3],`#${id}`])]}/><Gr title="C descending inhibition" data={data} keys={[['C','#2E7E8F']]} h={110}/><Gr title="S adaptation / fatigue" data={data} keys={[['S','#7C9AA1']]} h={110}/><Gr title="Control W(t)" data={data} keys={[['W','#0C3A44']]} h={110}/></div></div>
 {run&&O&&<div className="panel" style={{marginTop:18}}><div className="panel-title"><h3>Results (computed from the model)</h3><small>latest run</small></div><div style={{overflowX:'auto'}}><table className="tbl" style={{minWidth:540}}><thead><tr><th/><th>Your run</th>{cols.slice(1).map(c=><th key={c[0]}>{c[0]}</th>)}</tr></thead><tbody>{M.map(([k,n])=><tr key={k}><td>{n}</td>{cols.map(c=><td key={c[0]}>{c[1][k].toFixed(3)}</td>)}</tr>)}</tbody></table></div>
  {cols.map(c=><div key={c[0]} style={{margin:'8px 0'}}><small>{c[0]} · J</small><div className="bar" style={{'--w':Math.max(2,100*c[1].J/O.base.J)+'%'}}/></div>)}
  <div className="kpi" style={{marginTop:18}}><div><b>{run.J.toFixed(3)}</b><span>Total cost (J)</span></div><div><b>{O.opt.J.toFixed(3)}</b><span>Optimizer cost (J)</span></div><div><b>{score(run)}</b><span>Score /100</span></div><div><b>{run.uT.toFixed(3)}</b><span>Final u(T)</span></div></div>
  <p className="small" style={{marginTop:8}}>Cost ratio vs optimizer: {(run.J/O.opt.J).toFixed(2)}× · Score is optimizer J ÷ your J. Strongest inhibition is penalized through S and effort. {L.ok(run,O.opt)?<b className="pass">Level objective met.</b>:<b className="fail">Level objective not met yet.</b>}</p>
  <div className="row">{passed&&lv<3&&<button className="cta" onClick={()=>{setUnl(Math.max(unl,lv+1));go(lv+1)}}>Next level</button>}{lv===3&&bestE&&<button className="cta" onClick={()=>setRev(true)}>Submit best attempt &amp; reveal optimizer</button>}</div></div>}
 <div className="panel" style={{marginTop:18}}><div className="panel-title"><h3>My experiments</h3><small>{hist.length} stored</small></div><div className="experiment-log">{!hist.length&&<p className="muted">No experiments yet. Run one.</p>}{hist.map(e=><div key={e.id}><span>L{e.lv+1} {e.label} · J={e.J.toFixed(3)}{bestE&&e.id===bestE.id?' ★ best this level':''}</span><label style={{margin:0,display:'flex',gap:6,alignItems:'center'}}><input type="checkbox" checked={cmp.includes(e.id)} onChange={()=>setCmp(c=>c.includes(e.id)?c.filter(x=>x!==e.id):[...c,e.id].slice(-3))}/> compare</label><button onClick={()=>{setRun(e);setIdx(0);setPlay(true)}}>Replay</button></div>)}</div>
  {hist.length>0&&<button style={{marginTop:14}} onClick={()=>{setHist([]);setCmp([]);setRun(null);setUnl(0);setLv(0);load(0)}}>Reset challenge</button>}</div>
</>}
 {rev&&O&&bestE&&<Reveal O={O} b={bestE}/>}</section>}

function Reveal({O,b}){const on=O.opt.ser.filter(p=>p.W>.1),t0=on[0]?.t,t1=on[on.length-1]?.t,mx=O.opt.ser.filter(p=>p.W>=1.99).length;
 const d=O.opt.ser.map((p,i)=>({t:p.t,opt:p.W,you:b.ser[i].W,uo:p.u,uy:b.ser[i].u}));
 return <div className="panel reveal-box" style={{marginTop:20}}><h2>The optimal strategy</h2>
 <Gr title="Control W(t): optimizer vs your best" data={d} keys={[['opt','#0FA3B1','optimizer'],['you','#2E7E8F','your best']]}/><Gr title="Activity u: optimizer vs your best" data={d} keys={[['uo','#0FA3B1','optimizer'],['uy','#2E7E8F','your best']]}/>
 <p><b>When:</b> the optimizer applied inhibition from t≈{t0} to t≈{t1} (stimulus window {TON}–{TOFF}). <b>Strength:</b> at Wmax for {(mx*.1).toFixed(1)} time units, otherwise lower. <b>Activity:</b> peak u {O.opt.peak.toFixed(2)} vs {O.base.peak.toFixed(2)} uncontrolled; final u {O.opt.uT.toFixed(3)}. <b>Adaptation:</b> peak S {Math.max(...O.opt.ser.map(p=>p.S)).toFixed(2)}, with fatigue penalized in J. <b>Cost:</b> your J {b.J.toFixed(3)} vs {O.opt.J.toFixed(3)} (score {Math.round(100*Math.min(1,O.opt.J/b.J))}).</p>
 <p><b>"The strongest control is not necessarily the best control. The objective is to balance activity suppression, adaptation, and control effort."</b></p><p className="note">Values come from this in-browser 1D approximation, not from the paper's reported results.</p></div>}
