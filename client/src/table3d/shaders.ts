/**
 * GLSL for the ink table. Grown from the hearthlands board3d shaders: same shadow, ambient occlusion, bloom and FXAA.
 * New: two-tone ink light, painted textures, drawn outlines, drifting mist, a night sky with a moon, and snow.
 */
const HEAD = `#version 300 es
precision highp float;precision highp sampler2DShadow;precision highp sampler2DArray;
`;
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(11.3,-7.1);a*=.5;}return s/.9375;}
`;
/* uMoonD: where the moonlight comes from. uL, uLC: small lamps (place and reach, colour); they throw no shadow. */
const LIGHT = `
uniform highp sampler2DShadow uSM;uniform mat4 uLVP;uniform float uSoft;uniform vec3 uMoonD;
uniform vec3 uCam,uSunC,uSky,uGnd,uFogC;uniform float uFog,uFogK;uniform vec4 uL[24];uniform vec3 uLC[24];uniform int uLN;
const vec2 PD[16]=vec2[16](vec2(-.94,-.40),vec2(.95,-.77),vec2(-.09,-.93),vec2(.34,.29),vec2(-.92,.46),vec2(-.82,-.88),vec2(-.38,.28),
  vec2(.97,.76),vec2(.44,-.97),vec2(.54,-.47),vec2(-.26,-.42),vec2(.79,.19),vec2(-.24,.99),vec2(-.81,.91),vec2(.2,.79),vec2(.14,-.14));
float shadow(vec3 P,vec3 N){
  vec4 q=uLVP*vec4(P+N*.018,1.);vec3 s=q.xyz/q.w*.5+.5;
  if(q.w<=0.||s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.)return 1.;
  float a=6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));float r=0.;
  for(int i=0;i<TAPS;i++)r+=texture(uSM,vec3(s.xy+R*PD[i]*uSoft,s.z-.0006));
  return r/float(TAPS);}
float lampG(int i,vec3 P,out vec3 l){vec3 q=uL[i].xyz-P;float d=length(q),r=uL[i].w;l=q/max(d,1e-3);return smoothstep(r,r*.2,d)/(1.+16.*d*d/(r*r));}
vec3 fogged(vec3 c,vec3 P){return mix(c,uFogC,1.-exp(-max(length(P-uCam)-uFog,0.)*uFogK));}
/* Ink: light comes in two tones with a wandering, granulated edge. Black things keep a dry stroke of moonlight on their rim. */
vec3 inkAll(vec3 P,vec3 N,vec3 alb,float ao,float sh){
  float n=fbm(P.xz*2.6+P.y*3.1),m=fbm(P.xz*15.+P.y*9.),nl=max(dot(N,uMoonD),0.)*sh;
  float k=smoothstep(.08,.18,nl+(n-.5)*.14+(m-.5)*.10);
  vec3 c=alb*mix(uSky*(.72+.5*m),uSunC*(.95+.1*m),k);
  c*=mix(.42,1.,smoothstep(.25,.9,ao+(m-.5)*.25));
  float dark=1.-smoothstep(.03,.16,dot(alb,vec3(.33))),rim=pow(1.-max(dot(N,normalize(uCam-P)),0.),1.6),side=smoothstep(-.35,.45,dot(N,uMoonD));
  c+=uSunC*.62*dark*smoothstep(.42,.62,rim+(m-.5)*.55)*side*(.35+.65*sh)*smoothstep(.92,.6,N.y);
  for(int i=0;i<uLN;i++){vec3 l;float g=lampG(i,P,l);c+=(alb*.85+.012)*uLC[i]*g*clamp(dot(N,l)*.6+.4,0.,1.)*(.7+.6*m);}
  if(P.y<.06&&alb.r>.6){vec2 q=P.xz*34.;c+=uSunC*k*step(.9955,h21(floor(q)))*smoothstep(.4,.05,length(fract(q)-.5));}
  return c;}
