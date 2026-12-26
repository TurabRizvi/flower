const c=document.querySelector('canvas');
const gl=c.getContext('webgl',{antialias:false});
const $=id=>document.getElementById(id);
if(!gl)document.body.append('This browser does not support WebGL.');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU=Math.PI*2,R=(a,b)=>a+Math.random()*(b-a),cl=v=>v<0?0:v>1?1:v;
// deep core, body, lit edge (hsl)
const PAL=[[[340,90,24],[345,95,55],[350,100,86]],[[325,60,35],[338,95,72],[35,100,93]],[[262,70,28],[280,85,62],[205,100,88]],[[12,90,28],[28,100,56],[48,100,85]]];
const VS=`
attribute vec3 p,col;attribute vec4 m;attribute vec3 n;
uniform float t,T,yaw,pitch,S,dpr;uniform mediump float glow;uniform vec2 res;
varying vec3 vc;varying float va,vg;
void main(){
  float kind=n.z,f=0.,a=0.;vec3 q=p;
  if(kind<.5){
    float e=clamp((t-m.y)/3.2,0.,1.);e=e*e*e*(e*(e*6.-15.)+10.);f=1.-e;
    float w=m.z+t*.9*f;
    q.xz=p.xz*(1.+.018*sin(T*1.3))*e+vec2(cos(w),sin(w))*m.w*f;
    q.y=p.y*e+n.x*f;
    a=clamp(t*1.5,0.,1.);
  }else{
    float w=m.z+T*.12;
    q=vec3(cos(w)*m.w,mod(n.x+1.4-T*(.03+.03*m.y),2.7)-1.4,sin(w)*m.w);
    a=clamp(t-2.,0.,1.)*(.35+.3*sin(T*2.+m.z*9.));
  }
  float c1=cos(yaw),s1=sin(yaw),c2=cos(pitch),s2=sin(pitch);
  float rx=q.x*c1-q.z*s1,rz=q.x*s1+q.z*c1;
  float ry=q.y*c2-rz*s2,z=q.y*s2+rz*c2;
  float k=4./(4.-z)*(1.+.04*sin(T*.4));
  vec2 px=vec2(rx,ry)*S*k;px.y+=res.y*.07;
  gl_Position=vec4(px/res*2.,-z/4.,1.);
  gl_PointSize=max(6.,S*.04)*m.x*k*dpr*(glow>.5?2.2:1.15);
  float shine=step(.93,sin(T*2.2-p.y*7.+p.x*3.))*step(kind,.5);
  vc=col*(clamp(.7+z*.42,.25,1.1)+shine*.35);va=a;vg=n.y;
}`;
const FS=`
precision mediump float;
uniform sampler2D atlas;uniform float glow;
varying vec3 vc;varying float va,vg;
void main(){
  if(glow>.5){
    float d=length(gl_PointCoord-.5)*2.;
    gl_FragColor=vec4(vc*max(0.,1.-d)*.045*va,0.);
  }else{
    vec2 cell=vec2(mod(vg,16.),floor(vg/16.));
    float k=texture2D(atlas,(cell+gl_PointCoord)/16.).a*va;
    if(k<.25)discard;
    gl_FragColor=vec4(vc*k,k);
  }
}`;
function shader(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(s));
  return s;
}
const prog=gl.createProgram();
gl.attachShader(prog,shader(gl.VERTEX_SHADER,VS));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,FS));
gl.linkProgram(prog);gl.useProgram(prog);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
[['p',3,0],['col',3,3],['m',4,6],['n',3,10]].forEach(([name,size,off])=>{
  const l=gl.getAttribLocation(prog,name);
  gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,size,gl.FLOAT,false,52,off*4);
});
const U={};['t','T','yaw','pitch','S','dpr','glow','res'].forEach(u=>U[u]=gl.getUniformLocation(prog,u));
gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(f=>gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR));
[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(f=>gl.texParameteri(gl.TEXTURE_2D,f,gl.CLAMP_TO_EDGE));
let W,H,S,dpr,count=0,pal=0,t0=performance.now(),drag=0,tilt=0,last=null;
// one texture holding every character used
function atlas(chars){
  const e=document.createElement('canvas');e.width=e.height=512;
  const q=e.getContext('2d');q.font='bold 23px Georgia';q.textAlign='center';q.textBaseline='middle';
  q.fillStyle=q.shadowColor='#fff';q.shadowBlur=4;
  chars.forEach((ch,i)=>q.fillText(ch,i%16*32+16,Math.floor(i/16)*32+17));
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,e);
}
function rgb([h,s,l]){
  s/=100;l/=100;
  const f=n=>{const k=(n+h/30)%12;return l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1));};
  return [f(0),f(8),f(4)];
}
function tone(v){ // 0 core .. 1 edge
  const [a,b]=v<.6?[0,1]:[1,2],f=v<.6?v/.6:(v-.6)/.4,A=PAL[pal][a],Z=PAL[pal][b];
  let dh=Z[0]-A[0];if(dh>180)dh-=360;if(dh<-180)dh+=360;
  return [Math.round((A[0]+dh*f+360)%360/4)*4,Math.round((A[1]+(Z[1]-A[1])*f)/5)*5,Math.round((A[2]+(Z[2]-A[2])*f)/4)*4];
}
function build(){
  const text=[...'Iloveyouyamoo'];
  const chars=[...new Set([...text,'✦','❀'])];
  atlas(chars);
  let n=0;const data=[];
  const add=(px,py,pz,col,size,delay)=>data.push(px,py,pz,...rgb(col),size,delay,R(0,TAU),R(1.2,2.8),
    R(-1.5,1.5),chars.indexOf(text[n++%text.length]),0);
  // parametric rose
  const N=560,M=22;
  for(let i=0;i<N;i++){
    const th=-TAU+i/N*17*Math.PI;
    const phi=Math.PI/2*Math.exp(-th/(8*Math.PI));
    const m=((3.6*th)%TAU+TAU)%TAU;
    const X=1-.5*Math.pow(1.25*Math.pow(1-m/Math.PI,2)-.25,2);
    for(let j=0;j<M;j++){
      const u=Math.pow((j+Math.random()*.7)/(M-.3),.7);
      const y=1.9565*u*u*Math.pow(1.277*u-1,2)*Math.sin(phi);
      const r=X*(u*Math.sin(phi)+y*Math.cos(phi));
      const h=X*(u*Math.cos(phi)-y*Math.sin(phi));
      const rim=u>.93;
      const v=cl(rim?.95:u*.62+(1-i/N)*.22-.05);
      add(r*Math.sin(th),h-.32,r*Math.cos(th),tone(v),rim?1.15:1,.4+(1-i/N)*1.6+u*.5);
    }
  }
  // stem and leaves
  for(let i=0;i<260;i++){const u=i/260,a=i*2.4;
    add(Math.sin(u*2.6)*.14+Math.cos(a)*.022,-.34-u*1.05,Math.sin(a)*.022,[140,50,28+(i%4)*6],.9,u*.8);}
  [[.5,-.82],[3.6,-1.02]].forEach(([az,base])=>{
    for(let i=0;i<22;i++)for(let j=-6;j<=6;j++){
      const u=i/21,v=j/6,half=.2*Math.sin(Math.PI*u)*(1-u*.3);
      const out=.1+u*.62,side=v*half;
      add(out*Math.cos(az)-side*Math.sin(az),base+Math.sin(u*2.2)*.2-v*v*.05,out*Math.sin(az)+side*Math.cos(az),
        [138,60,j==0?68:Math.abs(j)==6?52:32],.9,.5+u*.8);
    }
  });
  for(let i=0;i<170;i++)data.push(0,0,0,...rgb(tone(R(.6,1))),R(.5,1.3),R(0,3),R(0,TAU),R(.5,1.9),
    R(-1.4,1.3),chars.indexOf(Math.random()<.5?'✦':'❀'),1);
  count=data.length/13;
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  const [h,s]=PAL[pal][1];
  c.style.background=`radial-gradient(circle at 50% 43%,hsla(${h},${s}%,35%,.4),#050207 65%)`;
  t0=performance.now();
}
function resize(){
  dpr=Math.min(devicePixelRatio||1,2);
  W=c.clientWidth;H=c.clientHeight;c.width=W*dpr;c.height=H*dpr;
  gl.viewport(0,0,c.width,c.height);
  S=Math.min(W/2.15,H/2.7);
}
function frame(now){
  const T=still?0:now/1000;
  if(last===null){drag=Math.atan2(Math.sin(drag),Math.cos(drag))*.95;tilt*=.95;}
  gl.uniform1f(U.t,still?30:(now-t0)/1000);gl.uniform1f(U.T,T);
  gl.uniform1f(U.yaw,T*TAU/26+drag);gl.uniform1f(U.pitch,.58+.22*Math.sin(T*.23)+tilt);
  gl.uniform1f(U.S,S);gl.uniform1f(U.dpr,dpr);gl.uniform2f(U.res,W,H);
  gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  // solid letters, then soft glow on top
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1f(U.glow,0);gl.drawArrays(gl.POINTS,0,count);
  gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE);
  gl.uniform1f(U.glow,1);gl.drawArrays(gl.POINTS,0,count);
  requestAnimationFrame(frame);
}
c.onpointerdown=e=>{last=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId);};
c.onpointermove=e=>{if(!last)return;
  drag+=(e.clientX-last[0])*.008;
  tilt=Math.max(-1.8,Math.min(1,tilt+(e.clientY-last[1])*.008));
  last=[e.clientX,e.clientY];};
c.onpointerup=c.onpointercancel=()=>last=null;
$('r').onclick=build;
$('p').onclick=()=>{pal=(pal+1)%PAL.length;build();};
addEventListener('resize',resize);
resize();build();requestAnimationFrame(frame);

// music: song.mp3 already starts at 1:40 of the original, so looping repeats that part
const song=new Audio('./song.mp3');
song.loop=true;
song.preload='auto';
song.volume=.7;
const musicButton=$('m');
let musicWanted=true;
const updateMusicButton=()=>{musicButton.textContent=musicWanted?'Music: On':'Music: Off';};
const playSong=()=>{
  musicWanted=true;
  song.play().then(updateMusicButton).catch(updateMusicButton);
};
const toggleSong=()=>{
  if(song.paused){playSong();}
  else{musicWanted=false;song.pause();updateMusicButton();}
};
updateMusicButton();
playSong();
['pointerdown','keydown'].forEach(ev=>addEventListener(ev,playSong,{once:true}));
musicButton.addEventListener('click',e=>{e.stopPropagation();toggleSong();});
song.addEventListener('play',updateMusicButton);
song.addEventListener('pause',updateMusicButton);
