import React from 'react';
import {LineChart,Line,XAxis,YAxis,Tooltip,Legend,BarChart,Bar,CartesianGrid,ResponsiveContainer} from 'recharts';

export function ActivityChart({a,b,la,lb,title='Activity'}){
 const d=a.frames.map((f,i)=>({t:f.t,[la]:f.max,[lb]:b&&b.frames[i]?b.frames[i].max:undefined}));
 return <div className="chart-panel"><div className="chart-title">{title}</div><ResponsiveContainer width="100%" height={230}>
  <LineChart data={d} margin={{top:10,right:14,left:-18,bottom:0}}><CartesianGrid stroke="rgba(223,244,247,.08)" vertical={false}/>
  <XAxis dataKey="t" stroke="#BFD5D9" tickLine={false} axisLine={{stroke:'rgba(223,244,247,.16)'}} label={{value:'time t',position:'insideBottomRight',offset:-2,fill:'#BFD5D9',fontSize:11}}/>
  <YAxis stroke="#BFD5D9" tickLine={false} axisLine={false} label={{value:'max u',angle:-90,position:'insideLeft',fill:'#BFD5D9',fontSize:11}}/>
  <Tooltip contentStyle={{background:'#0F5B6B',border:'1px solid rgba(223,244,247,.28)',borderRadius:12}}/><Legend wrapperStyle={{paddingTop:8}}/>
  <Line dot={false} dataKey={la} stroke="#FFFFFF" strokeWidth={2}/>{b&&<Line dot={false} dataKey={lb} stroke="#DFF4F7" strokeWidth={2}/>}</LineChart></ResponsiveContainer>
  <div className="chart-note">Maximum effective nociceptive activity across space. Conceptual model output, not measured pain.</div></div>;
}

const RES=[{n:'1D',v:95.7},{n:'2D blob',v:97.5},{n:'2D L-shape A',v:97.5},{n:'3D bean (inv)',v:99.4},{n:'3D bean (none)',v:99.8}];

export function CostReductionChart(){
 return <div className="panel"><div className="panel-title"><h3>Cost reduction by model class</h3><small>paper-reported values</small></div><ResponsiveContainer width="100%" height={250}><BarChart data={RES} margin={{top:10,right:12,left:-24,bottom:0}}><CartesianGrid stroke="rgba(15,91,107,.12)" vertical={false}/><XAxis dataKey="n" stroke="#2E7E8F" tickLine={false}/><YAxis domain={[90,100]} stroke="#2E7E8F" tickLine={false} axisLine={false} label={{value:'cost reduction %',angle:-90,position:'insideLeft',fill:'#0F5B6B',fontSize:11}}/><Tooltip contentStyle={{background:'#EAF7F9',border:'1px solid rgba(15,91,107,.2)',borderRadius:12}}/><Bar dataKey="v" name="cost reduction %" fill="#2E7E8F" radius={[8,8,0,0]}/></BarChart></ResponsiveContainer></div>;
}
