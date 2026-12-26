// The stage: bodies, light and air. Black here is black on the wall, so the screen's edges vanish and the figures stand in the room.
import * as T from '../vendor/three.module.min.js';

const SKIN = /* glsl */`
uniform vec4 uB[48]; uniform vec3 uLo; uniform float uSize;
mat4x3 bone(int i){ vec4 a=uB[i*3],b=uB[i*3+1],c=uB[i*3+2]; return mat4x3(a.x,b.x,c.x, a.y,b.y,c.y, a.z,b.z,c.z, a.w,b.w,c.w); }
mat4x3 skin(vec4 b,vec4 w){ ivec4 i=ivec4(b+.5); return bone(i.x)*w.x+bone(i.y)*w.y+bone(i.z)*w.z+bone(i.w)*w.w; }`;
const BREAK = /* glsl */`
uniform float uCrack,uShatter,uWarp,uTime,uWave;
vec3 h3(float r){ return fract(sin(vec3(r*91.7,r*47.3+1.,r*77.1+2.))*vec3(4375.5,2453.1,8437.7))*2.-1.; }
mat3 spin(vec3 a,float t){ a=normalize(a+1e-4); float c=cos(t),s=sin(t),k=1.-c; return mat3(c+a.x*a.x*k,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s, a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.y*a.z*k+a.x*s, a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k); }
void breakUp(inout vec3 p,inout vec3 n,vec3 c,float r,float stone){
  float ripple=uWarp*(.5+.5*sin(p.y*9.-uWave*6.2832+p.x*4.)); p+=stone>.5?vec3(sin(p.y*7.-uWave*6.2832),0.,cos(p.y*7.-uWave*6.2832))*uWarp*.028:n*ripple*.05; // the low end moves through the stone. Cut blocks sway whole, or they'd come apart at the edges
  vec3 d=p-c; p=c+d*(1.-uCrack*(.012+.03*r)); 
  if(uShatter>.001){ vec3 q=h3(r); float late=clamp(uShatter*1.35-r*.35,0.,1.); mat3 R=spin(q,late*(1.5+r*3.)); vec3 out_=normalize(vec3(c.x*1.4+q.x*.35,(c.y-1.05)*.75+q.y*.4,c.z*1.6+.35+q.z*.5)); p=c+R*(p-c)*(1.-.12*late)+out_*late*(.25+r*.95); n=R*n; }
}`;
const VERT = /* glsl */`
precision highp float; in vec4 pos,cen,nrm,bone4,wgt; uniform mat4 uPlace,uVP; uniform mat4 uSun; ${SKIN} ${BREAK}
out vec3 vP,vN,vR; out vec4 vS; out float vAO,vStone,vRnd;
void main(){ vec3 p=uLo+pos.xyz*uSize,c=uLo+cen.xyz*uSize,n=nrm.xyz; vR=p; breakUp(p,n,c,pos.w,cen.w); mat4x3 M=skin(bone4,wgt); p=M*vec4(p,1.); n=mat3(M)*n; vec4 w=uPlace*vec4(p,1.); vP=w.xyz; vN=mat3(uPlace)*n; vAO=nrm.w*.5+.5; vStone=cen.w; vRnd=pos.w; vS=uSun*vec4(w.xyz+normalize(vN)*.012,1.); gl_Position=uVP*w; }`;
const SHADOWV = /* glsl */`
precision highp float; in vec4 pos,cen,nrm,bone4,wgt; uniform mat4 uPlace,uSun; ${SKIN} ${BREAK}
void main(){ vec3 p=uLo+pos.xyz*uSize,c=uLo+cen.xyz*uSize,n=nrm.xyz; breakUp(p,n,c,pos.w,cen.w); gl_Position=uSun*(uPlace*vec4(skin(bone4,wgt)*vec4(p,1.),1.)); }`;
const NOISE = /* glsl */`
float h31(vec3 p){ p=fract(p*.3183099+vec3(.1,.17,.13)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
const FRAG = /* glsl */`
precision highp float; precision highp sampler2DShadow; in vec3 vP,vN,vR; in vec4 vS; in float vAO,vStone,vRnd; out vec4 o;
uniform vec3 uEye,uLd[3],uLc[3],uEmber,uFill; uniform float uHeat,uShatter,uCrack,uDim,uSat,uTime; uniform sampler2DShadow uMap; uniform vec2 uMat; ${NOISE}
float shade(){ vec3 s=vS.xyz/vS.w*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) return 1.; float e=1./2048.,r=0.; for(int i=0;i<5;i++){ vec2 d=vec2(i==1?1.4:i==2?-1.4:0.,i==3?1.4:i==4?-1.4:0.); r+=texture(uMap,vec3(s.xy+d*e,s.z-.0012)); } return r/5.; }
// a dark studio with three soft windows, for metal to look at
float win(vec3 d,vec3 c,vec2 h,float r){ vec3 z=normalize(c),x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x); float t=dot(d,z); if(t<.02) return 0.; vec2 q=abs(vec2(dot(d,x),dot(d,y))/t)-h; float s=.05+r*1.5; return smoothstep(s,-s*.6,q.x)*smoothstep(s,-s*.6,q.y)/(1.+r*2.2); }
vec3 room(vec3 d,float r){ return uLc[0]*.16*win(d,uLd[0],vec2(.28,.95),r)+uLc[1]*.13*win(d,vec3(uLd[1].x,uLd[1].y,uLd[1].z*.35),vec2(.16,1.5),r)+uLc[2]*.13*win(d,vec3(uLd[2].x,uLd[2].y,uLd[2].z*.35),vec2(.16,1.5),r)+uFill*(.35+.65*smoothstep(-.6,.9,d.y))+(uLc[0]+uLc[1])*.025*win(d,vec3(.05,1.,.25),vec2(1.6,.22),r); }
void main(){
  vec3 V=normalize(uEye-vP),N=normalize(vN); 
  if(!gl_FrontFacing){ // inside the stone: char, with the fire running through it in veins
    vec3 q=vR*7.+vec3(0.,-uTime*.25,0.); float a=ns(q)*.6+ns(q*2.7)*.4,v=1.-abs(ns(q*1.3+a*1.6)*2.-1.),g=smoothstep(.72,1.,v)+.35*smoothstep(.45,.8,a); float lit=max(dot(-N,normalize(uLd[0])),0.);
    o=vec4((vec3(.020,.015,.013)*(uLc[0]*lit*.6+.25)+uEmber*(.035+g)*uHeat*(.10+min(.95,uCrack*.8+uShatter*3.)))*uDim,1.); return; }
  float kind=vStone>.5?uMat.y:uMat.x; float n1=ns(vR*3.1),n2=ns(vR*11.),n3=ns(vR*46.),n4=ns(vR*120.); float ao=clamp(vAO,0.,1.),cav=smoothstep(.75,.15,ao);
  vec3 alb,f0; float ro,wrap=0.;
  if(kind<.5){ // bronze: dark skin, green in the hollows, bright where hands would have touched it
    float pat=smoothstep(.35,.8,n1*.5+n2*.3+cav*.7); alb=mix(vec3(.016,.012,.009),vec3(.030,.060,.052),pat*.8); f0=mix(vec3(.30,.215,.145),vec3(.05,.065,.058),pat*.85); ro=mix(.30,.60,pat)+n3*.10; N=normalize(N+(vec3(n3,ns(vR*46.+9.),ns(vR*46.+19.))-.5)*.10);
  } else if(kind<1.5){ // marble
    float v=abs(ns(vR*2.3+n2*.9)-.5)*2.; float vein=smoothstep(.10,.0,v)*.35*n1; alb=mix(vec3(.80,.775,.73),vec3(.42,.42,.43),vein); alb*=mix(1.,.80,n3*.5)*mix(vec3(1.),vec3(.62,.52,.42),cav*.75); f0=vec3(.045); ro=.42+n4*.18; wrap=.18; N=normalize(N+(vec3(n4,ns(vR*120.+7.),ns(vR*120.+17.))-.5)*.10);
  } else if(kind<2.5){ // weathered limestone
    alb=vec3(.60,.565,.50)*mix(.62,1.08,n2*.6+n3*.4)*mix(vec3(1.),vec3(.48,.42,.36),cav*.8); f0=vec3(.035); ro=.8; N=normalize(N+(vec3(n3,ns(vR*46.+9.),ns(vR*46.+19.))-.5)*.35);
  } else { // black iron
    alb=vec3(.012); f0=vec3(.30,.31,.33)*mix(.6,1.1,n2); ro=.24+n3*.16; }
  float nv=max(dot(N,V),.02),a=ro*ro,a2=a*a,sh=shade(); vec3 c=vec3(0);
  for(int i=0;i<3;i++){ vec3 L=normalize(uLd[i]),H=normalize(L+V); float nl=dot(N,L),d=max((nl+wrap)/(1.+wrap),0.); float s=i==0?mix(sh,1.,0.):1.; nl=max(nl,0.); float nh=max(dot(N,H),0.),k=nh*nh*(a2-1.)+1.,D=a2/(3.1416*k*k),G=.5/(mix(2.*nl*nv,nl+nv,a)+1e-4); vec3 F=f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.); float occ=i==0?mix(.5,1.,ao):smoothstep(.0,.55,ao); c+=uLc[i]*s*occ*(alb/3.1416*mix(vec3(d),vec3(d)*vec3(1.,.93,.86)+max(d-nl,0.)*vec3(.25,.08,.03),step(.01,wrap))+D*G*F*nl); }
  vec3 R=reflect(-V,N),F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.); c+=room(R,ro)*F*mix(.25,1.,ao)*(.35+.65*sh)*3.; c+=alb*uFill*ao*1.6;
  c+=uEmber*uHeat*uCrack*cav*.10; float g=dot(c,vec3(.3,.55,.15)); c=mix(vec3(g),c,uSat); o=vec4(c*uDim,1.); }`;
const WIREV = /* glsl */`
precision highp float; in vec4 pa,ba,wa,pb,bb,wb; in vec2 side; uniform mat4 uPlace,uVP; uniform vec2 uRes; uniform float uPx,uPuff; ${SKIN} out float vK,vD,vF;
vec3 at(vec4 p,vec4 b,vec4 w){ return (uPlace*vec4(skin(b,w)*vec4(uLo+p.xyz*uSize,1.),1.)).xyz; }
void main(){ vec3 A=at(pa,ba,wa),B=at(pb,bb,wb); vec4 a=uVP*vec4(A,1.),b=uVP*vec4(B,1.); vec2 s=(b.xy/b.w-a.xy/a.w)*uRes; float l=length(s); s=l>1e-4?s/l:vec2(1,0); vec4 p=side.x<.5?a:b; p.xy+=vec2(-s.y,s.x)*side.y*uPx/uRes*p.w; vK=side.x; vD=l; float rest=distance(pa.xyz,pb.xyz)*uSize; vF=smoothstep(2.1,1.25,distance(A,B)/(rest+.02))*smoothstep(.55,.30,rest); // a wire that's stretched too far lets go
  gl_Position=p; }`;
const WIREF = /* glsl */`
precision highp float; in float vK,vD,vF; out vec4 o; uniform vec3 uInk; uniform float uWire,uPulse; void main(){ float e=min(vK,1.-vK)*vD; float node=smoothstep(7.,1.5,e)*2.2; o=vec4(uInk*uWire*(.28+node+.6*uPulse*smoothstep(.2,.0,abs(vK-uPulse)))*vF,1.); }`;
const FULL = `
precision highp float; in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const AIR = /* glsl */`
precision highp float; in vec2 v; out vec4 o; uniform float uAsp,uTime,uHaze; uniform vec3 uLc[3],uEmber; uniform vec4 uBeam[4]; ${NOISE}
void main(){ vec2 p=(v-.5)*vec2(uAsp,1.)*2.; vec3 c=vec3(0); float smoke=.45+.75*ns(vec3(p*1.5+vec2(uTime*.05,-uTime*.03),uTime*.06))+.35*ns(vec3(p*4.+uTime*.07,uTime*.1)); 
  for(int i=0;i<4;i++){ vec2 a=vec2(uBeam[i].x*uAsp,1.25),d=normalize(vec2(uBeam[i].y,-1.)); vec2 q=p-a; float t=dot(q,d),w=abs(q.x*d.y-q.y*d.x); float r=.035+t*uBeam[i].z; c+=(i<2?uLc[1]:uLc[2])*step(0.,t)*exp(-w*w/(r*r))*uBeam[i].w/(1.+t*1.2)*.05; }
  vec2 e=smoothstep(vec2(0.),vec2(.10,.16),v)*smoothstep(vec2(0.),vec2(.10,.001),1.-v); o=vec4(c*smoke*uHaze*e.x*e.y,1.); }`; // the haze dies before the frame does
