import React,{useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {HeroContent} from './HeroContent.jsx';

const LEG=[['u','Nociceptive activity','#0FA3B1','afferent signal'],['C','Descending inhibition','#2E7E8F','top-down control'],['S','Inhibitory fatigue','#7C9AA1','hypothesis']];
/* anatomy coordinates are mm, Z-up, anterior -Y (spine bundle convention) -> scene Y-up */
const A=(x,y,z)=>new THREE.Vector3(x,z,-y);
const pbr=(c,o=1,rough=.48,clear=.5,em=0x0F5B6B,emiss=.32)=>new THREE.MeshPhysicalMaterial({color:c,roughness:rough,metalness:.02,clearcoat:clear,clearcoatRoughness:.42,side:THREE.DoubleSide,emissive:em,emissiveIntensity:emiss,transparent:o<1,opacity:o,envMapIntensity:.38});
const load=(gl,u)=>new Promise((ok,no)=>gl.load(u,g=>ok(g.scene),undefined,no));
const dot=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.38,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);t.needsUpdate=true;return t})();
const upright=o=>{o.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(o),s=b.getSize(new THREE.Vector3()),h=Math.max(s.x,s.y,s.z);if(h===s.z&&s.z>s.y*1.2)o.rotation.x=-Math.PI/2;else if(h===s.x&&s.x>s.y*1.2)o.rotation.z=Math.PI/2;else o.rotation.set(0,0,0);o.updateMatrixWorld(true)};
const ds=o=>o.traverse(m=>{if(m.isMesh)(Array.isArray(m.material)?m.material:[m.material]).forEach(x=>{x.side=THREE.DoubleSide;x.needsUpdate=true})});

