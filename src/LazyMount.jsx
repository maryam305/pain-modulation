import React,{Suspense,useEffect,useRef,useState} from 'react';

export default function LazyMount({children,id,minHeight=420,className='',style,rootMargin='240px'}){
 const ref=useRef(),[show,setShow]=useState(false);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  const io=new IntersectionObserver(([entry])=>{
   if(entry.isIntersecting){setShow(true);io.disconnect()}
  },{rootMargin});
  io.observe(el);
  return()=>io.disconnect();
 },[rootMargin]);
 const box={minHeight,...style};
 return <div ref={ref} id={id} className={className?`lazy-mount ${className}`:'lazy-mount'} style={box}>
  {show?<Suspense fallback={<div style={{minHeight}} aria-hidden/>}>{children}</Suspense>:<div style={{minHeight}} aria-hidden/>}
 </div>;
}
