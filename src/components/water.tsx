"use client";
import {useEffect,useRef} from "react";

// Advect two wave fields across a shallow surface. Thin folds focus the light.
const fragment=`
precision highp float;
uniform vec2 size;
uniform float clock;
float rand(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);
}
float swell(vec2 p){
 mat2 r=mat2(1.66,-1.34,1.34,1.66);
 float a=.54*noise(p);p=r*p;
 a+=.26*noise(p);p=r*p;
 a+=.12*noise(p);p=r*p;
 return a+.06*noise(p);
}
void main(){
 float t=clock*.14;
 vec2 uv=(gl_FragCoord.xy-.5*size)/min(size.x,size.y);
 vec2 p=mat2(1.,-.42,.42,1.)*uv*3.7+vec2(8.,2.);
 vec2 w=vec2(swell(p*.8+t*.24),swell(p*.94-t*.33+4.));
 vec2 q=p+1.42*w;
 q+=.08*vec2(noise(6.*q+t),noise(7.*q-t));
 float a=swell(q*.78+t*.23);
 float b=swell(q*1.18-vec2(.13,.19)*t+7.);
 float s=sin(3.6*q.y+.9*sin(q.x*3.+t)+t);
 float c=sin(3.4*q.x+1.5*sin(q.y*2.-t*.65)-t);
 float f=abs(s*.47+c*.52+(a-.5)*2.);
 float k=abs(c*.4-s*.38+(b-.48)*2.7);
 float light=.32+.68*smoothstep(.27,.75,b);
 float shine=(.19*exp(-f*6.)+.39*exp(-f*58.)+.14*exp(-k*17.))*light;
 float bed=swell(2.*q+vec2(a,b)*2.);
 float v=.35*a+.24*b+.18*bed+.23*w.x+.05*s;
 vec3 col=mix(vec3(.16,.24,.165),vec3(.74,.72,.48),smoothstep(.25,.72,v));
 col+=vec3(1.,.76,.39)*shine+vec3(.105,.085,.055)*exp(-abs(f-.065)*14.);
 col+=.026*(rand(gl_FragCoord.xy)-.5);
 gl_FragColor=vec4(col,1.);
}`;
export function WaterBackground(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
   const canvas=ref.current!;
   const reduce=matchMedia("(prefers-reduced-motion: reduce)");
   const gl=canvas.getContext("webgl",{alpha:false,antialias:false,powerPreference:"low-power"});
   if(!gl)return;
   const program=gl.createProgram()!;
   function attach(type:number,src:string){
     const shader=gl!.createShader(type)!;
     gl!.shaderSource(shader,src);gl!.compileShader(shader);
     gl!.attachShader(program,shader);gl!.deleteShader(shader);
   }
   attach(gl.VERTEX_SHADER,"attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}");
   attach(gl.FRAGMENT_SHADER,fragment);
   gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return;}
   gl.useProgram(program);
   const buffer=gl.createBuffer();
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
   const p=gl.getAttribLocation(program,"p");
   gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
   const size=gl.getUniformLocation(program,"size"),time=gl.getUniformLocation(program,"clock");
   let frame=0,last=0,t=0,slow=0;
   function draw(now:number){
     if(reduce.matches||gl!.isContextLost()){canvas.style.opacity="0";return;}
     if(last&&now-last>140&&++slow>10){canvas.style.opacity="0";return;}
     frame=requestAnimationFrame(draw);
     if(now-last<39)return;
     t+=Math.min(65,now-last);last=now;
     const scale=Math.min(1.25,1200/Math.max(innerWidth,innerHeight));
     const width=Math.round(innerWidth*scale),height=Math.round(innerHeight*scale);
     if(canvas.width!==width||canvas.height!==height){
       canvas.width=width;canvas.height=height;
       gl!.viewport(0,0,width,height);gl!.uniform2f(size,width,height);
     }
     gl!.uniform1f(time,t/1000);gl!.drawArrays(gl!.TRIANGLES,0,3);canvas.style.opacity="1";
   }
   function restart(){cancelAnimationFrame(frame);last=0;frame=requestAnimationFrame(draw);}
   restart();reduce.addEventListener("change",restart);
   return ()=>{reduce.removeEventListener("change",restart);cancelAnimationFrame(frame);gl.deleteBuffer(buffer);gl.deleteProgram(program);};
 },[]);
 return <div className="water" aria-hidden="true"><canvas ref={ref}/></div>;
}
