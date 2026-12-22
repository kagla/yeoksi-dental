// 3D 치아 모형. 라이브러리 없이 WebGL2 셰이더 하나로 그린다. 움직일 때만 다시 그린다.
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;uniform vec3 uCam;uniform vec4 uView;uniform float uRot,uLift,uAA;uniform vec2 uDecay;uniform int uMode,uOne;out vec4 o;
const float S=2.13;const vec3 BG=vec3(.965,.80,.765);
float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float cap(vec3 p,vec3 a,vec3 b,float r,float s){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(r,s,h);}
vec3 bend(vec3 p){p.x=abs(p.x);p.x+=.09*min(p.y,0.)*min(p.y,0.)-.05;return p;}
// 이 하나의 겉모양
float tooth(vec3 p){vec3 c=p-vec3(0,.72,0);float t=mix(.8,1.,smoothstep(-.1,.7,p.y));c.xz/=t;vec2 e=abs(p.xz)-vec2(.47,.43);
 c.y-=smoothstep(.65,1.25,p.y)*(.27*exp(-7.*dot(e,e))-.13);float d=box(c,vec3(.61,.33,.55),.36)*.82;
 return smin(d,cap(bend(p),vec3(.34,.12,0),vec3(.82,-1.95,0),.44,.11),.34);}
float pulp(vec3 p){vec3 q=bend(p);float d=box(p-vec3(0,.44,0),vec3(.28,.1,.22),.1);d=smin(d,cap(q,vec3(.27,.5,0),vec3(.36,.8,0),.1,.045),.14);return smin(d,cap(q,vec3(.3,.35,0),vec3(.79,-1.86,0),.1,.03),.16);}
float thick(float y){return .21*smoothstep(-.06,.5,y);}
float decay(vec3 p){vec3 q=(p-vec3(.08,1.4,0))*vec3(1,.86,1);float r=uDecay.x,far=length(q)-r;if(far>.4)return far-.2;return far+(nn(p*4.5)-.5)*.3*clamp(r,0.,.6)+(nn(p*13.)-.5)*.07*clamp(r*2.,0.,1.);}
float fill(vec3 p){float r=uDecay.x;vec3 q=p-vec3(.08,1.4,0);return max(length(q.xz)-r*.95-q.y*.12,-q.y-r*1.08)-.03;}
float screw(vec3 p){float r=length(p.xz),y=p.y;float w=mix(.2,.36,smoothstep(-1.95,-.9,y));float th=abs(fract(y*5.2+atan(p.z,p.x)/6.2832)-.5)*2.;float d=max(r-w-.075*th*smoothstep(-.3,-.42,y),max(y+.18,-1.75-y))*.62;return min(d,max(r-.24-.1*smoothstep(-.2,.2,y),max(y-.8,-y-.3)));}
float ground(vec3 p){float c=.5-.5*cos(p.x*6.2832/S);float d=box(p-vec3(0,-1.22+.13*c*smoothstep(-.6,0.,p.y),0),vec3(2.75,.9,.86),.36);
 return max(d,-max(abs(p.x)-1.05,-p.z));}
// 돌려주는 값: 거리, 종류(0 어림한 거리 1 잇몸 2 이웃 이 3 가운데 이 4 치료한 것 5 금속 6 바닥)
vec2 map(vec3 p){
 vec2 r=vec2(ground(p),1.);float ax=abs(p.x);
 // 멀리 있는 이는 계산하지 않고 남은 거리만 어림한다.
 if(ax>.75){vec3 q=p;q.x=ax-S;float d=tooth(q);if(d<r.x)r=vec2(d,2.);}else if(S-1.12-ax<r.x)r=vec2(S-1.12-ax,0.);
 if(ax>1.35){if(ax-1.12<r.x)r=vec2(ax-1.12,0.);return r;}
 float t=tooth(p),b=t;vec3 u=p-vec3(0,uLift,0);
 bool near=t<.06;
 if(uMode==0){if(near)b=max(t,-(decay(p)+uDecay.y));}
 else if(uMode==1)b=max(t,-fill(p));
 else if(uMode==2)b=t+thick(p.y);
 if(uMode<3){if(uMode<2&&near)b=max(b,-max(pulp(p),-.09-p.z));b=max(b,p.z);if(b-.006<r.x)r=vec2(b,3.);}
 if(uMode>0){float a=tooth(u),c;if(uMode==1)c=max(a,fill(u)+.012);else if(uMode==2)c=max(max(a,-(a+thick(u.y)-.014)),.05-u.y);else{c=max(max(a,.12-u.y),-(length(u.xz)-.36+step(.82,u.y)*9.));float s=screw(u);if(s<r.x)r=vec2(s,5.);}
  c=max(c,u.z);if(c<r.x)r=vec2(c,4.);}
 return r;}
