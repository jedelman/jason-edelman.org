// Drawing. Two exact cuts, both done on the graphics card:
//   buildings: tetrahedra cut by the slice's hyperplane (a triangle or a quadrilateral each);
//   creatures and round things: 4D ellipsoids, whose slices are 3D ellipsoids, solved in closed form.
// Everything after that (light, fog, glow) is ordinary picture-making.
import { EDGES, rng } from './m4.js';
import { icosphere } from './shapes.js';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DShadow;
`;
const FRAME = `
uniform vec4 uR,uU,uF,uN,uP,uEye,uRi,uFi; uniform vec2 uRw,uFw,uPw; uniform mat4 uVP; uniform mat4 uLP; uniform float uTime,uShadowPass;
// a building fills both loops, so it's in the picture wherever its place in town is: read the place back to the picture
vec3 toSlice(vec4 p){ vec4 q=p-uP; return vec3(dot(uRi,q),dot(uU,q),dot(uFi,q)); }
`;
const LIGHT = `
uniform vec4 uR,uU,uF,uN,uP,uEye; uniform vec2 uRw,uFw,uPw; uniform vec3 uEye3; uniform float uTime,uFog,uPlan,uShadowOn,uBell,uHush; uniform mat4 uLP; uniform vec3 uSun; uniform vec3 uShop; uniform vec4 uQuiet;
uniform sampler3D uTex; uniform sampler2DShadow uShadow;
const vec3 HIGH=vec3(.36,.72,.70), HAZE=vec3(.105,.275,.335), LOW=vec3(.035,.075,.135), AMBER=vec3(1.,.62,.28), TEAL=vec3(.25,.95,.85);
const vec2 LOOP=vec2(14.,7.); vec2 loopAt(vec3 q){ return uPw+uRw*q.x+uFw*q.z; } vec2 lap(vec2 w){ return w-LOOP*floor(w/LOOP+.5); }
// The paving and the stone run round the loops too, and join up. Each loop has its own way through the block of pattern, aslant to every street
// so nothing smears, and where the two ends meet they fade into each other.
uniform float uRound; const vec3 D5=vec3(.57735), D6=vec3(.70711,-.70711,0.);
vec4 rtex(vec3 g,vec2 l,float k,vec3 o){ if(uRound<.5) return texture(uTex,g*k+o); vec3 a=(g+D5*l.x+D6*l.y)*k, gx=dFdx(a), gy=dFdy(a); vec2 w=lap(l), v=w-LOOP*sign(w), m=.5*smoothstep(LOOP*.36,LOOP*.5,abs(w));
  vec4 c=textureGrad(uTex,(g+D5*w.x+D6*w.y)*k+o,gx,gy); if(m.x>0.) c=mix(c,textureGrad(uTex,(g+D5*v.x+D6*w.y)*k+o,gx,gy),m.x);
  if(m.y>0.){ vec4 e=textureGrad(uTex,(g+D5*w.x+D6*v.y)*k+o,gx,gy); if(m.x>0.) e=mix(e,textureGrad(uTex,(g+D5*v.x+D6*v.y)*k+o,gx,gy),m.x); c=mix(c,e,m.y); } return c; }
float hash1(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
vec3 water(vec3 d){ float h=d.y; vec3 c=mix(HAZE,HIGH,smoothstep(.0,.95,h)*.8); c=mix(c,LOW,smoothstep(.0,-.6,h));
  float s=0.; float a=atan(d.x,d.z); s=pow(.5+.5*sin(a*9.+uTime*.05+sin(a*4.-uTime*.03)*2.),4.)*.5+pow(.5+.5*sin(a*15.-uTime*.04),6.)*.3; c+=vec3(.10,.17,.15)*s*smoothstep(.05,.6,h); return c; }
// every corner has a lantern on a tether; this is the nearest one's light. Its brightness follows the shop's bell.
float lampOn(vec3 j){ if(abs(j.y-2.)<.1&&abs(j.z)<.1) return 0.; if(distance(j,vec3(4.,9.,1.))<.1) return 0.; if(distance(j*14.,uQuiet.xyz)<uQuiet.w+1.) return 0.;
  float d=abs(j.x-uShop.x)+abs(j.y-uShop.y)+abs(j.z-uShop.z); float on=.75; if(uBell>=0.&&d<=5.) on+=2.2*smoothstep(d-.2,d+.4,uBell)*(1.-smoothstep(14.,22.,uBell)); return on; }
// Round the back, half way round the fifth, somebody else's lanterns hang in the same places.
vec3 lampLight(vec4 p,vec3 n,vec2 w,out float near){ vec3 g=p.xzw, j=floor(g/14.+.5); vec4 l=vec4(j.x*14.,3.5,j.y*14.,j.z*14.); vec4 d=l-p; vec3 flatd=vec3(dot(uR,d),dot(uU,d),dot(uF,d)); float on=lampOn(j); near=on; vec3 c=vec3(0.);
  for(int i=0;i<2;i++){ vec2 e=lap(vec2(float(i)*7.,0.)-w); float k=(1.-smoothstep(3.6,6.6,abs(e.x))); if(k<=0.) continue; float r=sqrt(dot(d,d)+dot(e,e)); vec3 dir=(flatd+vec3(dot(uRw,e),0.,dot(uFw,e)))/r; c+=(i==0?AMBER:TEAL)*k*(max(0.,dot(n,dir)*.75+.25))*2.1/(1.+r*r*.13+r*r*r*r*.0011); }
  return c*on; }
float shadow(vec3 q,float nl){ if(uShadowOn<=0.) return 1.; vec4 s=uLP*vec4(q,1.); vec3 c=s.xyz*.5+.5; if(any(lessThan(c.xy,vec2(.01)))||any(greaterThan(c.xy,vec2(.99)))) return 1.; float b=.0012+.003*(1.-nl); float e=1./1536.;
  float v=0.; for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*e*.9; v+=texture(uShadow,vec3(c.xy+o,c.z-b)); } vec2 k=abs(c.xy-.5)*2.; return mix(1.,mix(v*.25,1.,smoothstep(.8,.98,max(k.x,k.y))),uShadowOn); }
