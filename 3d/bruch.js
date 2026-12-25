// Der König in Bruchstücken: Netz, Risskanten und Masse je Stück (erzeugt mit tools/bruch.py), dazu Krümel und Leuchtspuren
import * as THREE from 'three';
import {linien,linienMat,strich} from './linien.js';
import {flaeche,schattenMat,kantenMat,FARBE} from './pieces.js';
const G=17;
export function bruchstuecke(buf){
  const len=new DataView(buf).getUint32(0,true),K=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len)));let o=4+len;const lies=(T,n)=>{const a=new T(buf,o,n);o+=n*T.BYTES_PER_ELEMENT;o+=(4-o%4)%4;return a;};
  const P=lies(Int16Array,K.v*3),Nn=lies(Int8Array,K.v*3),A=lies(Uint8Array,K.v),T=lies(Uint8Array,K.v),I=lies(Uint16Array,K.i),L=lies(Int16Array,K.l*6),LT=lies(Uint8Array,K.l),n=K.n;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(P,x=>x/16000),3));g.setAttribute('normal',new THREE.BufferAttribute(Float32Array.from(Nn,x=>x/127),3));g.setAttribute('aDk',new THREE.BufferAttribute(Uint8Array.from(A,x=>255-x),1,true));g.setAttribute('aT',new THREE.BufferAttribute(Float32Array.from(T),1));g.setIndex(new THREE.BufferAttribute(new Uint16Array(I),1));
  const k=linien(Float32Array.from(L,x=>x/16000));k.setAttribute('aT',new THREE.InstancedBufferAttribute(Float32Array.from(LT),1));
  const D=K.D.map(d=>({m:d.m,com:d.c,I:d.I,r:d.r,pts:d.p.reduce((a,x,i)=>(i%3?a[a.length-1].push(x):a.push([x]),a),[])})),uT={value:new Float32Array(n*8)};
  /* Ein Netz für alle Stücke; Weiß und Schwarz teilen sich die Lage, denn es zerplatzt immer nur ein König */
  const M=[false,true].map(w=>({m:flaeche(w,false,uT),k:kantenMat(w,{bruch:uT})})),ds=schattenMat(null,uT),m=new THREE.Mesh(g,M[1].m),l=strich(k,M[1].k);m.customDepthMaterial=ds;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.matrixAutoUpdate=l.matrixAutoUpdate=false;m.add(l);
  // Leuchtspuren: vom Stück zurück in die Richtung, aus der es kommt
  const sa=new Float32Array(n*6),sg=linien(sa),sm=linienMat({farbe:FARBE.schnitt,breite:1.6,plus:true,form:'schweif'}),spur=strich(sg,sm);spur.renderOrder=6;
  // Krümel
  const KN=170,ks=new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1,0),new THREE.MeshStandardMaterial({roughness:.6,metalness:0,flatShading:true}),KN);ks.frustumCulled=false;ks.setColorAt(0,new THREE.Color(1,1,1));
  const kr=[],box=new THREE.Box3(),X=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Vector3(),s=new THREE.Vector3(),c=new THREE.Color();
  return{n,D,m,l,spur,ks,uT,box,
    farbe(w){m.material=M[+w].m;l.material=M[+w].k;for(let i=0;i<KN;i++){c.set(i%5<3?FARBE.schnitt:w?FARBE.w.koerper:FARBE.b.koerper);if(i%5<3)c.multiplyScalar(1.7);ks.setColorAt(i,c);}ks.instanceColor.needsUpdate=true;},
    alle:()=>[...M.map(x=>x.m),...M.map(x=>x.k)],
    glut(v){for(const x of M){x.m.userData.u.uGl.value=v;x.k.uniforms.uGl.value=v;}},riss(v){for(const x of M)x.k.uniforms.uRi.value=v;},
    /* Lage eines Stücks: Fußpunkt x, Drehung r */
    lage(i,x,r,g=1){uT.value.set([x[0],x[1],x[2],g,r[0],r[1],r[2],r[3]],i*8);},
    schweif(i,a,b){sa.set([a[0],a[1],a[2],b[0],b[1],b[2]],i*6);},schweifZeigen(a){sm.uniforms.uA.value=a;spur.visible=a>.004;if(spur.visible)sg.attributes.aA.data.needsUpdate=true;},
    /* Krümel spritzen aus der Mitte x,y,z */
    spritzen(x,z,rnd=Math.random){kr.length=0;for(let i=0;i<KN;i++){const a=rnd()*Math.PI*2,u=rnd(),v=2.5+rnd()*rnd()*9,h=.1+u*1.2,el=.15+u*1.05+rnd()*.25;kr.push({x:[x+Math.cos(a)*.16,h,z+Math.sin(a)*.16],v:[Math.cos(a)*Math.cos(el)*v,Math.sin(el)*v,Math.sin(a)*Math.cos(el)*v],a:new THREE.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),w:rnd()*6,d:(rnd()-.5)*30,g:.016+rnd()*rnd()*.045,still:false});}ks.visible=true;},
    kruemeln(dt,tisch,rand){let an=false;kr.forEach((p,i)=>{if(!p.still){an=true;p.v[1]-=G*dt;for(let k=0;k<3;k++)p.x[k]+=p.v[k]*dt;p.w+=p.d*dt;const auf=Math.abs(p.x[0])<rand&&Math.abs(p.x[2])<rand&&p.x[1]>-.25?0:tisch;
        if(p.x[1]<auf+p.g*.4){p.x[1]=auf+p.g*.4;const f=p.v[1]<-1.2;p.v[1]=f?-p.v[1]*.32:0;p.v[0]*=.62;p.v[2]*=.62;p.d*=.55;if(!f&&Math.hypot(p.v[0],p.v[2])<.12)p.still=true;}}
        ks.setMatrixAt(i,X.compose(e.fromArray(p.x),q.setFromAxisAngle(p.a,p.w),s.set(p.g,p.g,p.g)));});if(an)ks.instanceMatrix.needsUpdate=true;return an;},
    /* Beide Farben einmal zeichnen, damit alle Programme beim Finale schon fertig sind */
    vorwaermen(an){if(an){for(let i=0;i<n;i++)uT.value.set([0,0,0,1,0,0,0,1],i*8);const z=new THREE.Mesh(g,M[0].m);z.frustumCulled=false;const zl=strich(k,M[0].k);z.add(zl);m.add(z);ks.setMatrixAt(0,X.identity());m.visible=ks.visible=spur.visible=true;}else{m.clear();m.add(l);this.zeigen(false);}},
    zeigen(an){m.visible=an;ks.visible=false;if(!an){spur.visible=false;kr.length=0;}}};
}