`;

export const VS_SOLID = `${HEAD}
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aM;
layout(location=4)in vec3 aT;layout(location=5)in vec4 aU;uniform mat4 uVP,uModel;out vec3 vP,vN,vC;out vec4 vM,vT,vU;
layout(location=6)in vec3 aP2;layout(location=7)in vec3 aN2;layout(location=8)in vec3 aT2;uniform mat4 uModel2;uniform float uMix;
void main(){vec4 w=uModel*vec4(aP,1.);vN=mat3(uModel)*aN;vec3 t=aT;
if(uMix>0.){w=mix(w,uModel2*vec4(aP2,1.),uMix);vN=mix(vN,mat3(uModel2)*aN2,uMix);t=mix(t,aT2,uMix);}
vP=w.xyz;vC=aC.rgb;vM=aM*2.;vT=vec4(t,aC.a*255.);vU=vec4(aU.xyz,aU.w*2.);gl_Position=uVP*w;}`;
export const VS_DEPTH = `${HEAD}layout(location=0)in vec3 aP;layout(location=6)in vec3 aP2;uniform mat4 uVP,uModel,uModel2;uniform float uMix;
void main(){vec4 w=uModel*vec4(aP,1.);if(uMix>0.)w=mix(w,uModel2*vec4(aP2,1.),uMix);gl_Position=uVP*w;}`;
export const FS_DEPTH = `${HEAD}void main(){}`;
/** Normals and view depth, for ambient occlusion, outlines and blur. */
export const FS_GBUF = `${HEAD}in vec3 vP,vN;uniform vec3 uCam,uFwd;out vec4 o;void main(){o=vec4(normalize(vN),dot(vP-uCam,uFwd));}`;
export const VS_FULL = `${HEAD}out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;

export const FS_AO = `${HEAD}
in vec2 uv;uniform sampler2D uG;uniform mat4 uVP;uniform vec3 uCam,uFwd,uRt,uUp;uniform vec2 uTan,uShift;uniform float uRad;out vec4 o;
vec3 pos(vec2 u,float d){vec2 n=(u*2.-1.+uShift)*uTan;return uCam+(uFwd+uRt*n.x+uUp*n.y)*d;}
void main(){
  vec4 g=texture(uG,uv);if(g.w<=0.){o=vec4(1);return;}
  vec3 P=pos(uv,g.w),N=g.xyz;float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;float occ=0.;
  vec3 t=normalize(abs(N.y)<.9?cross(N,vec3(0,1,0)):cross(N,vec3(1,0,0))),b=cross(N,t);
  for(int i=0;i<AOS;i++){
    float f=(float(i)+.5)/float(AOS),r=uRad*mix(.12,1.,f*f),an=a0+float(i)*2.399963,z=1.-f*.95,s=sqrt(1.-z*z);
    vec3 d=(t*cos(an)+b*sin(an))*s+N*z*.9,q=P+N*.01+d*r;
    vec4 c=uVP*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;float dq=dot(q-uCam,uFwd),ds=texture(uG,u).w;
    if(ds>0.&&ds<dq-.01)occ+=smoothstep(0.,1.,uRad/abs(g.w-ds+1e-4));}
  o=vec4(clamp(1.-occ/float(AOS)*1.35,0.,1.));}`;
export const FS_AOBLUR = `${HEAD}
in vec2 uv;uniform sampler2D uA,uG;uniform vec2 uDir;out vec4 o;
void main(){vec4 g0=texture(uG,uv);float s=0.,w=0.;
  for(int i=-4;i<=4;i++){vec2 u=uv+uDir*float(i);vec4 g=texture(uG,u);
    float k=exp(-float(i*i)*.1)*exp(-abs(g.w-g0.w)*14.)*max(0.,dot(g.xyz,g0.xyz));s+=texture(uA,u).r*k;w+=k;}
  o=vec4(w>0.?s/w:texture(uA,uv).r);}`;

/* Paints the texture layers once at start. rgb: how the colour of the shape changes (.5 = not at all), a: relief.
   Every layer repeats without a seam; v runs along the shape's own length. */
