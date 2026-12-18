/* mobile/glass/shader.js — Glass.FS: the one glass fragment shader. Scene = up to 6 panes (rounded boxes, drawn in order) + up to 3 lenses (moving glass that refracts what is under it) + one optional goo pair (two panes merged by a smooth-min neck). Units are design pixels (1449 x 2576). Keep it light: it must also run on software GL in tests. */
window.Glass = { FS: `precision highp float;
uniform vec2 res,off;uniform float q,NP,NL,GI,GJ,K;
uniform vec4 PB[6],PP[6],LB[3],LP[3],GB;   /* PB box (cx,cy,hw,hh) · PP (radius,tint,rim glow,outer glow) · LB box · LP (radius,lift,tint,alpha) · GB goo partner box */
float sd(vec2 p,vec4 b,float r){vec2 d=abs(p-b.xy)-b.zw+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
vec2 nrm(vec2 p,vec4 b,float r){vec2 v=p-b.xy,d=abs(v)-b.zw+r,m=max(d,0.);
 return (dot(m,m)>0.?normalize(m):(d.x>d.y?vec2(1,0):vec2(0,1)))*sign(v+.001);}
float smin3(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*h*k/6.;}
float shape(vec2 p,vec4 b,float r,float g){float d=sd(p,b,r);return g>0.?smin3(d,sd(p,GB,GB.w),max(K,.001)):d;}
float cov(float d){return clamp(.5-d*q,0.,1.);}
vec3 under(vec2 p){
 vec3 c=vec3(0.);
 for(int i=0;i<6;i++){
  if(float(i)>=NP)break;
  if(float(i)==GJ)continue;
  vec4 b=PB[i],a=PP[i];float g=float(i)==GI?1.:0.;
  float d=shape(p,b,a.x,g);
  c*=1.-.45*(1.-smoothstep(-10.,45.,shape(p-vec2(0.,12.),b,a.x,g)));
  c+=a.w*.14*exp(-max(d,0.)/11.)*step(0.,d);
  if(d<40.){
   vec2 gr=vec2(shape(p+vec2(1.,0.),b,a.x,g)-shape(p-vec2(1.,0.),b,a.x,g),shape(p+vec2(0.,1.),b,a.x,g)-shape(p-vec2(0.,1.),b,a.x,g));
   float ny2=gr.y*gr.y/max(dot(gr,gr),1e-6);
   float edge=(1.-smoothstep(0.,3.5,-d))*(.07+.3*ny2+a.z);
   float soft=pow(1.-clamp(-d/38.,0.,1.),2.)*.035;
   c=mix(c,c+a.y+edge+soft,cov(d));}}
 return c;}
vec3 lens(vec3 c,vec2 p,vec4 b,vec4 a){
 float r=a.x,lift=a.y,d=sd(p,b,r);
 c=mix(c,c*(1.-.35*(1.-smoothstep(-8.,40.,sd(p-vec2(0.,10.),b,r)))),a.w);
 if(d>1./q)return c;
 float h=min(b.z,b.w),ed=clamp(1.+d/(h*.5),0.,1.);
 vec2 g=nrm(p,b,r);
 vec3 rf=refract(vec3(0,0,-1),vec3(g*ed*.97,sqrt(1.-ed*ed*.94)),1./1.35);
 vec3 k=under(p+rf.xy/max(-rf.z,.2)*h*(.15+.35*lift))+a.z;
 k+=(1.-smoothstep(0.,3.5,-d))*(.1+(.2+.35*lift)*g.y*g.y)+pow(ed,3.)*.035;
 return mix(c,k,cov(d)*a.w);}
void main(){
 vec2 p=(vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)-off)/q;
 vec3 c=under(p);
 for(int j=0;j<3;j++){if(float(j)>=NL)break;c=lens(c,p,LB[j],LP[j]);}
 gl_FragColor=vec4(c,1.);}` };