const DOWN = `
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float cut; void main(){ vec3 c=(texture(t,v+px*vec2(-1,-1)).rgb+texture(t,v+px*vec2(1,-1)).rgb+texture(t,v+px*vec2(-1,1)).rgb+texture(t,v+px*vec2(1,1)).rgb)*.25; if(cut>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(cut*.6,cut*1.8,l); c=min(c,vec3(12.)); } o=vec4(c,1.); }`;
const UP = `
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture(t,v+px*vec2(x,y)).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.*k+texture(b,v).rgb,1.); }`;
const LAST = /* glsl */`
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t,b; uniform float uBloom,uTime,uGain,uFade,uGrain,uFoot; uniform vec2 uRes;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture(t,v).rgb+texture(b,v).rgb*uBloom; c*=uFoot>0.?smoothstep(0.,uFoot,v.y):1.; c=aces(c*uGain); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.33)); float g=fract(sin(dot(floor(v*uRes)+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5; c+=g*uGrain*smoothstep(.015,.2,l); o=vec4(c*uFade,1.); }`;

export const MAT = { bronze: 0, marble: 1, limestone: 2, iron: 3 };
async function unpack(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); let b = new Uint8Array(await r.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); const n = new DataView(b.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), at = (k, A) => { const [o, l] = head.blocks[k]; return new A(b.buffer.slice(4 + n + o, 4 + n + o + l)); }; return { head, at }; }