export const FS_PAINT = `${HEAD}in vec2 uv;uniform int uLayer;out vec4 o;
float hp(vec2 i,vec2 per){i=mod(i,per);vec3 p=fract(vec3(i.xyx)*.1031+float(uLayer)*.017);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float vp(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hp(i,per),hp(i+vec2(1,0),per),f.x),mix(hp(i+vec2(0,1),per),hp(i+vec2(1,1),per),f.x),f.y);}
float fp(vec2 q){float s=0.,a=.5,t=0.;vec2 per=q;for(int k=0;k<5;k++){s+=a*vp(uv*per,per);t+=a;per*=2.;a*=.55;}return s/t;}
float fw(vec2 q,vec2 w){float s=0.,a=.5,t=0.;vec2 per=q;for(int k=0;k<4;k++){s+=a*vp(uv*per+w*per,per);t+=a;per*=2.;a*=.55;}return s/t;}
vec3 wp(vec2 q,float jit){vec2 p=uv*q,i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 c=g+.5+(vec2(hp(i+g,q),hp(i+g+71.,q))-.5)*jit-f;float d=length(c);if(d<a){b=a;a=d;id=hp(i+g+13.,q);}else b=min(b,d);}
  return vec3(a,b,id);}
void main(){
  float u=uv.x,v=uv.y,h=.5,k=1.;vec3 t=vec3(1);const float T=6.2831853;
  if(uLayer==1){float w=fp(vec2(3,1)),f=fp(vec2(48,2)),kn=wp(vec2(2,1),.9).x;float r=sin(T*(9.*u+2.4*w+1.1*smoothstep(.34,.0,kn)*4.));
    float g=.5+.5*r;h=.5+.10*(g-.5)+.22*(f-.5);k=.72+.34*g*(.5+f)+.5*(f-.5)-.35*smoothstep(.10,.03,kn);float c=smoothstep(.71,.76,fp(vec2(30,1)));k*=1.-.55*c;h-=.16*c;t=mix(vec3(.94,.98,1.06),vec3(1.06,1.,.92),w);}
  else if(uLayer==2){float a=fp(vec2(4)),b=fp(vec2(22)),s=fp(vec2(14,2));k=.66+.52*a+.36*(b-.5)-.28*smoothstep(.55,.8,s);h=.5+.16*(b-.5)+.08*(a-.5);
    vec3 w=wp(vec2(9),1.);float li=smoothstep(.20,.10,w.x)*step(.72,w.z)*smoothstep(.4,.6,b);k=mix(k,1.45,li*.7);h+=.06*li;t=mix(vec3(1.10,.96,.90),vec3(.92,1.,1.10),fp(vec2(3)));t=mix(t,vec3(.96,1.08,.88),li);
    float ch=smoothstep(.03,.0,abs(w.y-w.x))*step(.8,hp(vec2(floor(w.z*40.)),vec2(64)));k*=1.-.4*ch;h-=.1*ch;}
  else if(uLayer==3){float a=fp(vec2(2)),b=fp(vec2(9)),f=fp(vec2(60)),d=fp(vec2(7,1));vec2 q=vec2(5);vec3 w=wp(q,1.);float e=smoothstep(.045,.0,w.y-w.x+.05*(b-.5))*smoothstep(.52,.64,a);
    float pe=smoothstep(.66,.70,fw(vec2(3),vec2(.37)));k=.80+.34*a+.16*(b-.5)-.34*smoothstep(.56,.85,d)*(1.-v*.0);h=.55+.07*(b-.5)+.05*(f-.5);k*=1.-.5*e;h-=.14*e;k=mix(k,.62+.2*f,pe);h-=.13*pe;t=mix(vec3(1.04,1.,.94),vec3(.94,.98,1.04),a);t=mix(t,vec3(1.12,.98,.84),pe);}
  else if(uLayer==4){float a=fp(vec2(3)),b=fp(vec2(12)),f=fp(vec2(64));vec3 w=wp(vec2(4),1.);float e=smoothstep(.05,.0,w.y-w.x+.10*(b-.5))*smoothstep(.45,.6,a);float p=smoothstep(.34,.24,f);
    k=.70+.40*a+.36*(b-.5)+.22*(f-.5)-.3*p;h=.5+.20*(b-.5)+.12*(a-.5)-.10*p;k*=1.-.45*e;h-=.16*e;float m=smoothstep(.58,.74,fw(vec2(5),vec2(.21)));t=mix(vec3(1.),vec3(.90,1.08,.84),m*.8);k*=1.-.14*m;}
  else if(uLayer==5){vec2 p=uv*44.;vec2 c=floor(p),f=fract(p)-.5;float o1=mod(c.x+c.y,2.);float a=o1>.5?cos(f.x*3.1416)*(.75+.25*cos(f.y*3.1416)):cos(f.y*3.1416)*(.75+.25*cos(f.x*3.1416));
    float s=vp(vec2(u*44.,v*6.),vec2(44,6))*.5+vp(vec2(u*6.,v*44.),vec2(6,44))*.5,l=fp(vec2(3,2)),w=fp(vec2(7,2));h=.5+.055*(a-.5)+.24*(w-.5)+.08*(l-.5);k=.62+.34*a+.34*(s-.5)+.42*(l-.5)+.3*(w-.5);t=mix(vec3(.96,.98,1.05),vec3(1.05,1.,.95),l);}
  else if(uLayer==6){vec2 p=uv*vec2(14,14);vec2 c=floor(p),f=fract(p);bool a=mod(floor(c.x/2.)+c.y,2.)>.5;float x=a?f.x:f.y,y=a?f.y:f.x;float r=sin(x*3.1416),fi=a?vp(vec2(u*160.,v*8.),vec2(160,8)):vp(vec2(u*8.,v*160.),vec2(8,160));
    float id=hp(a?vec2(c.x,floor(c.y/2.)):vec2(floor(c.x/2.),c.y),vec2(14));h=.38+.20*r*(.7+.3*sin(y*3.1416))+.06*(fi-.5);k=.46+.52*r+.34*(fi-.5)+.30*(id-.5);t=mix(vec3(1.08,1.,.86),vec3(.96,1.,.98),id);}
  else if(uLayer==7){float a=fp(vec2(8,2)),b=fp(vec2(20,5)),r=abs(sin(T*(4.*u+1.7*a))),c=smoothstep(.62,.72,fp(vec2(4,12)));r=smoothstep(.0,.75,r);h=.34+.34*r+.16*(b-.5)-.12*c;k=.42+.62*r+.44*(b-.5)-.22*c;t=mix(vec3(1.),vec3(.92,1.06,.90),smoothstep(.55,.75,fp(vec2(3)))*.7);}
  else if(uLayer==8){float a=fp(vec2(5)),f=fp(vec2(90)),b=fp(vec2(18));h=.5+.16*(a-.5)+.07*(b-.5)+.05*(f-.5);k=.94+.10*(a-.5)+.08*(f-.5)+.16*step(.986,hp(floor(uv*220.),vec2(220)));t=mix(vec3(.96,.99,1.05),vec3(1.02,1.01,1.),a);}
  else if(uLayer==9){float a=vp(vec2(u*96.,v*3.),vec2(96,3)),b=vp(vec2(u*200.,v*5.),vec2(200,5)),l=fp(vec2(6,1)),d=smoothstep(.50,.66,a*.6+b*.25+l*.35);h=.42+.22*d+.05*(b-.5);k=.62+.95*d+.2*(l-.5);}
  else if(uLayer==10){float a=vp(vec2(u*180.,v*3.),vec2(180,3)),b=fp(vec2(5)),s=smoothstep(.028,.0,abs(fract(u*3.+v*1.+.12*b)-.5))*smoothstep(.5,.62,fp(vec2(3,4)));float r=smoothstep(.60,.72,fp(vec2(9)));
    h=.5+.05*(a-.5)-.05*s;k=.90+.20*(a-.5)+.24*(b-.5)+.35*s-.42*r;t=mix(vec3(1.),vec3(1.18,.92,.76),r*.7);}
  else if(uLayer==11){float a=fp(vec2(4)),f=0.;for(int i=0;i<4;i++){float n=fw(vec2(6+i*2,7-i),vec2(.13*float(i),.29*float(i)));f=max(f,smoothstep(.010,.002,abs(n-.5))*smoothstep(.45,.6,fw(vec2(5),vec2(.2*float(i)))));}h=.5+.06*(a-.5)+.09*f;k=.92+.16*(a-.5)+.22*f;t=mix(vec3(1.03,1.,.95),vec3(1.),a);}
  else if(uLayer==12){float a=vp(vec2(u*70.,v*2.),vec2(70,2)),b=vp(vec2(u*150.,v*3.),vec2(150,3)),l=fp(vec2(4,1)),s=smoothstep(.72,.80,fp(vec2(26,18)));h=.5+.06*(a-.5)+.04*(b-.5);k=.86+.26*(a-.5)+.22*(b-.5)+.30*(l-.5)-.35*s;t=mix(vec3(1.06,1.,.88),vec3(.92,1.04,.94),l);}
  else if(uLayer==13){float a=fp(vec2(7)),b=fp(vec2(40));vec3 w=wp(vec2(26),1.);h=.40+.26*(1.-w.x)+.16*(a-.5)+.1*(b-.5);k=.50+.5*(1.-w.x)+.5*(a-.5)+.24*(w.z-.5);t=mix(vec3(1.10,1.04,.78),vec3(.88,1.06,.92),a);}
  else if(uLayer==14){float x=fract(u*4.+v*4.),y=fract(u*4.),r=sin(x*3.1416),f=vp(vec2((u+v)*96.,(v-u)*8.),vec2(96,8));h=.30+.34*r*(.75+.25*sin(y*3.1416))+.08*(f-.5);k=.36+.66*r+.36*(f-.5);t=vec3(1.04,1.,.92);}
  else if(uLayer==15){vec3 w=wp(vec2(30),.9);float a=fp(vec2(4)),b=fp(vec2(10,3));h=.5+.12*smoothstep(.0,.25,w.y-w.x)+.12*(b-.5)-.06;k=.72+.24*smoothstep(.0,.3,w.y-w.x)+.4*(a-.5)+.24*(b-.5);t=mix(vec3(1.05,.98,.92),vec3(1.),a);}
  o=vec4(clamp(k*t*.5,0.,1.),clamp(h,0.,1.));}`;