float caustic(vec4 p,vec2 w){ float t=uTime*.018; float a=rtex(p.xzw,w,.085,vec3(t,-t*.7,t*.5)).r,b=rtex(p.xzw,w,.10795,vec3(-t*.8,t,.37)).r; float c=1.-min(a,b); return pow(c,7.)*1.9; }
vec3 fogged(vec3 c,vec3 q){ vec3 d=q-uEye3; float r=length(d); d/=r; float f=1.-exp(-pow(r*uFog,1.45)); return mix(c,water(d)*(1.-.0*r),f); }
vec4 lit(vec3 alb,vec3 n,vec4 p,vec3 q,float ao,float em,float sheen){
  vec3 upv=vec3(uR.y,uU.y,uF.y); float up=dot(n,upv); float nl=max(0.,dot(n,uSun)); float sh=shadow(q+n*.05,nl);
  vec3 sky=mix(vec3(.17,.22,.34),vec3(.46,.78,.80),.5+.5*up)*mix(.72,1.05,ao);
  vec2 w2=loopAt(q); float k=caustic(p,w2)*smoothstep(-.1,.7,up);
  vec3 L=sky*.52*ao+vec3(.92,1.02,.92)*nl*sh*(.44+.42*k)+vec3(.30,.6,.52)*k*.08; float nr; L+=lampLight(p,n,w2,nr)*mix(.5,1.,ao);
  vec3 v=normalize(uEye3-q); float rim=pow(1.-max(0.,dot(n,v)),3.); vec3 c=alb*L+rim*vec3(.18,.42,.42)*(.25+.75*max(up,0.))*sheen;
  c=mix(c,alb*1.12,clamp(em,0.,1.)); return vec4(fogged(c,q),clamp(em,0.,1.)*exp(-length(q-uEye3)*uFog*.7)); }
