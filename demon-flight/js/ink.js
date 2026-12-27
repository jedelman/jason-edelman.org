// How everything looks: four inks laid down by a bad press. The scene is drawn in grays; the palette decides what the grays
// are, and a new palette floods in from a point. Anything with a colour of its own keeps it: red, fire, an eye.
import * as T from '../vendor/three.module.min.js';
T.ColorManagement.enabled = false; const C = (...a) => a.map((h) => new T.Color(h));
export const PALETTE = { // darkest to lightest
  boy: C('#0a0a0b', '#2b2b2d', '#8d8d8d', '#e9e9e6'), eyes: C('#0a0a0b', '#26241f', '#86806f', '#ece6d4'), night: C('#0a0f2b', '#1d2a63', '#5a74c4', '#dfe6ff'), torch: C('#0a0809', '#2c1c1a', '#85706a', '#efe3da'),
  gold: C('#1d0a02', '#8a3a06', '#f0a01c', '#ffe9a0'), high: C('#04050f', '#1a1f4d', '#8a6a94', '#ffe3bd'), black: C('#000004', '#0b0e26', '#5a6aa0', '#f2f4ff'), white: C('#ffffff', '#ffffff', '#ffffff', '#ffffff'),
};
const FS = `varying vec2 u;uniform sampler2D m;uniform vec3 A[4],B[4];uniform vec2 at,px;uniform float t,flood,dim,hurt,flash,ring,shine,rough;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 lay(vec3 P[4],float l){float k=l*3.;return k<1.?mix(P[0],P[1],k):k<2.?mix(P[1],P[2],k-1.):mix(P[2],P[3],k-2.);}
void main(){vec2 q=u;float a=px.x/px.y;vec2 d=(u-at)*vec2(a,1.);float r=length(d);float w=ring>0.?exp(-pow((r-ring)*9.,2.)):0.;q-=normalize(d+1e-5)*w*.03/vec2(a,1.);
 float band=step(.988,h(vec2(floor(q.y*64.),floor(t*7.))))*rough;q.x+=band*.005*(1.+hurt*6.);vec3 c=texture2D(m,q).rgb;float l=dot(c,vec3(.3,.59,.11)),ch=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
 vec2 g=gl_FragCoord.xy;float n=h(floor(g/1.5)+floor(t*12.)*7.),line=abs(fract((g.x+g.y*.6)/5.+n2(g/60.)*.8)-.5)*2.;l=smoothstep(.02,.94,l);l+=(line-.5)*.17*(1.-abs(l-.45)*1.4)+(n-.5)*.16*(.4+.6*rough);l+=w*.5;
 l*=1.-.45*smoothstep(.42,.95,length((u-.5)*vec2(1.,.9)));l*=1.-dim*.62;l=clamp(l+flash*.6,0.,1.);float s=l*3.,fl=floor(s);l=(fl+smoothstep(.36,.64,s-fl))/3.;
 float edge=r+n2(u*9.+t*.2)*.12;vec3 o=lay(A,l),o2=lay(B,l);o=mix(o,o2,smoothstep(flood,flood-.03,edge));float keep=smoothstep(.2,.32,ch);o=mix(o,c*(1.-dim*.45)*(.9+.2*n),keep);
 if(shine>0.){float k=n2(g/70.+vec2(t*.7,-t*.4))+r*1.5-t*.6;vec3 rb=.5+.5*cos(6.283*(k+vec3(0.,.33,.67)));o=mix(o,o*.45+rb*.75,shine*smoothstep(.25,.9,l)*.75);}
 o=mix(o,1.-o,step(.55,hurt)*.9);gl_FragColor=vec4(o,1.);}`;

export class Ink {
  constructor(canvas) {
    const R = this.R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.outputColorSpace = T.LinearSRGBColorSpace; this.cam = new T.PerspectiveCamera(62, 1, .1, 2600); this.rt = new T.WebGLRenderTarget(8, 8, { samples: 2 });
    const v = (value) => ({ value }), U = this.U = { m: v(this.rt.texture), A: v(PALETTE.boy.map((c) => c.clone())), B: v(PALETTE.boy.map((c) => c.clone())), at: v(new T.Vector2(.5, .5)), px: v(new T.Vector2(1, 1)), t: v(0), flood: v(9), dim: v(0), hurt: v(0), flash: v(0), ring: v(0), shine: v(0), rough: v(1) };
    this.post = new T.Scene(); this.post.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FS }))); this.pcam = new T.Camera(); this.fov = 62; this.quality = 1; this.size();
  }
  size() { const c = this.R.domElement, w = c.clientWidth || 640, h = c.clientHeight || 360, k = Math.min(1, 1500 / w) * Math.min(1.5, devicePixelRatio || 1) * this.quality; this.R.setSize(Math.round(w * k), Math.round(h * k), false); this.rt.setSize(Math.round(w * k), Math.round(h * k)); this.U.px.value.set(w * k, h * k); this.tall = w < h; this.cam.aspect = w / h; }
  set(name) { for (const k of 'AB') PALETTE[name].forEach((c, i) => this.U[k].value[i].copy(c)); this.U.flood.value = 9; this.name = name; }
  to(name, speed = 1.2, at) { if (this.name === name) return; if (this.U.flood.value < 9) PALETTE[this.name].forEach((c, i) => this.U.A.value[i].copy(c)); else this.U.A.value.forEach((c, i) => c.copy(this.U.B.value[i])); PALETTE[name].forEach((c, i) => this.U.B.value[i].copy(c)); this.U.flood.value = speed > 90 ? 9 : 0; this.speed = speed; this.name = name; if (at) this.U.at.value.copy(at); } // it spreads
  wave(at) { this.U.ring.value = .01; if (at) this.U.at.value.copy(at); }
  draw(scene, dt) { const U = this.U; U.t.value = (U.t.value + dt) % 600; if (U.flood.value < 3) U.flood.value += dt * this.speed * (.35 + U.flood.value); else U.flood.value = 9; if (U.ring.value > 0) { U.ring.value += dt * 1.9; if (U.ring.value > 2.4) U.ring.value = 0; } U.flash.value = Math.max(0, U.flash.value - dt * 2.6); U.hurt.value = Math.max(0, U.hurt.value - dt * 3.2);
    this.cam.fov = this.tall ? Math.min(100, this.fov * 1.3) : this.fov; this.cam.updateProjectionMatrix(); this.R.setRenderTarget(this.rt); this.R.render(scene, this.cam); this.R.setRenderTarget(null); this.R.render(this.post, this.pcam); }
  where(p) { const v = p.clone().project(this.cam); return new T.Vector2(v.x * .5 + .5, v.y * .5 + .5); } // a point in the world, as a point on the screen
}
export const gray = (v, o = {}) => new T.MeshLambertMaterial({ color: new T.Color(v, v, v), flatShading: true, ...o });
export const flat = (c, o = {}) => new T.MeshBasicMaterial({ color: new T.Color(c), ...o });