/* aM: roughness, glow, wrap, coat (2: the ground, which takes its colour from uGT). */
export const FS_SOLID = `${HEAD}
in vec3 vP,vN,vC;in vec4 vM;uniform sampler2D uAO,uGT;uniform vec2 uRes;
uniform float uGS,uEm,uGlow,uAlpha;uniform vec3 uTintC;out vec4 o;${NOISE}${LIGHT}
in vec4 vT,vU;uniform sampler2DArray uTA;
/* A texture laid on from the three sides of the shape's own box; the side it faces most wins. */
vec4 skin(vec3 L,vec3 dx,vec3 dy,vec3 w,float n){vec4 s=vec4(0);
  if(w.x>.02)s+=w.x*textureGrad(uTA,vec3(L.zy,n),dx.zy,dy.zy);if(w.y>.02)s+=w.y*textureGrad(uTA,vec3(L.xz,n),dx.xz,dy.xz);if(w.z>.02)s+=w.z*textureGrad(uTA,vec3(L.xy,n),dx.xy,dy.xy);return s;}
void main(){
  vec3 N=normalize(vN),V=normalize(uCam-vP),base=pow(vC,vec3(2.2)),alb=base;
  float em=vM.y;bool gr=vM.w>1.5;vec2 gu=vP.xz*uGS+.5;
  if(gr&&gu.x>0.&&gu.x<1.&&gu.y>0.&&gu.y<1.&&N.y>.6)alb*=pow(texture(uGT,vec2(gu.x,1.-gu.y)).rgb,vec3(2.2));
  vec3 dx=dFdx(vT.xyz),dy=dFdy(vT.xyz),px=dFdx(vP),py=dFdy(vP);
  if(vU.w>.001&&!gr){float n=floor(vT.w+.5);vec3 w=pow(abs(normalize(vU.xyz)),vec3(7.));w/=w.x+w.y+w.z;w=max(w-.02,0.);w/=w.x+w.y+w.z;
    vec4 s=skin(vT.xyz,dx,dy,w,n);float hx=skin(vT.xyz+dx,dx,dy,w,n).a-s.a,hy=skin(vT.xyz+dy,dx,dy,w,n).a-s.a;
    float unit=sqrt((dot(px,px)+dot(py,py))/max(dot(dx,dx)+dot(dy,dy),1e-12));vec3 r1=cross(py,N),r2=cross(N,px);float det=dot(px,r1);
    vec3 g=(hx*r1+hy*r2)*sign(det)*unit*.24*vU.w;N=normalize(abs(det)*N-g);
    alb*=mix(vec3(1.),pow(s.rgb*2.,vec3(1.35)),min(vU.w,1.));
    if(em<.5)alb*=.93+.14*fbm(vP.xz*2.2+vP.y*2.);}
  else if(!gr&&em<.5)alb*=.86+.28*(fbm(vP.xz*5.+vP.y*4.)*.6+fbm(vP.xz*21.+vP.y*17.)*.4);
  vec3 c=inkAll(vP,N,alb,texture(uAO,gl_FragCoord.xy/uRes).r,shadow(vP,N));
  c+=base*em*uEm;c+=uTintC*uGlow*(.25+pow(1.-max(dot(N,V),0.),4.));
  c=fogged(c,vP);o=vec4(c*uAlpha,uAlpha);}`;

