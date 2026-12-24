// Umgebungsabdunklung je Eckpunkt: ao <n_tri> <n_pkt> < (tri float[9], pkt float[6]) > float[n_pkt]
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define R 256
int main(int c,char**v){int n=atoi(v[1]),m=atoi(v[2]);float*T=malloc(n*36),*P=malloc(m*24),*O=malloc(m*4);if(fread(T,36,n,stdin)!=n||fread(P,24,m,stdin)!=m)return 1;
 float*s[9];for(int k=0;k<9;k++){s[k]=aligned_alloc(64,((n*4+63)/64)*64);for(int i=0;i<n;i++)s[k][i]=T[i*9+k];}
 for(int i=0;i<n;i++)for(int k=0;k<3;k++){s[3+k][i]-=s[k][i];s[6+k][i]-=s[k][i];}
 #pragma omp parallel for schedule(dynamic,64)
 for(int p=0;p<m;p++){float*q=P+p*6,nx=q[3],ny=q[4],nz=q[5],ox=q[0]+nx*.004f,oy=q[1]+ny*.004f,oz=q[2]+nz*.004f;float ax=fabsf(ny)<.9f?-nz:0,ay=fabsf(ny)<.9f?0:nz,az=fabsf(ny)<.9f?nx:-ny,l=1/sqrtf(ax*ax+ay*ay+az*az);ax*=l;ay*=l;az*=l;float bx=ny*az-nz*ay,by=nz*ax-nx*az,bz=nx*ay-ny*ax,sum=0;
  for(int r=0;r<R;r++){float u=(r+.5f)/R,f=r*2.39996323f,sr=sqrtf(u),cz=sqrtf(1-u),X=sr*cosf(f),Y=sr*sinf(f),dx=ax*X+bx*Y+nx*cz,dy=ay*X+by*Y+ny*cz,dz=az*X+bz*Y+nz*cz;float best=.75f;
   #pragma omp simd reduction(min:best)
   for(int i=0;i<n;i++){float e1x=s[3][i],e1y=s[4][i],e1z=s[5][i],e2x=s[6][i],e2y=s[7][i],e2z=s[8][i];float px=dy*e2z-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y-dy*e2x,d=e1x*px+e1y*py+e1z*pz,iv=1/(fabsf(d)>1e-12f?d:1e-12f),tx=ox-s[0][i],ty=oy-s[1][i],tz=oz-s[2][i],a=(tx*px+ty*py+tz*pz)*iv,qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,b=(dx*qx+dy*qy+dz*qz)*iv,t=(e2x*qx+e2y*qy+e2z*qz)*iv;int h=(a>=0)&(b>=0)&(a+b<=1)&(t>1e-4f);best=(h&&t<best)?t:best;}
   float o=1-best/.75f;if(o<0)o=0;if(dy<-.01f){float g=-oy/dy;if(g<best&&g<.75f){float w=(1-g/.75f)*.45f;if(w>o)o=w;}}sum+=o*sqrtf(o)*.5f+o*.5f;}
  O[p]=1-sum/R;}
 fwrite(O,4,m,stdout);return 0;}
