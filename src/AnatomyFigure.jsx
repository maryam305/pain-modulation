import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

const MODEL={height:6.7,top:1.85};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
/* id, title, sub, side, kind (a anatomy | c conceptual overlay) */
const LAB=[
 ['cx','Cerebrum','cortical mantle','L','a'],
 ['tr','Cord–brain transition','schematic junction','L','a'],
 ['sc','Spinal cord','vertebral column','R','a'],
 ['dh','Dorsal horn','schematic inset','R','a'],
 ['asc','Ascending nociceptive signalling (u)','conceptual overlay','L','c'],
 ['dsc','Descending inhibition (C)','conceptual overlay','R','c'],
 ['fat','Inhibitory fatigue (S)','hypothesis · fading signal','R','c']];
const COL={a:'#DFF4F7',u:'#DFF4F7',C:'#BFD5D9',S:'#EAF7F9'},KEY={asc:'u',dsc:'C',fat:'S'};
const kc=l=>l[4]==='a'?COL.a:COL[KEY[l[0]]];
const part=o=>{let p=o,n='';while(p){n+=(p.name||'')+' ';p=p.parent}n=n.toLowerCase();
 if(/spinal_cord|\bcord\b/.test(n))return'cord';if(/nerve/.test(n))return'nerve';if(/vertebra|thoracic|cervical/.test(n))return'bone';return'brain'};
const pbr=(c,r=.42,clear=.55,em=0x0F5B6B,ei=.28,o=1)=>new THREE.MeshPhysicalMaterial({color:c,roughness:r,metalness:.015,clearcoat:clear,clearcoatRoughness:.5,side:THREE.DoubleSide,sheen:.55,sheenColor:new THREE.Color(0xDFF4F7),emissive:em,emissiveIntensity:ei,transparent:o<1,opacity:o,envMapIntensity:.38});
const mats={brain:pbr(0x2E7E8F,.44,.62,0x0F5B6B,.34,.92),bone:pbr(0xBFD5D9,.34,.48,0x2E7E8F,.24,.94),cord:pbr(0xDFF4F7,.28,.4,0xDFF4F7,.5,.96),nerve:pbr(0xBFD5D9,.5,.35,0x2E7E8F,.18,.88)};
const load=(gl,u)=>new Promise((ok,no)=>gl.load(u,g=>ok(g.scene),undefined,no));
const upright=o=>{o.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(o),s=b.getSize(new THREE.Vector3()),h=Math.max(s.x,s.y,s.z);if(h===s.z&&s.z>s.y*1.2)o.rotation.x=-Math.PI/2;else if(h===s.x&&s.x>s.y*1.2)o.rotation.z=Math.PI/2;else o.rotation.set(0,0,0);o.updateMatrixWorld(true)};
const ds=o=>o.traverse(m=>{if(m.isMesh)(Array.isArray(m.material)?m.material:[m.material]).forEach(x=>{x.side=THREE.DoubleSide;x.needsUpdate=true})});
function placeholder(){const g=new THREE.Group();g.userData.ph=true;
 const add=(geo,name,x,y,z,sx=1,sy=1,sz=1,rx=0,rz=0)=>{const o=new THREE.Mesh(geo);o.name=name;o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.x=rx;o.rotation.z=rz;g.add(o);return o};
 add(new THREE.SphereGeometry(1,48,32),'brain',0,1.15,0,1.75,1.15,1.05);add(new THREE.CylinderGeometry(.34,.28,1.7,28),'cord',.05,-.45,0,1,1,1,.1);add(new THREE.CylinderGeometry(.52,.52,.12,28),'vertebra',.05,-.15,0,1,1,1,.1);add(new THREE.CylinderGeometry(.52,.52,.12,28),'vertebra',.05,-.55,0,1,1,1,.1);add(new THREE.CylinderGeometry(.52,.52,.12,28),'vertebra',.05,-.95,0,1,1,1,.1);return g}