/* The night over the table. uMoon: xyz direction, w size. uRidge: hills on the horizon. */
export const FS_SKY = `${HEAD}
in vec2 uv;uniform vec3 uFwd,uRt,uUp,uH,uMd,uZ,uMoonC,uRidge;uniform vec4 uMoon;uniform vec2 uTan,uShift;uniform float uStars,uT;out vec4 o;${NOISE}
vec3 night(vec3 d,float az){
  float y=d.y;vec3 c=mix(uH,uMd,smoothstep(-.02,.13,y));c=mix(c,uZ,smoothstep(.10,.55,y));
  float cl=fbm(vec2(az*3.+uT*.004,y*16.+az*.8)),c2=fbm(vec2(az*9.-3.,y*40.));
  c*=.72+.62*fbm(vec2(az*2.2,y*5.))+.12*(c2-.5);
  float md=acos(clamp(dot(d,normalize(uMoon.xyz)),-1.,1.)),face=smoothstep(uMoon.w,uMoon.w*.965,md);
  c+=uMoonC*(.34*exp(-md/uMoon.w*.55)+.10*exp(-md*2.2));
  vec2 mq=vec2(az,y)*14.;c=mix(c,uMoonC*(.78+.34*fbm(mq+3.)),face);
  c=mix(c,mix(uH,uMd,.4)*1.35+uMoonC*.16*exp(-md*3.),smoothstep(.5,.78,cl*.8+c2*.2)*smoothstep(.01,.06,y)*smoothstep(.6,.16,y)*.62);
  vec2 q=vec2(az*120.,y*120.),i=floor(q);float r=h21(i);vec2 f=fract(q)-.5-(vec2(h21(i+3.),h21(i+9.))-.5)*.6;
  c+=vec3(.9,.95,1.)*uStars*step(.955,r)*smoothstep(.17,.02,length(f))*smoothstep(.05,.2,y)*(.3+.9*fract(r*57.))*(1.-face);
  for(int k=0;k<3;k++){float s=float(k),h=.085-.022*s+(fbm(vec2(az*(2.1+s*1.3)+s*7.,s))-.5)*(.17-.03*s);
    float m=smoothstep(h+.004+.012*c2,h-.002,y);c=mix(c,mix(uH,uRidge,.35+.3*s)*(.8+.5*smoothstep(h,h-.12,y)),m);}
  return c;}
void main(){ // behind the table the two ends of the painted sky are blended, so that no seam shows
  vec2 n=(uv*2.-1.+uShift)*uTan;vec3 d=normalize(uFwd+uRt*n.x+uUp*n.y);float az=atan(d.x,-d.z),b=.5*smoothstep(2.4,3.1416,abs(az));
  vec3 c=night(d,az);if(b>0.)c=mix(c,night(d,az-sign(az)*6.28319),b);o=vec4(c,1.);}`;