export class Stage {
  constructor(canvas, { scale = 1, samples = 4 } = {}) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); r.setPixelRatio(1); r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.setClearColor(0, 1);
    this.scale = scale; this.samples = samples; this.casts = {}; this.slots = []; this.scene = new T.Scene(); this.sun = new T.Scene(); this.wires = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 16 / 9, .1, 60); this.cam.position.set(0, 1.3, 6); this.scene.matrixWorldAutoUpdate = this.sun.matrixWorldAutoUpdate = this.wires.matrixWorldAutoUpdate = false;
    const depth = new T.DepthTexture(2048, 2048, T.UnsignedIntType); depth.compareFunction = T.LessEqualCompare; depth.minFilter = depth.magFilter = T.LinearFilter; this.shadow = new T.WebGLRenderTarget(2048, 2048, { depthTexture: depth, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    const v3 = () => new T.Vector3(), U = this.U = { uVP: { value: new T.Matrix4() }, uSun: { value: new T.Matrix4() }, uEye: { value: v3() }, uLd: { value: [v3(), v3(), v3()] }, uLc: { value: [v3(), v3(), v3()] }, uEmber: { value: v3() }, uFill: { value: v3() }, uMap: { value: depth }, uTime: { value: 0 }, uWave: { value: 0 }, uRes: { value: new T.Vector2() }, uPx: { value: 1.5 }, uInk: { value: v3() }, uWire: { value: 0 }, uPulse: { value: 0 }, uSat: { value: 1 } };
    this.quad = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.Camera(); const full = (f, u, o = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: FULL, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...o });
    this.beams = [0, 1, 2, 3].map(() => new T.Vector4()); this.mAir = full(AIR, { uAsp: { value: 1 }, uTime: U.uTime, uHaze: { value: 1 }, uLc: U.uLc, uEmber: U.uEmber, uBeam: { value: this.beams } }); this.mDown = full(DOWN, { t: { value: null }, px: { value: new T.Vector2() }, cut: { value: 0 } }); this.mUp = full(UP, { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } }); this.mLast = full(LAST, { t: { value: null }, b: { value: null }, uBloom: { value: .6 }, uTime: U.uTime, uGain: { value: 1 }, uFade: { value: 1 }, uFoot: { value: 0 }, uGrain: { value: .05 }, uRes: U.uRes });
  }
  async load(name, url) {
    const { head, at } = await unpack(url), g = new T.BufferGeometry(), A = (k, C, n) => new T.BufferAttribute(at(k, C), 4, n); g.setAttribute('position', A('pos', Uint16Array, true)); g.setAttribute('pos', g.attributes.position); g.setAttribute('cen', A('cen', Uint16Array, true)); g.setAttribute('nrm', A('nrm', Int8Array, true)); g.setAttribute('bone4', A('bone', Uint8Array, false)); g.setAttribute('wgt', A('wgt', Uint8Array, true)); g.setIndex(new T.BufferAttribute(at('tri', head.index32 ? Uint32Array : Uint16Array), 1));
    // the cage: every edge is a thin ribbon that always faces you
    const cp = at('cpos', Uint16Array), cb = at('cbone', Uint8Array), cw = at('cwgt', Uint8Array), ce = at('cedge', Uint16Array), E = head.edges, q = new T.BufferGeometry(), buf = { pa: new Uint16Array(E * 16), pb: new Uint16Array(E * 16), ba: new Uint8Array(E * 16), bb: new Uint8Array(E * 16), wa: new Uint8Array(E * 16), wb: new Uint8Array(E * 16) }, side = new Float32Array(E * 8), ix = new Uint16Array(E * 6);
    for (let e = 0; e < E; e++) { const a = ce[e * 2] * 4, b = ce[e * 2 + 1] * 4; for (let c = 0; c < 4; c++) { const o = (e * 4 + c) * 4; for (let i = 0; i < 4; i++) { buf.pa[o + i] = cp[a + i]; buf.pb[o + i] = cp[b + i]; buf.ba[o + i] = cb[a + i]; buf.bb[o + i] = cb[b + i]; buf.wa[o + i] = cw[a + i]; buf.wb[o + i] = cw[b + i]; } side[(e * 4 + c) * 2] = c >> 1; side[(e * 4 + c) * 2 + 1] = c & 1 ? 1 : -1; } ix.set([0, 1, 2, 2, 1, 3].map((i) => i + e * 4), e * 6); }
    for (const k in buf) q.setAttribute(k, new T.BufferAttribute(buf[k], 4, k[0] !== 'b')); q.setAttribute('position', q.attributes.pa); q.setAttribute('side', new T.BufferAttribute(side, 2)); q.setIndex(new T.BufferAttribute(ix, 1)); this.casts[name] = { head, g, q }; return head;
  }
  slot(i) { // one body on stage; made once, dressed as anyone
    if (this.slots[i]) return this.slots[i]; const U = this.U, u = { uB: { value: new Float32Array(192) }, uPlace: { value: new T.Matrix4() }, uLo: { value: new T.Vector3() }, uSize: { value: 1 }, uCrack: { value: 0 }, uShatter: { value: 0 }, uWarp: { value: 0 }, uHeat: { value: 1 }, uDim: { value: 1 }, uMat: { value: new T.Vector2() } };
    const mk = (v, f, o) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...u }, side: T.DoubleSide, ...o }), mesh = new T.Mesh(undefined, mk(VERT, FRAG)), dark = new T.Mesh(undefined, mk(SHADOWV, `precision lowp float; out vec4 o; void main(){ o=vec4(1.); }`, { colorWrite: false })), wire = new T.Mesh(undefined, mk(WIREV, WIREF, { transparent: true, blending: T.AdditiveBlending, depthWrite: false })); for (const m of [mesh, dark, wire]) { m.frustumCulled = false; m.matrixAutoUpdate = false; } this.scene.add(mesh); this.sun.add(dark); this.wires.add(wire); return this.slots[i] = { u, mesh, dark, wire };
  }
  size(w, h) { w = Math.max(2, Math.round(w * this.scale)); h = Math.max(2, Math.round(h * this.scale)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.U.uRes.value.set(w, h); this.U.uPx.value = Math.max(1.1, h / 720); this.main?.dispose(); this.main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: this.samples, depthBuffer: true }); this.down?.forEach((t) => t.dispose()); this.up?.forEach((t) => t.dispose()); this.down = []; this.up = []; for (let i = 0; i < 5; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); const o = { type: T.HalfFloatType, depthBuffer: false }; this.down.push(new T.WebGLRenderTarget(w, h, o)); this.up.push(new T.WebGLRenderTarget(w, h, o)); } }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  draw(f) { // f: { time, wave, bodies:[{ who, m, place, mat, dim, crack, shatter, warp, heat }], eye, look, fov, shift, light:{ dir, col, ember, fill }, wire, pulse, haze, bloom, gain, fade, beams, reach }
    const { r, U, cam } = this; U.uTime.value = f.time; U.uWave.value = f.wave || 0; cam.fov = f.fov; cam.position.set(...f.eye); cam.up.set(Math.sin(f.roll || 0), Math.cos(f.roll || 0), 0); cam.lookAt(...f.look); cam.updateProjectionMatrix(); if (f.shift) { cam.projectionMatrix.elements[8] += f.shift[0]; cam.projectionMatrix.elements[9] += f.shift[1]; } cam.updateMatrixWorld(); U.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uEye.value.copy(cam.position);
    const L = f.light; L.dir.forEach((d, i) => { U.uLd.value[i].set(...d).normalize(); U.uLc.value[i].set(...L.col[i]); }); U.uEmber.value.set(...L.ember); U.uFill.value.set(...L.fill); U.uInk.value.set(...(L.ink || [1, 1, 1])); U.uWire.value = f.wire || 0; U.uPulse.value = f.pulse || 0; U.uSat.value = L.sat ?? 1;
    f.bodies.forEach((b, i) => { const s = this.slot(i), c = this.casts[b.who]; s.mesh.visible = s.dark.visible = s.wire.visible = !!c && b.dim > .003; if (!c) return; s.mesh.geometry = s.dark.geometry = c.g; s.wire.geometry = c.q; s.wire.visible &&= f.wire > .01; s.dark.visible &&= !b.far; const u = s.u; u.uB.value.set(b.m); u.uPlace.value.fromArray(b.place); u.uLo.value.set(...c.head.lo); u.uSize.value = c.head.size; u.uCrack.value = b.crack || 0; u.uShatter.value = b.shatter || 0; u.uWarp.value = b.warp || 0; u.uHeat.value = b.heat ?? 1; u.uDim.value = b.dim ?? 1; u.uMat.value.set(...b.mat); }); for (let i = f.bodies.length; i < this.slots.length; i++) for (const k of ['mesh', 'dark', 'wire']) this.slots[i][k].visible = false;
    const k = f.reach || 3, d = U.uLd.value[0], sc = this.sunCam ||= new T.OrthographicCamera(-1, 1, 1, -1, .1, 40); sc.left = -k; sc.right = k; sc.top = k; sc.bottom = -k; sc.near = .1; sc.far = k * 6; sc.position.set(f.look[0], 1.2, 0).addScaledVector(d, k * 3); sc.lookAt(f.look[0], 1.2, 0); sc.updateProjectionMatrix(); sc.updateMatrixWorld(); U.uSun.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
    r.setRenderTarget(this.shadow); r.clear(); r.render(this.sun, cam); r.setRenderTarget(this.main); r.clear(); this.mAir.uniforms.uAsp.value = this.w / this.h; this.mAir.uniforms.uHaze.value = f.haze ?? 1; (f.beams || []).forEach((b, i) => this.beams[i].set(...b)); this.pass(this.mAir, this.main); r.render(this.scene, cam); if (f.wire > .01) r.render(this.wires, cam);
    let src = this.main.texture, w = this.w, h = this.h; this.down.forEach((t, i) => { const u = this.mDown.uniforms; u.t.value = src; u.px.value.set(.5 / w, .5 / h); u.cut.value = i ? 0 : .9; this.pass(this.mDown, t); src = t.texture; w = t.width; h = t.height; }); for (let i = this.down.length - 2; i >= 0; i--) { const u = this.mUp.uniforms; u.t.value = src; u.b.value = this.down[i].texture; u.px.value.set(1 / w, 1 / h); u.k.value = .9; this.pass(this.mUp, this.up[i]); src = this.up[i].texture; w = this.up[i].width; h = this.up[i].height; }
    const u = this.mLast.uniforms; u.t.value = this.main.texture; u.b.value = src; u.uBloom.value = f.bloom ?? .25; u.uGain.value = f.gain ?? 1; u.uFade.value = f.fade ?? 1; u.uFoot.value = f.foot || 0; this.pass(this.mLast, null);
  }
}
export { T };
