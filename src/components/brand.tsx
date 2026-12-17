"use client";
import {useId,useEffect,useState,type ReactNode} from "react";
import {WaterBackground} from "./water";

const branches=[
 ["M280 220V120",1.2,.62],
 ["M272 192L220 132",1.32,.66],["M288 192L341 132",1.4,.66],
 ["M246 229L225 206",1.57,.32],["M315 229L335 206",1.65,.32],
 ["M217 199L173 159",2.14,.49],["M343 199L388 159",2.22,.49],
 ["M230 242L138 201",1.76,.86],["M331 242L423 201",1.85,.86],
 ["M199 229L132 256",2.19,.68],["M361 229L428 256",2.28,.68]
] as const;
const nodes=[[280,122,1.74],[220,132,1.9],[341,132,1.98],[225,206,1.86],[335,206,1.94],[173,159,2.55],[388,159,2.64],[138,201,2.55],[423,201,2.64],[132,256,2.81],[428,256,2.91]];
export function CareLogo({draw=false}:{draw?:boolean}){
 const id=useId().replaceAll(":","");
 const url=(name:string)=>"url(#"+id+name+")";
 return <svg viewBox="114 104 332 346" className="brand" role="img" aria-label="CARE">
   <defs>
    <filter id={id+"paper"} colorInterpolationFilters="sRGB">
      <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -1.85 0 0 1.8 0"/>
    </filter>
    <image id={id+"art"} href="/care.png" width="560" height="560" filter={url("paper")}/>
    <mask id={id+"draw"} maskUnits="userSpaceOnUse" x="110" y="100" width="340" height="270">
     <g fill="none" stroke="white" strokeWidth="13" strokeLinecap="round">
       {([["M273 246C252 266 239 242 271 233C321 224 363 279 281 303C254 310 255 327 280 334C294 336 293 352 280 352C267 352 268 337 280 334C307 326 306 311 280 303C258 297 233 286 233 266H312",.5,2.3],...branches] as const).map(([d,start,duration])=>
        <path key={d} d={d} pathLength="1" strokeDasharray="1" style={{animation:"ink "+duration+"s "+start+"s ease-in-out both"}}/>)}
     </g>
     {nodes.map(([x,y,t])=><circle key={x} cx={x} cy={y} r="15" fill="white" style={{animation:"bloom .36s "+t+"s both",transformOrigin:x+"px "+y+"px"}}/>)}
    </mask>
    <clipPath id={id+"letters"}><rect x="114" y="377" width="332" height="73"/></clipPath>
   </defs>
   {draw?<><use href={"#"+id+"art"} mask={url("draw")}/><g className="letters"><use href={"#"+id+"art"} clipPath={url("letters")}/></g></>:<use href={"#"+id+"art"}/>}
 </svg>;
}

export function OpeningExperience({children,skip=false,signed=false}:{children:ReactNode;skip?:boolean;signed?:boolean}){
 const [stage,set]=useState(skip?"ready":"start");
 useEffect(()=>{
   const end=()=>{if(signed)location.replace("/profile");else set("ready");};
   let seen=skip||matchMedia("(prefers-reduced-motion: reduce)").matches;
   try{seen||=!!sessionStorage.getItem("care-opening");}catch{}
   const start=setTimeout(()=>{try{sessionStorage.setItem("care-opening","seen");}catch{} if(seen)end();else set("draw");},0);
   const hold=setTimeout(()=>{if(!seen)set(s=>s==="draw"?"hold":s);},3600);
   const done=setTimeout(end,4500);
   return ()=>{clearTimeout(start);clearTimeout(hold);clearTimeout(done);};
 },[signed,skip]);
 function finish(){if(signed)location.replace("/profile");else set("ready");}
 return <main className={"opening "+stage}>
   <WaterBackground/>
   <div className="glass">
    <div className="identity"><CareLogo draw={stage==="draw"}/></div>
    <div className="credentials" inert={stage!=="ready"}>{children}</div>
   </div>
   {stage!=="ready"&&<button className="skip" onClick={finish}>Skip intro ↗</button>}
 </main>;
}