export const VS_DECAL = `${HEAD}layout(location=0)in vec3 aP;layout(location=1)in vec2 aU;uniform mat4 uVP,uModel;out vec2 vU;out vec3 vP;
void main(){vec4 w=uModel*vec4(aP,1.);vP=w.xyz;vU=aU;gl_Position=uVP*w;}`;
/* Pictures in the world. uLit = 0 takes the scene's light; uAdd = 1 only adds light (halos). */
export const FS_DECAL = `${HEAD}
in vec2 vU;in vec3 vP;uniform sampler2D uTex,uAO;uniform vec2 uRes;uniform float uLit,uOp,uAdd;out vec4 o;${NOISE}${LIGHT}
void main(){vec4 t=texture(uTex,vU);float a=t.a*uOp;if(a<.004)discard;vec3 c=pow(t.rgb/max(t.a,.001),vec3(2.2));
  if(uLit>0.)c*=uLit;
  else{vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uCam-vP);if(dot(N,V)<0.)N=-N;float ao=mix(1.,texture(uAO,gl_FragCoord.xy/uRes).r,.7),sh=shadow(vP,N);
    c=inkAll(vP,N,c,ao,sh);c=fogged(c,vP);}
  o=vec4(c*a,a*(1.-uAdd));}`;

/* Mist: a flat sheet of moving noise that thins over the middle of the table and where it meets something solid. */
export const VS_MIST = `${HEAD}uniform mat4 uVP;uniform float uY,uSize;out vec3 vP;
void main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;vP=vec3(p.x*uSize,uY,p.y*uSize);gl_Position=uVP*vec4(vP,1.);}`;
export const FS_MIST = `${HEAD}
in vec3 vP;uniform sampler2D uG;uniform vec2 uRes,uHole;uniform vec3 uCam,uFwd,uC;uniform float uT,uOp,uSize,uThin;out vec4 o;${NOISE}
void main(){float r=length(vP.xz),z=dot(vP-uCam,uFwd),g=texture(uG,gl_FragCoord.xy/uRes).w;if(g<=0.)g=1e3;
  float n=fbm(vP.xz*.32+vec2(uT*.022,uT*.013)+vP.y*3.),m=fbm(vP.xz*.95-vec2(uT*.03,0.)+vP.y*5.);
  float a=smoothstep(.34,.78,n*.68+m*.32)*mix(uThin,1.,smoothstep(uHole.x,uHole.y,r))*smoothstep(uSize,uSize*.45,r)*clamp((g-z)*1.7,0.,1.)*uOp;
  o=vec4(uC*a,a);}`;