// 되풀이 횟수를 uOne 으로 묶어 같은 계산이 여러 벌로 펼쳐지지 않게 한다. 준비 시간이 크게 준다.
vec3 norm(vec3 p,float e){vec3 n=vec3(0);for(int i=0;i<4*uOne;i++){vec3 k=.5773*(2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.);n+=k*map(p+k*e).x;}return normalize(n);}
float shade(vec3 p,vec3 l){float s=1.,t=.05;for(int i=0;i<34*uOne;i++){vec2 m=map(p+l*t);float h=m.x;if(m.y>0.)s=min(s,9.*h/t);t+=clamp(h*.7,.03,.24);if(s<.01||p.y+l.y*t>1.7+uLift)break;}s=clamp(s,0.,1.);return s*s*(3.-2.*s);}
vec2 slab(vec3 o,vec3 d){vec3 a=(vec3(-3.3,-2.52,-1.4)-o)/d,b=(vec3(3.3,1.62+uLift,1.4)-o)/d,lo=min(a,b),hi=max(a,b);return vec2(max(max(lo.x,lo.y),lo.z),min(min(hi.x,hi.y),hi.z));}
vec3 pic(vec2 f){
 vec2 v=(2.*f-uRes)/uRes.y;v=(v-uView.xy)*uView.z;
 float a=uRot,ca=cos(a),sa=sin(a),pt=uCam.y,D=uCam.x;
 vec3 w=vec3(sa*cos(pt),sin(pt),ca*cos(pt)),ri=vec3(ca,0,-sa),up=cross(w,ri);
 vec3 ro=w*D+vec3(0,uCam.z,0),rd=normalize(ri*v.x+up*v.y-w*D);
 // 모형을 감싸는 상자를 지나는 동안만 계산한다. 나머지는 바닥이다.
 vec2 bx=slab(ro,rd);float t=max(bx.x,0.);vec2 h=vec2(1.,0);vec3 p;bool hit=false;
 if(bx.y>t)for(int i=0;i<90*uOne;i++){p=ro+rd*t;h=map(p);if(h.x<.0012+t*.0001){hit=true;break;}t+=h.x*.88;if(t>bx.y)break;}
 float g=1.;if(!hit){if(rd.y>-.02)return BG;p=ro-rd*(ro.y+2.5)/rd.y;g=exp(-.028*dot(p.xz,p.xz));if(g<.02)return BG;}
 vec3 l=normalize(vec3(-.55,1.05,.85)),n=hit?norm(p,.0022):vec3(0,1,0);vec2 sb=slab(p+n*.012,l);float s=sb.y>max(sb.x,0.)?shade(p+n*.014,l):1.;if(hit)s*=smoothstep(-.02,.18,dot(n,l));
 if(!hit){float ao=smoothstep(0.,.7,length(max(abs(p.xz)-vec2(3.05,1.15),0.)));return BG*mix(vec3(1),mix(vec3(.80,.66,.70),vec3(1),s*.8+.2*ao),g);}
 float id=h.y;
 vec3 c=vec3(1);float gl=.35,wet=40.;bool face=n.z>.985&&abs(p.x)<1.12&&p.z>-.12;
 if(id<1.5){float cut=face?1.:0.;float top=-.02+.12*(.5-.5*cos(p.x*6.2832/S));c=mix(vec3(.90,.42,.41),vec3(.80,.27,.29),smoothstep(.3,-1.2,p.y)*.5);c*=.94+.12*nn(p*7.);
  if(face){float t0=tooth(p);float bn=smoothstep(-.40,-.44,p.y+.05*nn(p*4.)+.1*sin(p.x*2.));float po=nn(p*vec3(11,9,1));vec3 bo=mix(vec3(.96,.84,.64),vec3(.80,.56,.38),smoothstep(.56,.74,po)*.75);bo=mix(bo,vec3(.98,.90,.74),smoothstep(-.62,-.45,p.y)*.8);c=mix(vec3(.93,.52,.49),bo,bn);if(uMode<3)c=mix(c,vec3(.80,.30,.28),smoothstep(.055,.03,t0));gl=.12;}
 }else if(id<3.5){float e=smoothstep(-.02,.25,p.y);c=mix(vec3(.93,.79,.55),vec3(.96,.945,.91),e);c=mix(c,vec3(.90,.93,.97),smoothstep(1.,1.5,p.y)*.5);gl=.7;wet=90.;
  if(id>2.5){float t0=tooth(p),th=thick(p.y),pu=pulp(p);
   if(p.z>-.12||uMode==2){float en=smoothstep(th+.008,th-.008,-t0)*smoothstep(.02,.03,th);vec3 de=mix(vec3(.955,.79,.47),vec3(.97,.85,.60),smoothstep(.0,.5,pu))*(.96+.08*nn(vec3(p.x*30.,p.y*4.,1.)));vec3 ins=mix(de,vec3(.95,.955,.965),en);ins=mix(ins,vec3(.74,.62,.45),smoothstep(.016,.0,abs(-t0-th))*.55*step(.03,th));
    vec3 pc=uMode==2?vec3(.23,.45,.83):mix(vec3(.80,.17,.19),vec3(.95,.48,.42),smoothstep(.45,.75,nn(p*vec3(26,5,9))));float inn=face||n.z>.6?1.:0.;ins=mix(ins,pc,smoothstep(.012,-.008,pu)*(p.z>-.12?1.:0.));c=(p.z>-.02||pu<.02||uMode==2||t0<-.03)?ins:c;gl=.22;}
   if(uMode==0&&uDecay.x>0.){float k=decay(p);vec3 dk=mix(vec3(.30,.15,.08),vec3(.60,.35,.17),smoothstep(-uDecay.y,.02,k)+.35*(nn(p*16.)-.5));c=mix(c,dk,smoothstep(.05,-.02,k));c=mix(c,c*vec3(.93,.80,.58),smoothstep(.22,.03,k)*.7);if(k<.0)gl=.1;}}
 }else if(id<4.5){c=mix(vec3(.47,.68,.94),vec3(.78,.88,.98),face?0.:.75);gl=.8;wet=90.;}
 else{c=vec3(.56,.62,.70);gl=1.1;wet=26.;}
 float df=dot(n,l),ao=0.,k=1.;for(int i=1;i<5*uOne;i++){float q=float(i)*.11;vec2 m=map(p+n*q);if(m.y>0.)ao+=(q-m.x)*k;k*=.62;}ao=clamp(1.-1.25*ao,0.,1.);
 float wrap=clamp((df+.35)/1.35,0.,1.);vec3 lit=vec3(1.30,1.22,1.13)*wrap*mix(.42,1.,s)+vec3(.50,.50,.58)*(.55+.45*n.y)*ao+vec3(.34,.20,.17)*(.5-.5*n.y)*ao;
 vec3 hv=normalize(l-rd);float sp=pow(max(dot(n,hv),0.),wet)*gl*s,fr=pow(1.-max(dot(n,-rd),0.),4.)*.22*gl;
 c=c*c;vec3 r=c*lit*.86+sp*.75+fr*vec3(1,.93,.92);r=r/(1.+max(r-.72,0.)*.55);return sqrt(clamp(r,0.,1.));}