export default function AnatomyFigure(){
 const host=useRef(),labs=useRef([]),lines=useRef([]),vis=useRef({u:true,C:true,S:true}),[v,setV]=useState({u:true,C:true,S:true}),[status,setStatus]=useState('idle');
 useEffect(()=>{const el=host.current,W=()=>el.clientWidth,H=()=>el.clientHeight;let dead=false,inView=false,id,started=false;
  const ren=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});ren.setPixelRatio(Math.min(devicePixelRatio,1.6));ren.setSize(W(),H());ren.setClearColor(0x0F5B6B,1);ren.toneMapping=THREE.ACESFilmicToneMapping;ren.toneMappingExposure=1.08;ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFSoftShadowMap;el.prepend(ren.domElement);
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(31,W()/H(),.1,100);cam.position.set(-5.7,-.2,10.8);
  const pm=new THREE.PMREMGenerator(ren);sc.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
  const ctl=new OrbitControls(cam,ren.domElement);ctl.target.set(.1,-1.15,0);ctl.enableDamping=true;ctl.dampingFactor=.06;ctl.enableZoom=false;ctl.enablePan=false;ctl.minAzimuthAngle=-1.25;ctl.maxAzimuthAngle=.75;ctl.minPolarAngle=1.12;ctl.maxPolarAngle=1.9;
  sc.add(new THREE.HemisphereLight(0xEAF7F9,0x0F5B6B,.55));
  const key=new THREE.DirectionalLight(0xEAF7F9,2.5);key.position.set(-5,7,8);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.radius=8;Object.assign(key.shadow.camera,{left:-7,right:7,top:7,bottom:-8});key.shadow.camera.updateProjectionMatrix();sc.add(key);
  const cyanL=new THREE.DirectionalLight(0xDFF4F7,1.15);cyanL.position.set(6,1,-5);sc.add(cyanL);const vioL=new THREE.DirectionalLight(0xBFD5D9,1.05);vioL.position.set(-6,-2,-5);sc.add(vioL);const fill=new THREE.DirectionalLight(0xEAF7F9,.35);fill.position.set(0,-6,6);sc.add(fill);
  const gc=document.createElement('canvas');gc.width=gc.height=256;const gx=gc.getContext('2d'),gr=gx.createRadialGradient(128,128,8,128,128,128);gr.addColorStop(0,'rgba(223,244,247,.32)');gr.addColorStop(.45,'rgba(191,213,217,.12)');gr.addColorStop(1,'rgba(15,91,107,0)');gx.fillStyle=gr;gx.fillRect(0,0,256,256);const glowTex=new THREE.CanvasTexture(gc);
  const disc=new THREE.Mesh(new THREE.PlaneGeometry(13,13),new THREE.MeshBasicMaterial({map:glowTex,transparent:true,opacity:.55,depthWrite:false}));disc.position.set(0,-4.75,-1.35);sc.add(disc);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(24,24),new THREE.ShadowMaterial({opacity:.32}));floor.position.set(0,-4.8,-1.4);floor.receiveShadow=true;sc.add(floor);
  const anc={},cur={};const B=THREE.AdditiveBlending;const L={u:new THREE.Group(),C:new THREE.Group(),S:new THREE.Group()};Object.values(L).forEach(g=>sc.add(g));let PU,PC;const ph=[...Array(30)].map((_,i)=>i/30);
  const glow=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,blending:B,depthWrite:false});
  const normalize=root=>{root.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(root),s=MODEL.height/(b.max.y-b.min.y);root.scale.setScalar(s);root.updateMatrixWorld(true);const b2=new THREE.Box3().setFromObject(root);root.position.set(.15-(b2.min.x+b2.max.x)/2,MODEL.top-b2.max.y,-(b2.min.z+b2.max.z)/2);root.updateMatrixWorld(true)};
  const build=root=>{const boxes={};root.traverse(o=>{if(o.isMesh){const k=part(o);o.castShadow=true;o.receiveShadow=true;o.material=mats[k]||(root.userData.ph?mats.bone:mats.brain);if(root.userData.ph)o.material.opacity=.62;(boxes[k]=boxes[k]||new THREE.Box3()).expandByObject(o)}});
   const bb=boxes.brain||new THREE.Box3(V(-1,-1,-1),V(1,2,1)),cb=boxes.cord||new THREE.Box3(V(-.2,-4,-.2),V(.2,-1,.2)),bone=boxes.bone||cb;
   const c=b=>b.getCenter(V(0,0,0)),atY=(b,f,z)=>V(c(b).x,b.min.y+(b.max.y-b.min.y)*f,z);
   const brainFront=bb.min.z-.14,brainBack=bb.max.z+.35,cordFront=cb.min.z-.14,cordBack=cb.max.z+.28,bc=c(bb),cc=c(cb),transitionY=(cb.max.y+bb.min.y)/2;
   const asc=new THREE.CatmullRomCurve3([atY(cb,.16,cordFront),atY(cb,.48,cordFront),atY(cb,.82,(cordFront+brainFront)/2),V(cc.x+.04,transitionY,(cordFront+brainFront)/2),V(bc.x-.18,bb.min.y+(bb.max.y-bb.min.y)*.38,brainFront),V(bc.x-.28,bb.max.y-.55,brainFront)]);
   const desc=new THREE.CatmullRomCurve3([V(bc.x+.08,bb.max.y-.35,brainBack),V(bc.x+.1,bb.min.y+(bb.max.y-bb.min.y)*.58,brainBack),V(cc.x+.02,transitionY,(brainBack+cordBack)/2),atY(cb,.78,cordBack),atY(cb,.45,cordBack),atY(cb,.16,cordBack)]);
   cur.asc=asc;cur.desc=desc;
   anc.cx=V(bc.x,bb.max.y-.45,brainFront);anc.tr=V(cc.x,transitionY,(cordFront+brainFront)/2);anc.sc=V(cc.x,cc.y,cordFront);anc.dh=V(cc.x,cb.min.y+(cb.max.y-cb.min.y)*.22,cordFront);anc.asc=asc.getPoint(.34);anc.dsc=desc.getPoint(.38);anc.fat=desc.getPoint(.76).add(V(.16,0,-.08));
   const path=(g,cv,col)=>{const tube=new THREE.Mesh(new THREE.TubeGeometry(cv,110,.014,8),glow(col,.36));tube.renderOrder=3;g.add(tube);[.3,.65].forEach(t=>{const a=new THREE.Mesh(new THREE.ConeGeometry(.05,.17,12),glow(col,.85));a.position.copy(cv.getPoint(t));a.quaternion.setFromUnitVectors(V(0,1,0),cv.getTangent(t));a.renderOrder=3;g.add(a)})};
   path(L.u,asc,0xDFF4F7);path(L.C,desc,0xBFD5D9);
   for(let i=0;i<10;i++){const t=.48+i*.05,m=new THREE.Mesh(new THREE.CylinderGeometry(.014,.014,.085,6),glow(0xEAF7F9,.7*(1-i/10)));m.position.copy(desc.getPoint(t).add(V(.12,0,-.05)));m.quaternion.setFromUnitVectors(V(0,1,0),desc.getTangent(t));m.renderOrder=3;L.S.add(m)}
   const mk=(col)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(30*3),3));const p=new THREE.Points(g,new THREE.PointsMaterial({size:.065,color:col,transparent:true,opacity:.92,blending:B,depthWrite:false}));p.renderOrder=3;sc.add(p);return p};PU=mk(0xDFF4F7);PC=mk(0xBFD5D9)};
  const P=V(0,0,0),loop=()=>{id=requestAnimationFrame(loop);if(!inView)return;ctl.update();
   if(cur.asc){const t=performance.now()/1000;[[PU,cur.asc,.2],[PC,cur.desc,.14]].forEach(([p,cv,s])=>{const a=p.geometry.attributes.position;ph.forEach((q,i)=>{cv.getPoint((q+t*s)%1,P);a.setXYZ(i,P.x+Math.sin(i*4.2+t)*.12,P.y+Math.cos(i*2.6)*.08,P.z+Math.sin(i*3.4)*.12)});a.needsUpdate=true});
    L.u.visible=PU.visible=vis.current.u;L.C.visible=PC.visible=vis.current.C;L.S.visible=vis.current.S;
    const w=W(),h=H(),sd={L:[],R:[]};LAB.forEach((l,i)=>{const p=anc[l[0]].clone().project(cam);sd[l[3]].push({i,x:(p.x+1)/2*w,y:(1-p.y)/2*h})});const lw=w<700?122:188;
    for(const s in sd){let last=-99;sd[s].sort((a,b)=>a.y-b.y).forEach(o=>{const d=labs.current[o.i],ln=lines.current[o.i];if(!d||!ln)return;const x0=s==='L'?lw+18:w-lw-18,k=KEY[LAB[o.i][0]];if(k&&!vis.current[k]){d.style.display='none';ln.style.display='none';return}const y=Math.max(o.y,last+(w<700?46:54));last=y;d.style.top=(y-20)+'px';d.style[s==='L'?'left':'right']='10px';d.style.width=lw+'px';d.style.display='block';d.style.opacity='1';ln.setAttribute('x1',x0);ln.setAttribute('y1',y);ln.setAttribute('x2',o.x);ln.setAttribute('y2',o.y);ln.style.display='block'})}}
   ren.render(sc,cam)};loop();
  const place=(root,ph)=>{if(dead)return;sc.add(root);normalize(root);root.userData.ph=ph;root.updateMatrixWorld(true);build(root);setStatus(ph?'placeholder':'model')};
  const startLoad=()=>{if(started)return;started=true;setStatus('loading');const gl=new GLTFLoader();Promise.all(['brain','spine'].map(n=>load(gl,`${import.meta.env.BASE_URL}models/${n}.glb`))).then(([brain,spine])=>{if(dead)return;brain.rotation.y=Math.PI;upright(spine);ds(spine);const root=new THREE.Group();root.add(brain,spine);place(root,false)}).catch(()=>{if(!dead)place(placeholder(),true)})};
  const io=new IntersectionObserver(([e])=>{inView=e.isIntersecting;if(e.isIntersecting)startLoad()},{rootMargin:'220px'});io.observe(el);
  const rs=()=>{ren.setSize(W(),H());cam.aspect=W()/H();cam.updateProjectionMatrix()};addEventListener('resize',rs);
  return()=>{dead=true;cancelAnimationFrame(id);io.disconnect();removeEventListener('resize',rs);ctl.dispose();sc.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())});pm.dispose();sc.environment?.dispose();glowTex.dispose();ren.dispose();if(ren.domElement.parentNode===el)el.removeChild(ren.domElement)}},[]);
 const tg=k=>{vis.current[k]=!vis.current[k];setV({...vis.current})};
 return <div className="figsec"><SectionHeadLocal index="01" eyebrow="Anatomical context" title="Descending pain modulation: anatomy and signalling" lead="Drag to inspect the brain, vertebral column, and spinal cord. Coloured pathways are conceptual model overlays fitted to the loaded anatomy — not validated neural wiring."/>
  <div className="fig" ref={host} role="img" aria-label="3D brain, vertebral column and spinal cord with conceptual ascending, descending and fatigue signalling overlays">
   {status==='placeholder'&&<div className="figph">PLACEHOLDER GEOMETRY — not anatomical. The shipped brain/spine models could not be loaded.</div>}
   {status==='loading'&&<div className="figph" style={{borderColor:'var(--line-strong)',color:'var(--mut)'}}>Loading anatomical models…</div>}
   <svg className="figsvg" aria-hidden>{LAB.map((l,i)=><line key={i} ref={e=>lines.current[i]=e} stroke={kc(l)} strokeOpacity=".5" strokeWidth=".8"/>)}</svg>
   {LAB.map((l,i)=><div key={i} className="figlab" ref={e=>labs.current[i]=e} style={{textAlign:l[3]==='L'?'left':'right',color:kc(l),opacity:0}}><b>{l[1]}</b>{l[2]&&<small>{l[2]}</small>}</div>)}
   <svg className="figinset" viewBox="0 0 120 120"><text x="60" y="10" textAnchor="middle" fill="#BFD5D9" fontSize="7">dorsal</text><text x="60" y="118" textAnchor="middle" fill="#BFD5D9" fontSize="7">ventral</text><ellipse cx="60" cy="62" rx="46" ry="40" fill="none" stroke="#2E7E8F" strokeWidth=".8"/>
    <path d="M60 62C54 50 48 38 40 28C36 24 32 30 36 36C38 42 44 50 46 58C40 62 34 64 28 68C22 72 26 80 34 78C42 76 52 72 60 72C68 72 78 76 86 78C94 80 98 72 92 68C86 64 80 62 74 58C76 50 82 42 84 36C88 30 84 24 80 28C72 38 66 50 60 62Z" fill="#2E7E8F" stroke="#DFF4F7" strokeOpacity=".6" strokeWidth=".8"/>
    <path d="M96 20L82 32M82 32l1-5M82 32l5-1" stroke="#DFF4F7" strokeWidth="1.6" fill="none"/><path d="M108 50L90 38M90 38l2 5M90 38h5" stroke="#BFD5D9" strokeWidth="1.6" fill="none"/><path d="M108 60L94 50" stroke="#EAF7F9" strokeWidth="1.2" strokeDasharray="3 3" opacity=".6"/></svg>
   <p className="figcap">Inset: schematic spinal cord cross-section (not to scale). Cyan: input (u). Violet: descending inhibition (C). Pale dashed signal: hypothesised fading of inhibition (S).</p></div>
  <div className="fig-controls"><span className="legend-title">Signal layers</span>{[['u','Ascending nociceptive activity (u)'],['C','Descending inhibition (C)'],['S','Inhibitory fatigue (S), hypothesis']].map(([k,n])=><button key={k} className="layer-btn" aria-pressed={v[k]} style={{color:COL[k]}} onClick={()=>tg(k)}><i style={{background:COL[k]}}/>{n}</button>)}</div>
  <p className="note" style={{margin:'14px clamp(14px,3vw,42px) 0'}}>Anatomy is separate from conceptual model overlays. Pathway positions are schematic and fitted to the loaded model's bounds. S is a modelled hypothesis, not an anatomical component.</p></div>}
function SectionHeadLocal({index,eyebrow,title,lead}){return <div className="section-head" style={{padding:'0 clamp(14px,3vw,42px)'}}><div className="section-index" style={{left:'clamp(48px,4vw,56px)'}}>{index}</div><div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2>{lead&&<p className="lead" style={{marginTop:18}}>{lead}</p>}</div></div>}