export default function Hero3D(){
 const host=useRef(),vis=useRef({u:true,C:true,S:true}),burst=useRef(0);
 const[v,setV]=useState({u:true,C:true,S:true}),[st,setSt]=useState('loading');
 useEffect(()=>{const el=host.current,W=()=>el.clientWidth,H=()=>el.clientHeight;let dead=false,id,active=false;
  const ren=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  ren.setPixelRatio(Math.min(devicePixelRatio,1.75));ren.setSize(W(),H());ren.setClearColor(0x0F5B6B,0);
  ren.toneMapping=THREE.ACESFilmicToneMapping;ren.toneMappingExposure=1.12;el.appendChild(ren.domElement);
  const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,W()/H(),.1,100);cam.position.set(0,0,11.5);
  const pm=new THREE.PMREMGenerator(ren);sc.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
  sc.add(new THREE.HemisphereLight(0xFFFFFF,0x8FC6CE,.85));
  const dl=(c,i,x,y,z)=>{const l=new THREE.DirectionalLight(c,i);l.position.set(x,y,z);sc.add(l)};
  dl(0xFFFFFF,2.6,-5,7,8);dl(0xD9F6F8,1.6,7,2,-6);dl(0xBFEFF2,1.4,-7,-3,-5);dl(0xEAFBFC,.5,0,-6,4);
  const root=new THREE.Group();sc.add(root);const G=new THREE.Group();root.add(G);G.scale.setScalar(.0228);G.position.set(3.0,-1.35,0);
  const B=THREE.NormalBlending,glow=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,blending:B,depthWrite:false});
  const L={u:new THREE.Group(),C:new THREE.Group(),S:new THREE.Group()};Object.values(L).forEach(g=>{g.renderOrder=3;G.add(g)});
  const cur={},nrn=new THREE.Group();root.add(nrn);let PU,PC,PV,dust;const N=30,ph=[...Array(N)].map((_,i)=>i/N);
  const mkP=(n,c,s,par,op=.9)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));const p=new THREE.Points(g,new THREE.PointsMaterial({size:s,map:dot,transparent:true,opacity:op,blending:B,depthWrite:false,alphaTest:.01}));p.renderOrder=3;(par||G).add(p);return p};
  (async()=>{try{
   const gl=new GLTFLoader();const[br,sp,ne]=await Promise.all(['brain','spine','neuron'].map(n=>load(gl,`${import.meta.env.BASE_URL}models/${n}.glb`)));if(dead)return;
   br.traverse(o=>{if(o.isMesh){o.material=pbr(0x2E7E8F,.78,.38,.65,0x0F5B6B,.42);o.material.depthWrite=false;o.renderOrder=2}});G.add(br,sp);
   upright(sp);ds(sp);
   ne.traverse(o=>{if(o.isMesh)o.material=pbr(0x2E7E8F,.82,.32,.7,0x2E7E8F,.55)});
   nrn.add(ne);ne.scale.setScalar(.0068);nrn.rotation.set(.45,.75,.18);nrn.position.set(-4.1,-2.7,-.4);
   /* conceptual pathways in anatomy space (schematic, fitted to the loaded models) */
   const asc=new THREE.CatmullRomCurve3([A(4,-2,-100),A(4,-2,0),A(4,-3,70),A(4,-6,100),A(3,-10,120),A(2,-16,150),A(-4,-26,190),A(-8,-30,214)]);
   const desc=new THREE.CatmullRomCurve3([A(-3,-8,118),A(-3,-5,100),A(-3,3,82),A(-3,4,60),A(-3,4,0),A(-3,4,-70),A(-3,4,-100)]);cur.asc=asc;cur.desc=desc;
   const path=(g,cv,col)=>{const tube=new THREE.Mesh(new THREE.TubeGeometry(cv,140,.34,10),glow(col,.24));tube.renderOrder=3;g.add(tube);
    [0.28,0.62].forEach(t=>{const a=new THREE.Mesh(new THREE.ConeGeometry(1.7,5.2,14),glow(col,.82));a.position.copy(cv.getPoint(t));a.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),cv.getTangent(t));a.renderOrder=3;g.add(a)})};
   path(L.u,asc,0x0FA3B1);path(L.C,desc,0x2E7E8F);
   for(let i=0;i<10;i++){const t=.46+i*.052,m=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,2.9,6),glow(0x7C9AA1,.68*(1-i/10)));m.position.copy(desc.getPoint(t).add(new THREE.Vector3(4.2,0,2.8)));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),desc.getTangent(t));m.renderOrder=3;L.S.add(m)}
   PU=mkP(N,0x0FA3B1,.13);PC=mkP(N,0x2E7E8F,.12);PV=mkP(80,0x7C9AA1,.075,root,.72);
   dust=mkP(180,0x9ADFE8,.045,root,.4);const dp=dust.geometry.attributes.position;for(let i=0;i<180;i++)dp.setXYZ(i,(Math.random()-.5)*14,-4+Math.random()*8,(Math.random()-.5)*8);dp.needsUpdate=true;
   setSt('ok');
  }catch(e){console.error(e);setSt('error')}})();
  const io=new IntersectionObserver(([e])=>{active=e.isIntersecting},{rootMargin:'120px'});io.observe(el);
  const rs=()=>{ren.setSize(W(),H());cam.aspect=W()/H();cam.updateProjectionMatrix();const portrait=cam.aspect<1,s=portrait?Math.min(.95,cam.aspect*1.4):Math.min(1,cam.aspect/1.55);root.scale.setScalar(s);
   if(portrait)root.position.set(.4,1.7,0);else{root.position.x=cam.aspect<1.55?-(1-s)*3.2:0;root.position.y=cam.aspect<1.45?-.15:0}};rs();addEventListener('resize',rs);
  let mx=0,my=0,t=0;const mm=e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5};addEventListener('mousemove',mm);const still=matchMedia('(prefers-reduced-motion:reduce)').matches,P=new THREE.Vector3(),pv=[...Array(80)].map(()=>Math.random());
  const loop=()=>{id=requestAnimationFrame(loop);if(!active)return;t+=still?0:.016;root.rotation.y+=((mx*.32)-root.rotation.y)*.035;root.rotation.x+=((my*.2)-root.rotation.x)*.035;G.rotation.y=-Math.PI/2+.58+Math.sin(t*.22)*.07;G.rotation.z=-.08;nrn.rotation.y+=still?0:.0016;
   if(!cur.asc)return;const V=vis.current,b=burst.current;burst.current=Math.max(0,b-.012);
   const fill=(p,cv,d,s)=>{const a=p.geometry.attributes.position;ph.forEach((q,i)=>{cv.getPoint(d>0?1-(q+t*s)%1:(q+t*s)%1,P);a.setXYZ(i,P.x+Math.sin(i*4.7+t)*1.1,P.y+Math.cos(i*2.3)*.8,P.z+Math.sin(i*3.1)*1.1)});a.needsUpdate=true};
   fill(PU,cur.asc,1,.19+b*.28);fill(PC,cur.desc,-1,.13);L.u.visible=PU.visible=V.u;L.C.visible=PC.visible=V.C;L.S.visible=V.S;
   const a=PV.geometry.attributes.position;for(let i=0;i<80;i++){const f=(pv[i]+t*.24)%1;a.setXYZ(i,-3+f*6,-3.6+Math.sin(i*2.7+t)*.8,(Math.cos(i*1.9)*.5)*f)}a.needsUpdate=true;
   ren.render(sc,cam)};loop();
  return()=>{dead=true;cancelAnimationFrame(id);io.disconnect();removeEventListener('mousemove',mm);removeEventListener('resize',rs);sc.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())});sc.environment?.dispose();pm.dispose();ren.dispose();if(ren.domElement.parentNode===el)el.removeChild(ren.domElement)}},[]);
 const toggle=k=>{vis.current[k]=!vis.current[k];setV({...vis.current})};
 return <header className="hero" id="overview" onClick={e=>{if(e.target.tagName==='CANVAS')burst.current=1}}>
  <div ref={host} className="hero-gl" aria-hidden/>{st!=='ok'&&<div className="figph" style={{top:'auto',bottom:14}}>{st==='loading'?'Loading anatomical models…':'Could not load /models/*.glb'}</div>}
  <div className="hero-copy"><HeroContent/></div>
  <div className="hero-leg">{LEG.map(([k,n,c,d])=><button key={k} aria-pressed={v[k]} onClick={()=>toggle(k)} style={{opacity:v[k]?1:.38}}><i style={{background:c,boxShadow:`0 0 12px ${c}`}}/><span>{n}<small>{d}</small></span></button>)}</div>
  <div className="scroll-cue" aria-hidden>Scroll</div>
 </header>;
}