void main(){vec3 c=vec3(0);int n=uAA>1.5?2:1;for(int i=0;i<n*n;i++)c+=pic(gl_FragCoord.xy+(n>1?vec2(float(i&1),float(i>>1))*.5-.25:vec2(0)));o=vec4(c/float(n*n),1);}`;
const SIZE = [-0.35, 0.3, 0.55, 0.86, 1.3], RIM = [0.05, 0.06, 0.08, 0.1, 0.1];   // 단계마다 충치가 퍼진 크기와 갈색 테두리 두께
const MODE = [0, 1, 1, 2, 3];   // 단계마다 하는 치료: 때우기, 때우기, 씌우기, 임플란트

export async function start(canvas, { still = false, onLost, onDraw } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); if (!gl) throw new Error('webgl2');
  const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
  const program = gl.createProgram(), fs = make(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(program, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}')); gl.attachShader(program, fs); gl.linkProgram(program);
  // 셰이더를 준비하는 동안 화면이 멈추지 않게 기다린다.
  const ext = gl.getExtension('KHR_parallel_shader_compile'); if (ext) while (!gl.isContextLost() && !gl.getProgramParameter(program, ext.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 30));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(fs) || 'link');
  gl.useProgram(program); gl.bindVertexArray(gl.createVertexArray());
  const at = {}; for (const n of ['uRes', 'uCam', 'uView', 'uRot', 'uLift', 'uAA', 'uDecay', 'uMode', 'uOne']) at[n] = gl.getUniformLocation(program, n);
  const D = 10, PITCH = 0.26, LOOK = -0.52; let stage = 0, mode = 0, size = SIZE[0], rim = RIM[0], lift = 0, rot = 0.42, want = 0.42, view = [0, 0, 0.3], frame = 0, last = 0, drag = null, dead = false, visible = true, quality = 0.7, slow = 0, rest = false;
  const api = { frames: 0, get quality() { return quality; },
    stage(n) { stage = n; mode = 0; go(); },
    treat(on) { if (on && MODE[stage]) { mode = MODE[stage]; size = SIZE[stage]; rim = RIM[stage]; lift = still ? 0 : 2.4; } else mode = 0; go(); },
    turn(a) { want = a; go(); },
    shot(w, h, v, aa = 2) { canvas.width = w; canvas.height = h; view = v; size = SIZE[stage]; rim = RIM[stage]; lift = 0; rot = want; draw(aa); return canvas.toDataURL('image/jpeg', 0.9); } };
  // 3D 위치를 화면 위치(px)로 바꾼다. 이름표를 붙일 때 쓴다.
  const spot = (x, y, z) => { const ca = Math.cos(rot), sa = Math.sin(rot), cp = Math.cos(PITCH), sp = Math.sin(PITCH), py = y - LOOK, X = x * ca - z * sa, Z = x * sa * cp + py * sp + z * ca * cp, Y = -x * sa * sp + py * cp - z * ca * sp, k = D / (D - Z) / view[2], w = canvas.clientWidth, h = canvas.clientHeight; return [(w + (X * k + view[0]) * h) / 2, (h - (Y * k + view[1]) * h) / 2]; };
  const draw = (aa) => { if (dead || !canvas.width) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(at.uRes, canvas.width, canvas.height); gl.uniform3f(at.uCam, D, PITCH, LOOK); gl.uniform4f(at.uView, view[0], view[1], view[2], 0); gl.uniform1f(at.uRot, rot); gl.uniform1f(at.uLift, lift); gl.uniform1f(at.uAA, aa); gl.uniform2f(at.uDecay, size, rim); gl.uniform1i(at.uMode, mode); gl.uniform1i(at.uOne, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); api.frames++; if (onDraw) onDraw(spot, mode); };
  // 화면이 뜸하게 그려지는 환경에서도 1.6초 뒤에는 마지막 모습을 선명하게 그린다.
  let settle = 0; const finish = () => { if (dead || drag || rest) return; cancelAnimationFrame(frame); frame = 0; lift = 0; rot = want; if (!mode) { size = SIZE[stage]; rim = RIM[stage]; } rest = true; fit(1); draw(2); };
  const go = () => { rest = false; clearTimeout(settle); if (!still) settle = setTimeout(finish, 1600); if (still) { size = SIZE[stage]; rim = RIM[stage]; rot = want; draw(2); } else if (!frame && !dead && visible && !document.hidden) { last = 0; frame = requestAnimationFrame(loop); } };
  const loop = (now) => {
    frame = 0; const gap = last ? now - last : 16, dt = Math.min(0.12, gap / 1000), ease = 1 - Math.exp(-dt * 5.5); last = now;
    if (!mode) { size += (SIZE[stage] - size) * ease; rim += (RIM[stage] - rim) * ease; } lift = Math.max(0, lift - dt * (0.35 + lift * 2.6)); rot += (want - rot) * (1 - Math.exp(-dt * 9));
    const moving = drag || Math.abs(want - rot) > 0.002 || lift > 0 || (!mode && Math.abs(SIZE[stage] - size) > 0.004);
    if (gap < 900) slow += (gap - slow) * 0.35; if (moving && gap !== 16) { const q = Math.max(0.28, Math.min(1, quality * (slow > 30 ? 0.82 : slow < 19 ? 1.05 : 1))); quality = q; }   // 느린 기기에서는 움직이는 동안 화질을 낮춘다.
    if (moving) { fit(quality); draw(1); frame = requestAnimationFrame(loop); } else if (!rest) { rest = true; if (!mode) size = SIZE[stage]; fit(1); draw(quality > 0.75 ? 2 : 1); }
  };
  const fit = (q = 1) => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const r = Math.min(devicePixelRatio || 1, 1.5) * q, W = Math.round(w * r), H = Math.round(h * r); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    // 넓은 화면에서는 오른쪽, 좁은 화면에서는 가운데에 놓는다.
    const a = w / h; view = w > 860 ? [Math.min(a * 0.36, 0.62), -0.04, Math.max(0.3, 0.52 / a) * 10] : [0, -0.04, 3.5 / a]; };
  canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, want }; canvas.setPointerCapture(e.pointerId); go(); });
  canvas.addEventListener('pointermove', (e) => { if (drag && drag.id === e.pointerId) { want = Math.max(-0.95, Math.min(0.95, drag.want - (e.clientX - drag.x) * 0.006)); if (still) go(); } });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
  canvas.addEventListener('webglcontextlost', () => { dead = true; if (onLost) onLost(); });
  document.addEventListener('visibilitychange', go);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) go(); }).observe(canvas);
  fit(); draw(1); new ResizeObserver(() => { fit(); draw(1); go(); }).observe(canvas); go();
  return api;
}