vec4 finish(vec4 c){ vec3 x=c.rgb*1.16; x=x/(1.+x*.30); x=pow(max(x,0.),vec3(.86)); float n=hash1(vec3(gl_FragCoord.xy,fract(uTime)))-.5; return vec4(x+n/255.,c.a); }
`;
const flat4 = EDGES.flat(2); // 16 masks x 4 edges x 2 corners
const TET_VS = HEAD + FRAME + `
uniform sampler2D uTet; uniform mat4 uM; uniform vec4 uO; uniform vec2 uGrow;
out vec4 vP; out vec4 vL; out vec3 vQ; flat out vec4 vN; flat out vec4 vNl; flat out vec4 vMat;
const int E[128]=int[128](${flat4.join(',')});
void main(){ int id=gl_VertexID/6, vi=gl_VertexID-id*6; ivec2 b=ivec2((id&255)*6,id>>8);
  vec4 l[4]; vec4 p[4]; float d[4]; int m=0; for(int i=0;i<4;i++){ l[i]=texelFetch(uTet,b+ivec2(i,0),0); p[i]=uM*l[i]+uO; d[i]=dot(uN,p[i]-uP); if(d[i]>=0.) m|=1<<i; }
  vNl=texelFetch(uTet,b+ivec2(4,0),0); vN=uM*vNl; vMat=texelFetch(uTet,b+ivec2(5,0),0);
  if(m==0||m==15||(uShadowPass<.5&&dot(vN,uEye-p[0])<=0.)){ gl_Position=vec4(0.,0.,-9.,1.); return; }
  int k=vi<3?vi:(vi==3?2:vi==4?1:3); int o=m*8+k*2; int i=E[o], j=E[o+1]; float t=d[i]/(d[i]-d[j]);
  vP=mix(p[i],p[j],t); vL=mix(l[i],l[j],t); vQ=toSlice(vP); gl_Position=(uShadowPass>.5?uLP:uVP)*vec4(vQ,1.); }`;
const TET_FS = HEAD + LIGHT + `
in vec4 vP; in vec4 vL; in vec3 vQ; flat in vec4 vN; flat in vec4 vNl; flat in vec4 vMat; out vec4 o;
uniform vec3 uPal[64]; uniform int uPalId; uniform float uSeed; 
void main(){ vec3 n=normalize(vec3(dot(uR,vN),dot(uU,vN),dot(uF,vN))); int slot=int(vMat.x+.5), mat=int(vMat.y+.5); float id=vMat.z;
  vec3 a=uPal[uPalId*8+slot]; float em=0., ao=1., sheen=1.;
  // the three directions that lie in this wall: drop whichever the wall faces
  vec3 g=vL.xzw, w=abs(vNl.xzw); float wy=abs(vNl.y); vec3 s= wy>.8? g : w.x>w.y&&w.x>w.z? vec3(vL.y,g.y,g.z) : w.y>w.z? vec3(g.x,vL.y,g.z) : vec3(g.x,g.y,vL.y); vec2 lw=loopAt(vQ);
  vec4 tx=rtex(s,lw,.16,vec3(uSeed*.013)); vec4 fine=rtex(s,lw,.6,vec3(.3));
  if(mat==0){ a*=.92+.16*tx.b; a=mix(a,a*vec3(.62,.78,.74),smoothstep(.55,.9,tx.a+.35*exp(-vP.y*.8))*.7); }
  else if(mat==1){ vec4 st=rtex(s,lw,.075,vec3(uSeed*.017)); float j=smoothstep(.02,.16,st.r); a=mix(vec3(.10,.19,.18),mix(vec3(.17,.33,.30),vec3(.36,.52,.43),st.g),j); a*=.75+.5*fine.b; a=mix(a,vec3(.42,.60,.34),smoothstep(.6,.85,tx.a)*.45*step(.3,n.y+.6)); ao*=mix(.55,1.,j);
    float gl=smoothstep(.05,.0,abs(st.r-.07))*step(.86,rtex(s,lw,.03,vec3(.5)).b+.25*sin(uTime*.3+uSeed)); a=mix(a,vec3(.45,1.,.75),gl*.35); em+=gl*.25; }
  else if(mat==2){ float r=vL.y*3.2; float row=floor(r); float f=fract(r); float q=fract((w.x>w.y?g.y:g.x)*1.7+row*.5); float sc=smoothstep(.0,.18,f-(abs(q-.5)*abs(q-.5))*1.6); a*=mix(.62,1.08,sc)*(.9+.2*tx.g); }
  else if(mat==3){ float h=hash1(vec3(id,uSeed,2.)); float on=step(.30,h)*(.85+.15*sin(uTime*(.5+h)+h*40.)); vec3 warm=mix(vec3(1.,.58,.20),vec3(1.,.78,.40),hash1(vec3(id,uSeed,5.))); warm*=.82+.3*smoothstep(-.5,.5,fract(vL.y*.8)-.5); if(h>.93) warm=vec3(.55,.95,.80); a=mix(vec3(.10,.20,.27),warm,on); em=on*.95; sheen=2.; }
  else if(mat==4){ float q=(w.x>w.y?g.y:g.x)*2.3; float st=smoothstep(.45,.55,abs(fract(q)-.5)*2.); a=mix(a,vec3(1.,.95,.85),st); em=.10; }
  else if(mat==5){ vec4 st=rtex(vP.xzw,lw,.11,vec3(0.)); a=mix(vec3(.26,.34,.34),a,.55)*(.72+.4*st.g)*mix(.55,1.,smoothstep(.03,.14,st.r)); }
  else { vec4 st=rtex(s,lw,.3,vec3(0.)); a=vec3(.06,.13,.14)*(.6+st.g); }
  if(wy<.8) ao*=mix(.45,1.,smoothstep(0.,1.5,vP.y)); else if(vNl.y<0.) ao*=.9;
  if(uPlan>.01){ em=max(em,0.); a=mix(a,a*1.15,uPlan); ao=mix(ao,1.,uPlan); }
  o=finish(lit(a,n,vP,vQ,ao,em,sheen)); }`;
const BALL_VS = HEAD + FRAME + `
layout(location=0) in vec3 aS; layout(location=1) in vec4 iC; layout(location=2) in vec4 iA0; layout(location=3) in vec4 iA1; layout(location=4) in vec4 iA2; layout(location=5) in vec4 iA3; layout(location=6) in vec4 iCol; layout(location=7) in vec4 iFx; layout(location=8) in vec4 iW;
out vec4 vP; out vec3 vQ; out vec3 vN; out vec4 vB; out vec2 vBw; flat out vec4 vCol; flat out vec4 vFx;
void cull(){ gl_Position=vec4(0.,0.,-9.,1.); }
void main(){ vCol=iCol; vFx=iFx; vec4 c=iC; float sw=iFx.x*c.y*c.y*.35; c.x+=sin(uTime*.9+c.y*.5+iFx.z)*sw; c.z+=cos(uTime*.7+c.y*.4+iFx.z*1.3)*sw; c.w+=sin(uTime*.6+iFx.z*2.1)*sw;
  vec4 R=uR,U=uU,F=uF,P=uP; vec2 Rw=uRw*iW.zw, Fw=uFw*iW.zw, qw=(uPw-iW.xy)*iW.zw; if(iFx.w>.5){ R=vec4(1.,0.,0.,0.); U=vec4(0.,1.,0.,0.); F=vec4(0.,0.,1.,0.); P=vec4(0.); Rw=Fw=qw=vec2(0.); } // people are placed in the picture itself
  vec4 dq=P-c, q=vec4(dot(iA0,dq),dot(iA1,dq),dot(iA2,dq),dot(iA3,dq));
  vec4 a=vec4(dot(iA0,R),dot(iA1,R),dot(iA2,R),dot(iA3,R)), b=vec4(dot(iA0,U),dot(iA1,U),dot(iA2,U),dot(iA3,U)), f=vec4(dot(iA0,F),dot(iA1,F),dot(iA2,F),dot(iA3,F));
  float l00=sqrt(dot(a,a)+dot(Rw,Rw)), l10=dot(b,a)/l00, l20=(dot(f,a)+dot(Fw,Rw))/l00, l11=sqrt(max(dot(b,b)-l10*l10,1e-9)), l21=(dot(f,b)-l20*l10)/l11, l22=sqrt(max(dot(f,f)+dot(Fw,Fw)-l20*l20-l21*l21,1e-9));
  vec3 g=-vec3(dot(a,q)+dot(Rw,qw),dot(b,q),dot(f,q)+dot(Fw,qw)); float y0=g.x/l00,y1=(g.y-l10*y0)/l11,y2=(g.z-l20*y0-l21*y1)/l22; float u2=y2/l22,u1=(y1-l21*u2)/l11,u0=(y0-l10*u1-l20*u2)/l00;
  vec4 res=q+a*u0+b*u1+f*u2; vec2 resw=qw+Rw*u0+Fw*u2; float r2=1.-dot(res,res)-dot(resw,resw); if(r2<=0.){ cull(); return; } float r=sqrt(r2);
  float x2=aS.z/l22,x1=(aS.y-l21*x2)/l11,x0=(aS.x-l10*x1-l20*x2)/l00; vQ=vec3(u0,u1,u2)+r*vec3(x0,x1,x2);
  vN=vec3(l00*aS.x,l10*aS.x+l11*aS.y,l20*aS.x+l21*aS.y+l22*aS.z); vP=uP+uR*vQ.x+uU*vQ.y+uF*vQ.z; vB=res+r*(a*x0+b*x1+f*x2); vBw=resw+r*(Rw*x0+Fw*x2);
  gl_Position=(uShadowPass>.5?uLP:uVP)*vec4(vQ,1.); }`;
// what's painted on a creature is painted on its whole 4D skin (vB is a point of the unit 3-sphere), so a slice shows a slice of the paint
const BALL_FS = HEAD + LIGHT + `
in vec4 vP; in vec3 vQ; in vec3 vN; in vec4 vB; in vec2 vBw; flat in vec4 vCol; flat in vec4 vFx; out vec4 o; uniform float uClear;
void main(){ vec3 n=normalize(vN); vec3 a=vCol.rgb; float em=vCol.a, ao=mix(.55,1.,smoothstep(-.1,1.,vP.y)), sheen=1.; int t=int(vFx.y+.5); vec2 lw=loopAt(vQ); vec3 sk=vB.xzw+vec3(vBw.x,vBw.y,-vBw.x*.6);
  if(t==1){ float q=texture(uTex,sk*.55+vFx.z*.1).r; a=mix(a*1.25+.08,a,smoothstep(.10,.24,q)); }
  else if(t==2){ sheen=0.; a=mix(a,vec3(1.,.95,.8),.35*max(0.,dot(n,normalize(uEye3-vQ)))); }
  else if(t==3){ a*=.72+.42*smoothstep(-.8,.9,vB.y); a+=.05*rtex(vP.xyz,lw,.4,vec3(0.)).b; }
  else if(t==4){ vec3 v=normalize(uEye3-vQ); float f=pow(1.-abs(dot(n,v)),2.2); float s=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.3,.9,-.2)))),40.); vec3 c=vCol.rgb*(f*.45+.05)+s*.7; float fg=exp(-pow(length(vQ-uEye3)*uFog,1.45)); o=vec4(c*fg,f*.25*fg); return; }
  else if(t==6){ float r=vP.y*2.1; vec4 st=rtex(vP.xyz,lw,.16,vec3(vFx.z)); a*=.92+.14*st.b; a*=mix(.86,1.,smoothstep(.0,.1,abs(fract(r)-.5))); }
  else if(t==7){ float q=texture(uTex,sk*.8+.1).r; float q2=texture(uTex,vec3(vB.y,sk.xz)*1.9).b; vec3 moss=vec3(.30,.50,.36); a=mix(a,a*1.35+vec3(.02,.05,.04),smoothstep(.2,.07,q)); a=mix(a,moss,smoothstep(.45,.75,q2+vB.y*.35)*.8); ao*=mix(.6,1.,smoothstep(-.9,.3,vB.y)); }
  o=finish(lit(a,n,vP,vQ,ao,em,sheen)); }`;
const GROUND_VS = HEAD + FRAME + `
uniform float uY; out vec4 vP; out vec3 vQ; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vec2 k=c*170.; float u=uU.y>.02?(uY-uP.y)/uU.y:-1e4; vQ=vec3(k.x,u,k.y); vP=uP+uR*k.x+uU*u+uF*k.y; gl_Position=uVP*vec4(vQ,1.); if(uU.y<=.02) gl_Position=vec4(0.,0.,-9.,1.); }`;
const GROUND_FS = HEAD + LIGHT + `
in vec4 vP; in vec3 vQ; out vec4 o;
void main(){ vec3 g=vP.xzw; vec2 lw=loopAt(vQ), dw=lap(lw); vec3 r=mod(g+2.5,14.)-2.5, st=step(r,vec3(2.5)); float c=st.x+st.y+st.z; vec3 e=abs(r-mix(vec3(7.),vec3(0.),st)); vec3 hw=mix(vec3(4.5),vec3(2.5),st);
  float far=length(vQ-uEye3); vec4 cob=rtex(g,lw,.19,vec3(0.)); if(cob.g<smoothstep(.40,.07,uU.y)*1.02) discard; /* as you tilt, the paving goes, stone by stone */ vec4 big=rtex(g,lw,.021,vec3(.2)); float seam=mix(smoothstep(.02,.13,cob.r),.85,smoothstep(20.,60.,far));
  vec3 a=mix(vec3(.13,.22,.25),mix(vec3(.38,.47,.47),vec3(.56,.53,.48),cob.g),seam)*(.80+.4*big.b); a=mix(a,vec3(.28,.42,.27),smoothstep(.55,.8,big.a+.25*(1.-seam))*.55);
  float ao=1.; // the gutter: darker where the street meets a block
  vec3 toWall=hw-e; float edge=1e3; if(st.x>.5) edge=min(edge,toWall.x+ (st.y+st.z<1.5?0.:0.)); if(st.y>.5) edge=min(edge,toWall.y); if(st.z>.5) edge=min(edge,toWall.z);
  if(c<2.5){ float ed=1e3; if(st.x>.5) ed=min(ed,2.5-abs(r.x)); if(st.y>.5) ed=min(ed,2.5-abs(r.y)); if(st.z>.5) ed=min(ed,2.5-abs(r.z)); ao=mix(.55,1.,smoothstep(0.,1.1,ed)); a=mix(vec3(.62,.60,.52),a,smoothstep(.10,.16,abs(ed-.22))); }
  else { // a corner: a compass laid in the paving, with one point for each of the six ways out
    float d=length(vec4(r,length(dw))); float star=max(max(abs(r.x),abs(r.y)),abs(r.z))*1.6-d*.62; float ring=smoothstep(.07,.03,abs(d-1.75)); a=mix(a,vec3(.86,.74,.50),max(ring,smoothstep(.30,.36,star)*step(d,1.6))*.75); }
  float qd=distance(g,uQuiet.xyz); if(qd<uQuiet.w+6.){ float k=smoothstep(uQuiet.w+1.,uQuiet.w-1.,qd); vec3 sand=mix(vec3(.38,.42,.38),vec3(.52,.50,.42),big.b)*(.85+.25*cob.g); float rip=.5+.5*sin(qd*3.1+big.a*5.); sand*=.88+.16*rip; a=mix(a,sand,k); ao=mix(ao,mix(.45,1.,smoothstep(10.5,17.,qd)),k); }
  if(abs(g.y-28.)<4.&&abs(g.z)<4.) ao*=mix(.45,1.,smoothstep(2.5,4.,max(abs(g.y-28.),abs(g.z))));
  o=finish(lit(a,normalize(vec3(uR.y,uU.y,uF.y)),vP,vQ,ao,0.,.0)); }`;
const SKY_VS = HEAD + `uniform vec4 uCam; uniform mat3 uCamM; out vec3 vD; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; vD=uCamM*vec3((c-uCam.zw)*uCam.xy,1.); gl_Position=vec4(c,.99999,1.); }`;
const SKY_FS = HEAD + LIGHT + `in vec3 vD; out vec4 o; void main(){ o=finish(vec4(water(normalize(vD)),0.)); }`;
// marine snow: small 4D motes in a box that wraps round you, so motes swell and vanish as they cross your slice
const SNOW_VS = HEAD + FRAME + `uniform float uPx; layout(location=0) in vec4 aP; out float vA; void main(){ vec4 q=aP*vec4(44.,26.,44.,16.); q.y-=uTime*.32; q.xzw+=sin(uTime*.2+aP.wxy*40.)*.5; vec4 L=vec4(44.,26.,44.,16.); vec4 e=uP; 
  vec4 d=mod(q-e+L*.5,L)-L*.5; d=uR*dot(uR,d)+uU*dot(uU,d)+uF*dot(uF,d)+uN*dot(uN,d); float h=dot(uN,d); float r2=.30-h*h; vec3 s=vec3(dot(uR,d),dot(uU,d)+2.,dot(uF,d)); gl_Position=uVP*vec4(s,1.); if(r2<=0.) gl_Position=vec4(0.,0.,-9.,1.); gl_PointSize=clamp(uPx*.045*sqrt(max(r2,0.))/gl_Position.w*1.9,1.,9.*uPx/900.); vA=.5*smoothstep(26.,10.,gl_Position.w)*smoothstep(.6,2.5,gl_Position.w); }`;
const SNOW_FS = HEAD + `in float vA; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.2,d)*vA; o=vec4(vec3(.75,.95,.88)*a,a*.15); }`;
// glows: light hanging in the water round a lamp. A glow is wide in all four directions, so you see its slice even when the lamp itself is off it
const GLOW_VS = HEAD + FRAME + `layout(location=0) in vec4 iC; layout(location=1) in vec4 iCol; out vec2 vC; /* iC: right, up, forward, and how far out of the slice */ flat out vec3 vCol; uniform float uAsp,uFocal; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float h=iC.w; float R=abs(iCol.a); vec3 s=iC.xyz; float k=exp(-h*h/(R*R*.28)); vC=c; vec4 p=uVP*vec4(s,1.); p.xy+=c*R*vec2(uFocal/uAsp,uFocal); p.z-=.02*p.w; vCol=iCol.rgb*k*exp(-p.w*.012)*smoothstep(1.5,8.,p.w); gl_Position=k<.02?vec4(0.,0.,-9.,1.):p; }`;
const GLOW_FS = HEAD + `in vec2 vC; flat in vec3 vCol; out vec4 o; void main(){ float d=length(vC); float a=pow(max(0.,1.-d),2.6); o=vec4(vCol*a,a*.0); }`;
const QUAD_VS = HEAD + `out vec2 v; void main(){ v=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=vec4(v*2.-1.,0.,1.); }`;
const DOWN_FS = HEAD + `in vec2 v; out vec4 o; uniform sampler2D uA; uniform vec2 uD; uniform float uFirst; vec4 s(vec2 q){ vec4 c=texture(uA,q); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c.rgb*=c.a*.62+smoothstep(.9,1.15,l)*.10; } return c; } void main(){ o=(s(v)*4.+s(v+uD*vec2(1.,1.))+s(v+uD*vec2(-1.,1.))+s(v+uD*vec2(1.,-1.))+s(v-uD))*.125; }`;
const UP_FS = HEAD + `in vec2 v; out vec4 o; uniform sampler2D uA,uB; uniform vec2 uD; uniform float uK; void main(){ vec4 c=vec4(0.); c+=texture(uA,v+vec2(-2.,0.)*uD)+texture(uA,v+vec2(2.,0.)*uD)+texture(uA,v+vec2(0.,2.)*uD)+texture(uA,v+vec2(0.,-2.)*uD); c+=2.*(texture(uA,v+vec2(-1.,1.)*uD)+texture(uA,v+vec2(1.,1.)*uD)+texture(uA,v+vec2(1.,-1.)*uD)+texture(uA,v+vec2(-1.,-1.)*uD)); o=texture(uB,v)+c/12.*uK; }`;
const OUT_FS = HEAD + `in vec2 v; out vec4 o; uniform sampler2D uA,uB; uniform float uT,uWarp; void main(){ vec2 c=v-.5; vec2 w=v+c*dot(c,c)*uWarp; vec3 a=texture(uA,w).rgb; if(uWarp>.001){ a.r=texture(uA,w+c*uWarp*.05).r; a.b=texture(uA,w-c*uWarp*.05).b; } vec3 b=texture(uB,v).rgb; a+=b*.42*(1.-a*.55); a=min(a,vec3(1.)); a=mix(a,a*a*(3.-2.*a),.22); float g=dot(a,vec3(.3,.6,.1)); a=mix(vec3(g),a,1.26); a*=1.-dot(c,c)*.62; float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+uT)*43758.5)-.5; o=vec4(a+n*.012,1.); }`;

export function makeGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = (vs, fs) => { const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, u }; };
  const depthFS = HEAD + 'void main(){}', G = { gl };
  G.tet = prog(TET_VS, TET_FS); G.tetD = prog(TET_VS, depthFS); G.ball = prog(BALL_VS, BALL_FS); G.ballD = prog(BALL_VS, depthFS); G.ground = prog(GROUND_VS, GROUND_FS); G.sky = prog(SKY_VS, SKY_FS);
  G.snow = prog(SNOW_VS, SNOW_FS); G.glow = prog(GLOW_VS, GLOW_FS); G.down = prog(QUAD_VS, DOWN_FS); G.up = prog(QUAD_VS, UP_FS); G.out = prog(QUAD_VS, OUT_FS);
  gl.bindVertexArray(G.empty = gl.createVertexArray());

  // a repeating block of 3D pattern: cell edges, cell colour, two clouds. Streets, stone and light all read slices of it
  { const N = 48, C = 6, r = rng(5), f = [], d = new Uint8Array(N ** 3 * 4); for (let i = 0; i < C ** 3; i++) f.push([r(), r(), r(), r()]);
    const cloud = (n, sd) => { const q = rng(sd), v = Float32Array.from({ length: n ** 3 }, q), at = (x, y, z) => v[(x % n) + (y % n) * n + (z % n) * n * n], s = (t) => t * t * (3 - 2 * t); return (x, y, z) => { x *= n; y *= n; z *= n; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = s(x - i), b = s(y - j), c = s(z - k), m = (p, q, t) => p + (q - p) * t; return m(m(m(at(i, j, k), at(i + 1, j, k), a), m(at(i, j + 1, k), at(i + 1, j + 1, k), a), b), m(m(at(i, j, k + 1), at(i + 1, j, k + 1), a), m(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), a), b), c); }; };
    const c1 = cloud(6, 9), c2 = cloud(12, 10), c3 = cloud(5, 11), c4 = cloud(11, 12); let o = 0;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = [x / N * C, y / N * C, z / N * C], q = p.map(Math.floor); let a = 9, b = 9, id = 0;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const g = [q[0] + i, q[1] + j, q[2] + k], h = f[(g[0] + C) % C + (g[1] + C) % C * C + (g[2] + C) % C * C * C], e = (g[0] + h[0] - p[0]) ** 2 + (g[1] + h[1] - p[1]) ** 2 + (g[2] + h[2] - p[2]) ** 2; if (e < a) { b = a; a = e; id = h[3]; } else if (e < b) b = e; }
      const u = x / N, v = y / N, w = z / N; d[o++] = Math.min(255, (Math.sqrt(b) - Math.sqrt(a)) * 330); d[o++] = id * 255; d[o++] = (c1(u, v, w) * 0.65 + c2(u, v, w) * 0.35) * 255; d[o++] = (c3(u, v, w) * 0.65 + c4(u, v, w) * 0.35) * 255; }
    G.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, G.tex); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, N, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }

  G.loadTets = (protos) => { let n = 0; for (const p of protos) { p.first = n; n += p.n; } const h = Math.ceil(n / 256), d = new Float32Array(1536 * h * 4); let o = 0; for (const p of protos) { d.set(p.m.t, o); o += p.m.t.length; p.m = null; }
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1536, h, 0, gl.RGBA, gl.FLOAT, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); };

  // round things: three sizes of sphere, one stream of instances for each
  const STRIDE = 32; G.STRIDE = STRIDE; G.lods = [1, 2, 4].map((s) => { const { V, F } = icosphere(s), va = gl.createVertexArray(); gl.bindVertexArray(va); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V.flat()), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(F.flat()), gl.STATIC_DRAW); const cap = s === 4 ? 1200 : 12000, data = new Float32Array(cap * STRIDE), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 8; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); } return { va, ib, data, n: 0, cap, count: F.length * 3 }; });
  G.clearBalls = () => { for (const l of G.lods) l.n = 0; };
  G.put = (lod, arr, count) => { const l = G.lods[lod], k = Math.min(count, l.cap - l.n); if (k <= 0) return; l.data.set(k === count && arr.length === count * STRIDE ? arr : arr.subarray(0, k * STRIDE), l.n * STRIDE); l.n += k; };
  G.sendBalls = () => { for (const l of G.lods) if (l.n) { gl.bindBuffer(gl.ARRAY_BUFFER, l.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, l.data, 0, l.n * STRIDE); } };
  G.drawBalls = () => { for (const l of G.lods) if (l.n) { gl.bindVertexArray(l.va); gl.drawElementsInstanced(gl.TRIANGLES, l.count, gl.UNSIGNED_SHORT, 0, l.n); } gl.bindVertexArray(G.empty); };

  { const r = rng(3), n = 3600, d = Float32Array.from({ length: n * 4 }, r); G.snowVA = gl.createVertexArray(); gl.bindVertexArray(G.snowVA); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); G.snowN = n; }
  { G.glowVA = gl.createVertexArray(); gl.bindVertexArray(G.glowVA); G.glowB = gl.createBuffer(); G.glows = new Float32Array(2400 * 8); G.glowN = 0; gl.bindBuffer(gl.ARRAY_BUFFER, G.glowB); gl.bufferData(gl.ARRAY_BUFFER, G.glows.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(G.empty); }
  G.addGlow = (c, col, R) => { if (G.glowN < 2400) G.glows.set([...c, ...col, R], G.glowN++ * 8); };

  const SH = 1536; { const t = G.shadowTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    G.shadowFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, G.shadowFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }

  let W = 0, H = 0; const target = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  G.size = (w, h) => { if (w === W && h === H) return; W = w; H = h; canvas.width = w; canvas.height = h; const kill = (o) => { if (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); } }; kill(G.scene); (G.chain ?? []).forEach(kill); if (G.ms) { gl.deleteFramebuffer(G.ms.f); gl.deleteRenderbuffer(G.ms.c); gl.deleteRenderbuffer(G.ms.d); }
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), f = gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); G.ms = { f, c, d };
    G.scene = target(w, h); G.chain = []; let a = w, b = h; for (let i = 0; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); G.chain.push(target(a, b)); G.chain.push(target(a, b)); } };

  const setFrame = (p, V, shadow) => { const u = p.u; gl.useProgram(p.p); for (const k of ['R', 'U', 'F', 'N', 'P', 'Eye', 'Ri', 'Fi']) if (u['u' + k]) gl.uniform4fv(u['u' + k], V[k]); for (const k of ['Rw', 'Fw', 'Pw']) if (u['u' + k]) gl.uniform2fv(u['u' + k], V[k]); if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, V.VP); if (u.uLP) gl.uniformMatrix4fv(u.uLP, false, V.LP); if (u.uTime) gl.uniform1f(u.uTime, V.time); if (u.uShadowPass) gl.uniform1f(u.uShadowPass, shadow ? 1 : 0);
    if (u.uTet) gl.uniform1i(u.uTet, 0); if (u.uTex) gl.uniform1i(u.uTex, 1); if (u.uShadow) gl.uniform1i(u.uShadow, 2); if (u.uEye3) gl.uniform3fv(u.uEye3, V.eye3); if (u.uFog) gl.uniform1f(u.uFog, V.fog); if (u.uRound) gl.uniform1f(u.uRound, V.round); if (u.uPlan) gl.uniform1f(u.uPlan, V.plan); if (u.uShadowOn) gl.uniform1f(u.uShadowOn, V.shadows); if (u.uSun) gl.uniform3fv(u.uSun, V.sun); if (u.uBell) gl.uniform1f(u.uBell, V.bell); if (u.uShop) gl.uniform3fv(u.uShop, V.shop); if (u.uQuiet) gl.uniform4fv(u.uQuiet, V.quiet); if (u.uPal) gl.uniform3fv(u.uPal, V.pal); if (u.uPx) gl.uniform1f(u.uPx, H); if (u.uCam) gl.uniform4fv(u.uCam, V.cam); if (u.uCamM) gl.uniformMatrix3fv(u.uCamM, false, V.camM); if (u.uAsp) gl.uniform1f(u.uAsp, W / H); if (u.uFocal) gl.uniform1f(u.uFocal, V.focal); if (u.uY) gl.uniform1f(u.uY, 0); };
  const drawTets = (p, list, low) => { const u = p.u; for (const b of list) { gl.uniformMatrix4fv(u.uM, false, b.k < 1 && b.k > 0 ? b.mat.map((v) => v * b.k * b.k * (3 - 2 * b.k)) : b.mat); gl.uniform4fv(u.uO, b.O); if (u.uPalId) { gl.uniform1i(u.uPalId, b.pal); gl.uniform1f(u.uSeed, b.seed); } gl.drawArrays(gl.TRIANGLES, b.p.first * 6, (low ? b.p.low : b.close ? b.p.n : b.p.near) * 6); } };

  G.render = (V, list, casters) => {
    G.sendBalls(); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.CULL_FACE);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, G.tex); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindVertexArray(G.empty);
    if (V.shadows) { gl.bindFramebuffer(gl.FRAMEBUFFER, G.shadowFB); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); setFrame(G.tetD, V, true); drawTets(G.tetD, casters); setFrame(G.ballD, V, true); G.drawBalls(); gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.shadowTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.ms.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    setFrame(G.tet, V); drawTets(G.tet, list, V.low); setFrame(G.ball, V); G.drawBalls(); setFrame(G.ground, V); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthFunc(gl.LEQUAL); setFrame(G.sky, V); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthFunc(gl.LESS);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE); gl.depthMask(false);
    if (G.glass?.n) { const l = G.lods[1], n = G.glass.n; gl.bindBuffer(gl.ARRAY_BUFFER, l.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, G.glass.data, 0, n * STRIDE); setFrame(G.ball, V); gl.bindVertexArray(l.va); gl.drawElementsInstanced(gl.TRIANGLES, l.count, gl.UNSIGNED_SHORT, 0, n); gl.bindVertexArray(G.empty); }
    if (G.glowN) { gl.bindBuffer(gl.ARRAY_BUFFER, G.glowB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, G.glows, 0, G.glowN * 8); setFrame(G.glow, V); gl.bindVertexArray(G.glowVA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, G.glowN); }
    if (V.plan < 0.5) { setFrame(G.snow, V.dust ? { ...V, ...V.dust } : V); gl.bindVertexArray(G.snowVA); gl.drawArrays(gl.POINTS, 0, G.snowN); }
    gl.bindVertexArray(G.empty); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, G.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, G.scene.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    const bind = (u, t, i) => { gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, 3 + i); }; let src = G.scene;
    gl.useProgram(G.down.p); for (let i = 0; i < 5; i++) { const d = G.chain[i * 2]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); bind(G.down.u.uA, src.t, 0); gl.uniform2f(G.down.u.uD, 0.5 / d.w, 0.5 / d.h); gl.uniform1f(G.down.u.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); src = d; }
    gl.useProgram(G.up.p); for (let i = 3; i >= 0; i--) { const d = G.chain[i * 2 + 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); bind(G.up.u.uA, src.t, 0); bind(G.up.u.uB, G.chain[i * 2].t, 1); gl.uniform2f(G.up.u.uD, 0.5 / src.w, 0.5 / src.h); gl.uniform1f(G.up.u.uK, 0.85); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); src = d; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(G.out.p); bind(G.out.u.uA, G.scene.t, 0); bind(G.out.u.uB, src.t, 1); gl.uniform1f(G.out.u.uT, V.time % 10); gl.uniform1f(G.out.u.uWarp, V.warp); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  G.glass = { data: new Float32Array(400 * STRIDE), n: 0 };
  return G;
}