/* Flakes, dust or fireflies: every point finds its own place from its seed and the time. */
export const VS_DOTS = `${HEAD}layout(location=0)in vec4 aS;uniform mat4 uVP;uniform vec3 uCtr,uBox,uVel;uniform float uT,uPx,uSz,uTw;out float vA;
void main(){vec3 p=fract(aS.xyz+uVel*uT*(.6+.8*aS.w)/uBox)-.5;p.x+=sin(uT*.6+aS.w*40.)*.012;p*=uBox;p+=uCtr;
  gl_Position=uVP*vec4(p,1.);gl_PointSize=clamp(uSz*(.5+aS.w)*uPx/gl_Position.w,1.,26.);
  vA=mix(1.,smoothstep(.2,1.,sin(uT*(.7+aS.w)+aS.x*60.)),uTw);}`;
export const FS_DOTS = `${HEAD}in float vA;uniform vec3 uC;uniform float uOp;out vec4 o;
void main(){float d=length(gl_PointCoord-.5)*2.,a=smoothstep(1.,.25,d)*uOp*vA;o=vec4(uC*a,a);}`;

export const FS_DOWN = `${HEAD}
in vec2 uv;uniform sampler2D uA;uniform vec2 uPx;uniform float uTh;out vec4 o;
void main(){vec4 s=vec4(0);for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++){vec4 c=texture(uA,uv+(vec2(x,y)-.5)*uPx);
  if(uTh>0.)c*=smoothstep(uTh,uTh*2.2,max(c.r,max(c.g,c.b)));s+=min(c,vec4(8.));}o=s/16.;}`;
export const FS_UP = `${HEAD}
in vec2 uv;uniform sampler2D uA;uniform vec2 uPx;out vec4 o;
void main(){vec4 s=vec4(0);float w=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){float k=exp(-float(x*x+y*y)*.35);s+=texture(uA,uv+vec2(x,y)*uPx)*k;w+=k;}o=s/w;}`;

