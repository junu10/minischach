// Kamera der Startseite: eine lange Fahrt um das Brett – Überblick, dicht an den Figuren entlang, mitten durch die Reihen, Überblick von der Ecke, hinter Schwarz vorbei, von oben – und wieder zurück
/* Je Station: Zeit, Winkel (dazu kommt der Winkel des Überblicks), Neigung, Brennweite als Bildwinkel, Blickpunkt x y z, sichtbare Breite und Höhe in Feldern. Breite 0 = ganzes Brett */
const TAU=Math.PI*2,W=[
  [0,   0,    0,   20, 0,.1,.1,    0,0],
  [3.8, .30,  .02, 21, 0,.1,.1,    0,0],
  [9,   .48,  .19, 33, -.9,.58,2.35, 3.1,1.9],
  [14.5,1.02, .15, 36, 1.0,.60,2.1, 2.9,1.8],
  [20,  1.74, .17, 44, -.7,.50,0,  4.5,2.3],
  [25,  2.30, .62, 26, 0,.1,.1,    0,0],
  [30.5,2.98, .20, 34, .5,.72,-2.3,2.7,1.9],
  [36,  3.72, .17, 36, -1.1,.60,-2.2,3.0,1.9],
  [42.5,4.75, .95, 24, 0,.1,0,     0,0]],D=49;
export const DAUER=D;
/* Weicher, überschwingfreier Verlauf durch alle Stationen (monotone kubische Kurve) */
function kurve(X,Y,x){
  const n=X.length;let i=0;while(i<n-2&&x>=X[i+1])i++;const h=k=>X[k+1]-X[k],m=k=>(Y[k+1]-Y[k])/h(k),g=k=>{if(k<=0||k>=n-1)return 0;const a=m(k-1),b=m(k);if(a*b<=0)return 0;const u=2*h(k)+h(k-1),v=h(k)+2*h(k-1);return(u+v)/(u/a+v/b);};
  const t=(x-X[i])/h(i),a=g(i)*h(i),b=g(i+1)*h(i),t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*Y[i]+(t3-2*t2+t)*a+(-2*t3+3*t2)*Y[i+1]+(t3-t2)*b;
}
/* hero: Überblick {az,el,fov,s,x,y,z,ox,oy}, breit/hoch: freier Platz in Bildpunkten, H: Bildhöhe, mx/my: Verschiebung zur Mitte des freien Platzes. s: Logarithmus der Bildhöhe in Feldern am Blickpunkt */
export function fahrt(t,hero,breit,hoch,H,mx,my){
  const runde=Math.floor(t/D),u=t-runde*D,L=[...W,[D,TAU,0,20,0,.1,.1,0,0]],X=L.map(q=>q[0]),k=f=>kurve(X,L.map(f),u),ganz=q=>!q[7];
  return{az:hero.az+runde*TAU+k(q=>q[1]),el:k(q=>ganz(q)?hero.el+q[2]*(q[2]>.5?0:1)+(q[2]>.5?q[2]-hero.el:0):q[2]),fov:k(q=>ganz(q)?hero.fov+q[3]-20:q[3]),x:k(q=>q[4]),y:k(q=>q[5]),z:k(q=>q[6]),
    s:k(q=>ganz(q)?hero.s+(q[2]>.5?.10:0):Math.log(Math.max(q[7]/breit,q[8]/hoch)*H)),ox:k(q=>ganz(q)?hero.ox:mx),oy:k(q=>ganz(q)?hero.oy:my)};
}