export const FS_COMP = `${HEAD}
in vec2 uv;uniform sampler2D uA,uB1,uB2,uB3,uG;uniform vec2 uPx;uniform float uBloom,uDof,uFocus,uExp,uVig,uSat,uLine,uReach;uniform vec3 uInkC;out vec4 o;${NOISE}
vec3 neutral(vec3 c){float s=.8-.04,d=.15,x=min(c.r,min(c.g,c.b)),of=x<.08?x-6.25*x*x:.04;c-=of;float p=max(c.r,max(c.g,c.b));if(p<s)return c;
  float q=1.-s,np=1.-q*q/(p+q-s);c*=np/p;return mix(c,vec3(np),1.-1./(d*(p-np)+1.));}
float coc(float z){if(z<=0.)z=uFocus*1.6;return clamp((abs(z-uFocus)-uFocus*.30)/uFocus*1.5,0.,1.);}
float iz(float z){return 1./(z<=0.?400.:z);}
void main(){
  vec3 c=texture(uA,uv).rgb;
  if(uDof>0.){float r=coc(texture(uG,uv).w)*uDof;if(r>.4){vec3 s=c;float w=1.;int n=r<3.?12:DOFS;
    for(int i=0;i<n;i++){float f=sqrt((float(i)+.5)/float(n)),a=float(i)*2.399963;vec2 u=uv+vec2(cos(a),sin(a))*f*r*uPx;
      float k=.15+coc(texture(uG,u).w);s+=texture(uA,u).rgb*k;w+=k;}c=s/w;}}
  if(uLine>0.){vec4 g=texture(uG,uv);float n=vn(uv/uPx*.035),w=uLine*(.45+1.05*n),e=0.;
    // Depth is compared as 1/z, which is straight across any flat surface, so the snow never outlines itself.
    for(int i=0;i<4;i++){float a=float(i)*.7854;vec2 d=vec2(cos(a),sin(a))*w*uPx;vec4 A=texture(uG,uv+d),B=texture(uG,uv-d);
      float z0=min(g.w<=0.?400.:g.w,min(A.w<=0.?400.:A.w,B.w<=0.?400.:B.w)),q=abs(iz(A.w)+iz(B.w)-2.*iz(g.w))*z0,f=smoothstep(.022,.06,q);
      if(A.w>0.&&B.w>0.)f=max(f,smoothstep(.35,.85,1.-dot(A.xyz,B.xyz))*.8);e=max(e,f*smoothstep(19.*uReach,12.*uReach,z0));}
    e*=smoothstep(.10,.34,fbm(uv/uPx*.02+7.));c=mix(c,uInkC,e*.93);}
  c+=(texture(uB1,uv).rgb*.5+texture(uB2,uv).rgb*.3+texture(uB3,uv).rgb*.3)*uBloom;c*=uExp;
  float l=dot(c,vec3(.2126,.7152,.0722));c=neutral(max(mix(vec3(l),c,uSat),0.));c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.22);
  {vec2 p=uv/uPx;c*=.965+.07*fbm(p*vec2(.09,.5))+.05*(vn(p*.9)-.5);}
  vec2 q=uv-.5;c*=1.-uVig*dot(q,q)*1.6;c+=(h21(uv/uPx)-.5)*.012;o=vec4(c,1.);}`;

export const FS_AA = `${HEAD}
in vec2 uv;uniform sampler2D uA;uniform vec2 uPx;out vec4 o;float lm(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
  vec3 m=texture(uA,uv).rgb;float M=lm(m),a=lm(texture(uA,uv+vec2(-1,-1)*uPx).rgb),b=lm(texture(uA,uv+vec2(1,-1)*uPx).rgb),
    c=lm(texture(uA,uv+vec2(-1,1)*uPx).rgb),d=lm(texture(uA,uv+vec2(1,1)*uPx).rgb);
  float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));if(hi-lo<max(.03,hi*.09)){o=vec4(m,1);return;}
  vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078);g=clamp(g/(min(abs(g.x),abs(g.y))+r),-8.,8.)*uPx;
  vec3 A=.5*(texture(uA,uv+g*(1./3.-.5)).rgb+texture(uA,uv+g*(2./3.-.5)).rgb),B=A*.5+.25*(texture(uA,uv-g*.5).rgb+texture(uA,uv+g*.5).rgb);
  float L=lm(B);o=vec4(L<lo||L>hi?A:B,1);}`;
