import { TreePosition, WeatherMode } from '../types/scene';

export interface SceneSnapshot {
  canvas: HTMLCanvasElement;
  sun: number;
  rain: number;
}

export interface SavedSceneState {
  signText: string;
  treePosition: TreePosition;
  weatherMode: WeatherMode;
  photoDataUrl: string | null;
}

export function fileToOptimizedDataUrl(file: File, maxDim = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể tải ảnh nền'));
    img.src = src;
  });
}

export async function exportPreviewImage(
  snapshot: SceneSnapshot,
  photoUrl: string | null,
): Promise<void> {
  const { canvas: glCanvas, sun, rain } = snapshot;
  const w = glCanvas.width || window.innerWidth;
  const h = glCanvas.height || window.innerHeight;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return;

  // 1. Background (uploaded photo with cover 50% 28% or winter twilight gradient)
  if (photoUrl) {
    try {
      const img = await loadImage(photoUrl);
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const boxAspect = w / h;
      let drawW: number;
      let drawH: number;
      if (imgAspect > boxAspect) {
        drawH = h;
        drawW = h * imgAspect;
      } else {
        drawW = w;
        drawH = w / imgAspect;
      }
      const dx = (w - drawW) * 0.5;
      const dy = (h - drawH) * 0.28;
      ctx.drawImage(img, dx, dy, drawW, drawH);
    } catch {
      ctx.fillStyle = '#16223c';
      ctx.fillRect(0, 0, w, h);
    }
  } else {
    const lin = ctx.createLinearGradient(0, 0, 0, h);
    lin.addColorStop(0, '#16223c');
    lin.addColorStop(0.52, '#1b1730');
    lin.addColorStop(1, '#0d0a10');
    ctx.fillStyle = lin;
    ctx.fillRect(0, 0, w, h);

    const rad = ctx.createRadialGradient(w * 0.5, h * 0.18, 0, w * 0.5, h * 0.18, Math.max(w, h) * 0.72);
    rad.addColorStop(0, 'rgba(86,122,186,0.36)');
    rad.addColorStop(0.45, 'rgba(36,48,82,0.32)');
    rad.addColorStop(1, 'rgba(13,10,16,0.65)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. Atmospheric weather tint
  if (rain > 0.005) {
    ctx.fillStyle = `rgba(60,80,120,${(0.28 * rain).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (sun > 0.005) {
    const sunGrad = ctx.createRadialGradient(w * 0.9, 0, 0, w * 0.9, 0, Math.max(w, h) * 0.75);
    sunGrad.addColorStop(0, `rgba(255,222,150,${(0.5 * sun).toFixed(3)})`);
    sunGrad.addColorStop(1, 'rgba(255,222,150,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);
  }

  // 3. WebGL 3D scene layer
  ctx.drawImage(glCanvas, 0, 0, w, h);

  // 4. Trigger PNG download
  await new Promise<void>((resolve) => {
    out.toBlob((blob) => {
      if (!blob) {
        resolve();
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cay-thong-noel-3d.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}

function escapeJsString(value: string): string {
  return JSON.stringify(value);
}

export function exportStandaloneHtml(state: SavedSceneState): void {
  const safeTitle = (state.signText.trim() || 'Cây thông 3D').replace(/[<>&"]/g, '');
  const bgStyle = state.photoDataUrl
    ? `background:#0d0a10 url(${JSON.stringify(state.photoDataUrl)}) 50% 28%/cover no-repeat;`
    : `background:radial-gradient(circle at 50% 18%,rgba(86,122,186,.36) 0%,rgba(36,48,82,.4) 38%,rgba(16,14,28,.94) 82%),linear-gradient(180deg,#16223c 0%,#1b1730 52%,#0d0a10 100%);`;

  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<title>${safeTitle} - Cây thông 3D</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&display=swap">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>
:root{color-scheme:dark;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
html,body{height:100%;margin:0;background:#0d0a10;overflow:hidden}
#stage{position:fixed;inset:0;overflow:hidden;${bgStyle}}
#tint,#gl,#veil{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#gl{display:block;pointer-events:auto}
#veil{background:repeating-linear-gradient(90deg,rgba(255,247,252,.56) 0 22px,rgba(232,222,244,.34) 22px 44px),radial-gradient(circle at 50% 45%,rgba(28,20,42,.5),rgba(13,10,16,.92));animation:veil 4s cubic-bezier(.3,.1,.4,1) forwards}
@keyframes veil{0%{opacity:1}100%{opacity:0}}
#yt-wrap{position:fixed;right:0;bottom:0;width:200px;height:120px;opacity:.001;pointer-events:none;z-index:0;overflow:hidden}
nav{position:fixed;left:0;right:0;bottom:calc(12px + env(safe-area-inset-bottom,0px));display:flex;justify-content:center;gap:10px;z-index:5;transition:opacity .6s}
nav.hide{opacity:0}
button{font:14px system-ui,sans-serif;color:#fff;background:rgba(10,10,14,.85);border:1px solid rgba(255,255,255,.2);border-radius:6px;padding:8px 16px;cursor:pointer}
#hint{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:6;margin:0;font:14px system-ui,sans-serif;color:#fff;background:rgba(10,10,14,.88);padding:6px 12px;border-radius:6px;white-space:nowrap;border:1px solid rgba(255,255,255,.2)}
</style>
</head>
<body>
<div id="stage"><div id="tint"></div><canvas id="gl"></canvas><div id="veil"></div></div>
<div id="yt-wrap"><div id="yt-player"></div></div>
<p id="hint" hidden>Chạm vào màn hình để bật nhạc nền</p>
<nav id="nav"><button id="replay">Chạy lại</button><button id="pause">Tạm dừng</button><button id="music">Tắt nhạc</button></nav>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js"></script>
<script src="https://www.youtube.com/iframe_api"></script>
<script>
const SIGN_TEXT=${escapeJsString(state.signText || 'TÊN MUỐN GHI')};
const TREE_POS=${escapeJsString(state.treePosition)};
const WX_MODE=${escapeJsString(state.weatherMode)};
const W=672,H=1495;
const R=Math.random,U=(a,b)=>a+R()*(b-a),TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),sstep=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const easeBack=x=>{x=clamp(x,0,1);const c=1.70158;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const mkCanvas=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
const tex=c=>{const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t};

const canvas=document.getElementById("gl"),tint=document.getElementById("tint"),veil=document.getElementById("veil");
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"high-performance"});
renderer.setClearColor(0x000000,0);renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x8fa4c4,0);
const camera=new THREE.PerspectiveCamera(46,W/H,.5,120);
const CAM_TARGET=new THREE.Vector3(0,2.1,0);
let CAMD=24,SPX=12,snowN=5200,crN=420,rainN=3600;
const SN=9000,CN=900,RN=8000,HT=Math.tan(23*Math.PI/180);
function fit(){
 const w=Math.max(1,Math.floor(innerWidth)),h=Math.max(1,Math.floor(innerHeight)),a=w/h;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setSize(w,h,false);
 const isSide=TREE_POS!=="center";
 const f=isSide?(a<.6?.25:a<1.2?.31:.36):(a<.6?.30:a<1.2?.38:.46);
 CAMD=Math.max(6.4/(f*2*HT),(isSide?4.8:3.9)/(HT*a));
 const hShift=a<.6?.21:a<1.2?.25:.28;
 const ox=TREE_POS==="right"?-w*hShift:TREE_POS==="left"?w*hShift:0;
 const oy=-h*((isSide?.47:.44)-f/2);
 camera.aspect=a;camera.setViewOffset(w,h,ox,oy,w,h);camera.updateProjectionMatrix();
 SPX=clamp((CAMD+6)*HT*a*1.5,10,26);const k=clamp((SPX/10)*(SPX/10),.75,1.8);
 snowN=Math.min(SN,Math.floor(5200*k));crN=Math.min(CN,Math.floor(420*k));rainN=Math.min(RN,Math.floor(3600*k));
 if(typeof reseed==="function")reseed();
}

const hemi=new THREE.HemisphereLight(0xdde8ff,0x4a3a2c,.55);scene.add(hemi);
const key=new THREE.DirectionalLight(0xfff0dd,1.5);key.position.set(6,11,8);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-7,right:7,top:8,bottom:-4,near:1,far:40});key.shadow.bias=-.0006;key.shadow.normalBias=.03;
scene.add(key);scene.add(key.target);
const fill=new THREE.DirectionalLight(0xaec8ff,.35);fill.position.set(-7,5,-4);scene.add(fill);
const warm=new THREE.PointLight(0xffc477,1.4,9,1.6);warm.position.set(0,2.4,0);scene.add(warm);
const pinkL=new THREE.PointLight(0xff9ec8,.5,6,2);pinkL.position.set(1.6,1.4,1.6);scene.add(pinkL);
const blueL=new THREE.PointLight(0x8ec5ff,.5,6,2);blueL.position.set(-1.8,3.2,1.2);scene.add(blueL);

let ENV=null;
try{
 const pm=new THREE.PMREMGenerator(renderer),es=new THREE.Scene(),gc=mkCanvas(8,256),g=gc.getContext("2d"),gr=g.createLinearGradient(0,0,0,256);
 gr.addColorStop(0,"#bcd4ff");gr.addColorStop(.5,"#ffe9cf");gr.addColorStop(.55,"#7a5a44");gr.addColorStop(1,"#2a1d16");g.fillStyle=gr;g.fillRect(0,0,8,256);
 es.add(new THREE.Mesh(new THREE.SphereGeometry(40,32,16),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(gc),side:THREE.BackSide})));
 for(const[x,y,z,c]of[[10,12,8,4],[-12,6,6,2.2],[0,10,-12,2.5]]){const b=new THREE.Mesh(new THREE.PlaneGeometry(14,8),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));b.material.color.setScalar(c);b.position.set(x,y,z);b.lookAt(0,0,0);es.add(b)}
 ENV=pm.fromScene(es,.03).texture;
}catch(e){ENV=null}
const shiny=o=>{o=Object.assign({},o);if(!ENV){o.metalness=Math.min(o.metalness||0,.2);o.roughness=Math.max(o.roughness||.3,.3)}const m=new THREE.MeshPhysicalMaterial(o);if(ENV){m.envMap=ENV;m.envMapIntensity=o.envMapIntensity||1.3}return m};
const std=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.75,metalness:0},o));

function glowTex(stops){const c=mkCanvas(128,128),g=c.getContext("2d"),gr=g.createRadialGradient(64,64,0,64,64,64);stops.forEach(([p,col])=>gr.addColorStop(p,col));g.fillStyle=gr;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)}
const GLOW=glowTex([[0,"rgba(255,255,255,1)"],[.18,"rgba(255,255,255,.7)"],[.5,"rgba(255,255,255,.15)"],[1,"rgba(255,255,255,0)"]]);
function flakeTex(crystal){const c=mkCanvas(64,64),g=c.getContext("2d");g.translate(32,32);
 if(!crystal){const gr=g.createRadialGradient(0,0,0,0,0,30);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.45,"rgba(255,255,255,.7)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(-32,-32,64,64)}
 else{g.strokeStyle="rgba(255,255,255,.95)";g.lineWidth=2.2;g.lineCap="round";for(let i=0;i<6;i++){g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(0,26);g.moveTo(0,14);g.lineTo(7,20);g.moveTo(0,14);g.lineTo(-7,20);g.stroke()}}
 return new THREE.CanvasTexture(c)}
function frondTex(){const c=mkCanvas(256,256),g=c.getContext("2d");g.translate(128,256);g.lineCap="round";g.strokeStyle="#2a1d10";g.lineWidth=4;g.beginPath();g.moveTo(0,0);g.lineTo(0,-255);g.stroke();
 for(let i=0;i<88;i++){const y=-4-i*2.85,k=1-i/105,len=(24+86*k)*(.85+Math.random()*.3);
  for(const sd of[-1,1]){const a=.5+Math.random()*.4,x2=sd*len*Math.cos(a),y2=y-len*Math.sin(a);
   g.strokeStyle=\`hsl(\${118+Math.random()*20},\${42+Math.random()*22}%,\${12+Math.random()*16}%)\`;g.lineWidth=3.6;g.beginPath();g.moveTo(0,y);g.lineTo(x2,y2);g.stroke();
   g.strokeStyle=\`hsl(\${112+Math.random()*24},\${48+Math.random()*20}%,\${26+Math.random()*20}%)\`;g.lineWidth=1.8;g.beginPath();g.moveTo(sd*len*.25*Math.cos(a),y-len*.25*Math.sin(a));g.lineTo(x2,y2);g.stroke()}}
 return tex(c)}
function barkTex(){const c=mkCanvas(128,256),g=c.getContext("2d");g.fillStyle="#4a3322";g.fillRect(0,0,128,256);
 for(let i=0;i<260;i++){g.strokeStyle=\`rgba(\${20+Math.random()*50|0},\${12+Math.random()*30|0},8,\${.2+Math.random()*.4})\`;g.lineWidth=1+Math.random()*3;const x=Math.random()*128;g.beginPath();g.moveTo(x,0);g.bezierCurveTo(x+8,80,x-8,170,x+4,256);g.stroke()}
 const t=tex(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
function paperTex(base,kind,accent){const c=mkCanvas(128,128),g=c.getContext("2d");g.fillStyle=base;g.fillRect(0,0,128,128);g.fillStyle=accent;g.strokeStyle=accent;
 if(kind===0){for(let i=-4;i<12;i++){g.globalAlpha=.5;g.fillRect(i*16,0,6,128)}}
 else if(kind===1){for(let y=0;y<8;y++)for(let x=0;x<8;x++){g.globalAlpha=.55;g.beginPath();g.arc(x*16+(y%2)*8+4,y*16+8,3.4,0,TAU);g.fill()}}
 else{g.globalAlpha=.6;g.lineWidth=2;for(let y=0;y<3;y++)for(let x=0;x<3;x++){g.save();g.translate(x*44+22,y*44+22);for(let i=0;i<3;i++){g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,-11);g.lineTo(0,11);g.stroke()}g.restore()}}
 const t=tex(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}

const world=new THREE.Group();scene.add(world);
{const ac=mkCanvas(256,256),g=ac.getContext("2d"),gr=g.createRadialGradient(128,128,20,128,128,128);gr.addColorStop(0,"#fff");gr.addColorStop(.45,"#cfcfcf");gr.addColorStop(.8,"#3a3a3a");gr.addColorStop(1,"#000");g.fillStyle=gr;g.fillRect(0,0,256,256);
 const bc=mkCanvas(256,256),b=bc.getContext("2d");b.fillStyle="#808080";b.fillRect(0,0,256,256);
 for(let i=0;i<900;i++){const x=Math.random()*256,y=Math.random()*256,r=4+Math.random()*16,l=100+Math.random()*100|0,gg=b.createRadialGradient(x,y,0,x,y,r);gg.addColorStop(0,\`rgba(\${l},\${l},\${l},.5)\`);gg.addColorStop(1,"rgba(128,128,128,0)");b.fillStyle=gg;b.fillRect(x-r,y-r,r*2,r*2)}
 const bump=new THREE.CanvasTexture(bc);bump.wrapS=bump.wrapT=THREE.RepeatWrapping;
 const ground=new THREE.Mesh(new THREE.CircleGeometry(7,64),new THREE.MeshStandardMaterial({color:0xdde4f0,roughness:.95,alphaMap:new THREE.CanvasTexture(ac),transparent:true,bumpMap:bump,bumpScale:1.2}));
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;world.add(ground);
 const mound=new THREE.Mesh(new THREE.SphereGeometry(1,32,12),std(0xf6f8ff,{roughness:.95}));mound.scale.set(2.4,.22,2.4);mound.position.y=.02;mound.receiveShadow=true;world.add(mound)}

const treeG=new THREE.Group();world.add(treeG);
const BASE_Y=.55,TREE_H=5.0,profileR=y=>2.1*Math.pow(1-clamp((y-BASE_Y)/TREE_H,0,1),1.0)+.05;
const FT=frondTex(),fgeo=new THREE.PlaneGeometry(1,1,1,5);fgeo.translate(0,.5,0);fgeo.rotateX(-Math.PI/2);
{const p=fgeo.attributes.position;for(let i=0;i<p.count;i++){const l=-p.getZ(i);p.setY(i,p.getY(i)-.36*l*l)}fgeo.computeVertexNormals()}
const fmat=new THREE.MeshStandardMaterial({map:FT,alphaTest:.42,side:THREE.DoubleSide,roughness:.85,metalness:0}),FR=[];
for(let k=0;k<15;k++){const u0=k/15,ty=BASE_Y+u0*TREE_H*.95,R0=profileR(ty),nb=Math.round(16+R0*17);
 for(let layer=0;layer<(u0<.8?2:1);layer++){const nbl=layer?Math.round(nb*.8):nb;
  for(let b=0;b<nbl;b++){const a=(b+U(-.3,.3))/nbl*TAU+k*.7+layer*.5,L=R0*U(.9,1.08)+.15,y0=ty+U(-.06,.06)-layer*.17,droop=.1+(1-u0)*.2,nf=Math.max(4,Math.round(L*3.3));
   for(let f=0;f<nf;f++){const s=(f+.5)/nf,r=.1+s*L;
    for(const side of(f%2?[0,-.55,.55]:[0,.6,-.6])){const aa=a+side*(.42/Math.max(.5,r)),len=(.62+(1-s)*.42)*(.75+.3*(1-u0));
     FR.push({x:r*Math.cos(a),y:y0-droop*s*.5,z:r*Math.sin(a),yaw:Math.atan2(-Math.cos(aa),-Math.sin(aa)),pitch:-(droop+s*.12)+U(-.14,.14),roll:U(-.5,.5),sx:U(.6,1.0)*(.9+(1-u0)*.3),sz:len*U(.9,1.15),s,u0})}}}}}
for(let i=0;i<26;i++){const a=U(0,TAU),r=U(.02,.08);FR.push({x:r*Math.cos(a),y:BASE_Y+TREE_H*.93+U(0,.15),z:r*Math.sin(a),yaw:Math.atan2(-Math.cos(a),-Math.sin(a)),pitch:U(.55,1.25),roll:U(-.5,.5),sx:U(.3,.45),sz:U(.35,.6),s:.9,u0:.97})}
const fronds=new THREE.InstancedMesh(fgeo,fmat,FR.length);fronds.castShadow=true;fronds.receiveShadow=true;
fronds.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:FT,alphaTest:.42});
{const d=new THREE.Object3D(),col=new THREE.Color();
 FR.forEach((f,i)=>{d.position.set(f.x,f.y,f.z);d.rotation.set(f.pitch,f.yaw,f.roll,"YXZ");d.scale.set(f.sx,1,f.sz);d.updateMatrix();fronds.setMatrixAt(i,d.matrix);
  const br=(.45+.55*f.s)*(.8+.2*f.u0)*U(.85,1.05);col.setRGB(br*U(.9,1.05),br,br*U(.8,1));fronds.setColorAt(i,col)});
 fronds.instanceMatrix.needsUpdate=true;fronds.instanceColor.needsUpdate=true;
 const puffs=FR.filter(f=>f.u0>.15&&f.s>.45&&R()<.05),pm=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,6),std(0xffffff,{roughness:.95,emissive:0x222a3a}),puffs.length);
 puffs.forEach((f,i)=>{const dx=-Math.cos(f.pitch)*Math.sin(f.yaw),dz=-Math.cos(f.pitch)*Math.cos(f.yaw),l=f.sz*.55;
  d.position.set(f.x+dx*l,f.y+Math.sin(f.pitch)*l+.05-.36*.3*.3,f.z+dz*l);d.rotation.set(0,f.yaw,0);d.scale.set(.1*f.sx+.03,.035,.14*f.sz+.03);d.updateMatrix();pm.setMatrixAt(i,d.matrix)});
 treeG.add(pm)}
treeG.add(fronds);
const inner=new THREE.Mesh(new THREE.ConeGeometry(1.5,4.3,28,1,true),std(0x081a0e,{side:THREE.DoubleSide,roughness:1}));inner.position.y=BASE_Y+2.1;treeG.add(inner);
const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.3,1.4,16),std(0xffffff,{map:barkTex(),roughness:.95}));trunk.position.y=.5;trunk.castShadow=true;treeG.add(trunk);

const decor=new THREE.Group();world.add(decor);
const tipOf=f=>{const dx=-Math.cos(f.pitch)*Math.sin(f.yaw),dz=-Math.cos(f.pitch)*Math.cos(f.yaw),dy=Math.sin(f.pitch),l=f.sz;return new THREE.Vector3(f.x+dx*l,f.y+dy*l-.3,f.z+dz*l)};
{const cand=FR.filter(f=>f.s>.55&&f.u0>.04&&f.u0<.9),pal=[0xd2202e,0xf0c24a,0xdfe6f2,0x3f78e0,0xe0407f,0x35a36a],groups=pal.map(()=>[]);
 for(let i=0;i<96;i++){const f=cand[Math.floor(R()*cand.length)];groups[i%pal.length].push({p:tipOf(f),r:U(.12,.2)*(1-f.u0*.35)})}
 const sg=new THREE.SphereGeometry(1,28,20),d=new THREE.Object3D();
 groups.forEach((arr,gi)=>{const m=shiny({color:pal[gi],roughness:gi===2?.12:.18,metalness:gi===1||gi===2?1:.55,clearcoat:1,clearcoatRoughness:.08}),im=new THREE.InstancedMesh(sg,m,arr.length);im.castShadow=true;
  arr.forEach((o,i)=>{d.position.copy(o.p);d.position.y-=o.r*.95;d.rotation.set(0,0,0);d.scale.setScalar(o.r);d.updateMatrix();im.setMatrixAt(i,d.matrix)});decor.add(im);
  const cap=new THREE.InstancedMesh(new THREE.CylinderGeometry(.25,.3,.5,10),shiny({color:0xe8c46a,metalness:1,roughness:.25}),arr.length);
  arr.forEach((o,i)=>{d.position.copy(o.p);d.position.y+=o.r*.08;d.scale.setScalar(o.r*.42);d.updateMatrix();cap.setMatrixAt(i,d.matrix)});decor.add(cap)});
 const beadN=380,beads=new THREE.InstancedMesh(new THREE.SphereGeometry(.05,12,8),shiny({color:0xf3d27a,metalness:1,roughness:.2}),beadN);
 for(let i=0;i<beadN;i++){const u=i/beadN,y=BASE_Y+.5+u*TREE_H*.88,r=profileR(y)*.9+.15,a=u*TAU*6.5+.6;d.position.set(r*Math.cos(a),y-.05*Math.sin(i),r*Math.sin(a));d.scale.setScalar(1);d.rotation.set(0,0,0);d.updateMatrix();beads.setMatrixAt(i,d.matrix)}
 decor.add(beads)}

const lights=new THREE.Group();world.add(lights);const BULBS=[];
{const pts=[],N=150,cols=[0xfff1c9,0xfff1c9,0xfff1c9,0xff4a4a,0xffc65a,0x6fb4ff,0xff8ad0],bg=new THREE.SphereGeometry(.065,12,8),gm=new THREE.SpriteMaterial({map:GLOW,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true});
 for(let i=0;i<N;i++){const u=i/(N-1),y=BASE_Y+.3+u*TREE_H*.9,r=profileR(y)*1.05+.28,a=u*TAU*8.5,p=new THREE.Vector3(r*Math.cos(a),y-.05*Math.sin(u*80),r*Math.sin(a));pts.push(p);
  const c=cols[Math.floor(R()*cols.length)],b=new THREE.Mesh(bg,new THREE.MeshBasicMaterial({color:c}));b.position.copy(p);b.material.toneMapped=false;lights.add(b);
  const sp=new THREE.Sprite(gm.clone());sp.material.color.setHex(c);sp.position.copy(p);sp.scale.setScalar(.8);lights.add(sp);BULBS.push({b,sp,ph:U(0,TAU),sp0:U(2.2,4.2)})}
 lights.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),500,.012,5),std(0x0e2a14,{roughness:.6})))}

const starG=new THREE.Group();starG.position.set(0,BASE_Y+TREE_H+.32,0);world.add(starG);
{const sh=new THREE.Shape(),R1=.42,R2=.18;for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?R2:R1;i?sh.lineTo(Math.cos(a)*r,Math.sin(a)*r):sh.moveTo(Math.cos(a)*r,Math.sin(a)*r)}sh.closePath();
 const geo=new THREE.ExtrudeGeometry(sh,{depth:.12,bevelEnabled:true,bevelThickness:.04,bevelSize:.04,bevelSegments:3});geo.translate(0,0,-.06);
 const star=new THREE.Mesh(geo,shiny({color:0xffd76a,metalness:1,roughness:.22,emissive:0x8a5a10,emissiveIntensity:.8}));star.castShadow=true;starG.add(star);
 const g1=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:0xffe6a0,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));g1.scale.setScalar(3);starG.add(g1);starG.userData={star,g1};
 const sl=new THREE.PointLight(0xffd98a,1.2,6,1.8);sl.position.set(0,0,.5);starG.add(sl)}

const signCanvas=mkCanvas(1024,256),signTex=tex(signCanvas);
function drawSign(){const c=signCanvas,g=c.getContext("2d");g.clearRect(0,0,1024,256);
 let fs=150;g.font=\`700 \${fs}px 'Dancing Script','Segoe Script','Brush Script MT',cursive\`;
 const mw=g.measureText(SIGN_TEXT).width;if(mw>914&&mw>0){fs=Math.max(46,Math.floor(fs*914/mw));g.font=\`700 \${fs}px 'Dancing Script','Segoe Script','Brush Script MT',cursive\`}
 g.textAlign="center";g.textBaseline="middle";
 for(const[b,col]of[[44,"rgba(255,140,200,.9)"],[20,"rgba(255,190,220,.9)"],[0,"#fff"]]){g.shadowColor="rgba(255,150,205,1)";g.shadowBlur=b;
  g.fillStyle=col==="#fff"?(()=>{const gr=g.createLinearGradient(0,60,0,200);gr.addColorStop(0,"#fff");gr.addColorStop(1,"#ffd1e6");return gr})():col;g.fillText(SIGN_TEXT,512,134)}
 signTex.needsUpdate=true}
drawSign();
if(document.fonts&&document.fonts.load)document.fonts.load("700 100px 'Dancing Script'",SIGN_TEXT).then(drawSign).catch(()=>{});
const sign=(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(3.0,.75),new THREE.MeshBasicMaterial({map:signTex,transparent:true,depthWrite:false,toneMapped:false}));m.position.set(0,2.35,profileR(2.35)+.55);world.add(m);return m})();

const giftsG=new THREE.Group();world.add(giftsG);
[[200,2.45,[.62,.5,.55],25,"#f4b6c8",0,"#fff1d6",0xf6e3b4],[250,2.4,[.5,.66,.5],-15,"#b9d6f4",1,"#ffffff",0xe0b44a],[320,2.5,[.7,.46,.58],40,"#d9c4f2",2,"#ffffff",0xffffff],
 [10,2.4,[.5,.4,.5],10,"#ffd9bd",0,"#e88aa8",0xe46f98],[80,2.5,[.56,.5,.56],-30,"#bfe6d8",1,"#ffffff",0xf6e3b4],[140,2.4,[.42,.34,.42],20,"#f9d1dc",2,"#ffffff",0xe0b44a]]
.forEach(([deg,dist,sz,yaw,base,kind,acc,rib],i)=>{
 const g=new THREE.Group(),a=deg*Math.PI/180;g.position.set(Math.cos(a)*dist,sz[1]/2,Math.sin(a)*dist);g.rotation.y=yaw*Math.PI/180;
 const box=new THREE.Mesh(new THREE.BoxGeometry(...sz),std(0xffffff,{map:paperTex(base,kind,acc),roughness:.42}));box.castShadow=box.receiveShadow=true;g.add(box);
 const rm=shiny({color:rib,roughness:.3,metalness:.4,envMapIntensity:.9}),w=.075;
 for(const[bx,by,bz]of[[sz[0]+.012,sz[1]+.012,w],[w,sz[1]+.012,sz[2]+.012],[sz[0]+.012,w,sz[2]+.012]]){const r=new THREE.Mesh(new THREE.BoxGeometry(bx,by,bz),rm);r.castShadow=true;g.add(r)}
 for(const sg of[-1,1]){const l=new THREE.Mesh(new THREE.TorusGeometry(.1,.032,10,20),rm);l.position.set(sg*.1,sz[1]/2+.05,0);l.rotation.set(0,0,sg*.9);l.scale.set(1,1.3,1);l.castShadow=true;g.add(l)}
 const k=new THREE.Mesh(new THREE.SphereGeometry(.05,12,10),rm);k.position.y=sz[1]/2+.05;g.add(k);g.userData.i=i;giftsG.add(g)});

const SPH=new THREE.SphereGeometry(1,24,16),CYL=new THREE.CylinderGeometry(1,1,1,16),CON=new THREE.ConeGeometry(1,1,16);
const part=(parent,geo,m,x,y,z,sx=1,sy=1,sz=1)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;parent.add(o);return o};
const tube=(parent,pts,r,m)=>{const o=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),16,r,6),m);o.castShadow=true;parent.add(o);return o};
function mkReindeer(){const g=new THREE.Group(),fur=std(0x8a5a34,{roughness:.96}),cream=std(0xecd8b6,{roughness:.96}),dark=std(0x2a1a12),legs=[];
 part(g,SPH,fur,0,.66,0,.56,.28,.25);part(g,SPH,cream,.3,.6,0,.24,.22,.2);part(g,SPH,fur,-.32,.68,0,.26,.26,.24);
 const neck=part(g,CYL,fur,.52,.9,0,.1,.5,.1);neck.rotation.z=-.65;part(g,SPH,fur,.74,1.12,0,.19,.14,.12);part(g,SPH,cream,.9,1.07,0,.13,.085,.085);
 const nose=part(g,SPH,new THREE.MeshBasicMaterial({color:0xff2a2a}),1.0,1.08,0,.05,.05,.05);nose.material.toneMapped=false;
 const ng=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:0xff3030,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));ng.position.set(1.0,1.08,0);ng.scale.setScalar(.5);g.add(ng);
 const nl=new THREE.PointLight(0xff3a3a,.6,2.5,2);nl.position.set(1.05,1.08,0);g.add(nl);
 for(const sd of[-1,1]){part(g,SPH,dark,.8,1.16,sd*.07,.025,.025,.02);const ear=part(g,CON,fur,.68,1.25,sd*.12,.05,.14,.03);ear.rotation.x=sd*.7;const am=std(0xcdb08a,{roughness:.8});
  tube(g,[[.7,1.22,sd*.06],[.62,1.5,sd*.16],[.52,1.78,sd*.14],[.5,2.0,sd*.2]],.018,am);tube(g,[[.62,1.5,sd*.16],[.78,1.62,sd*.22],[.86,1.78,sd*.25]],.013,am);tube(g,[[.54,1.74,sd*.14],[.34,1.86,sd*.2],[.26,2.0,sd*.22]],.013,am)}
 for(const[x,z,ph]of[[.34,.13,0],[.34,-.13,Math.PI],[-.36,.13,Math.PI*.5],[-.36,-.13,Math.PI*1.5]]){const hip=new THREE.Group();hip.position.set(x,.55,z);g.add(hip);
  part(hip,CYL,fur,0,-.17,0,.055,.34,.055);const knee=new THREE.Group();knee.position.y=-.34;hip.add(knee);part(knee,CYL,fur,0,-.17,0,.04,.34,.04);part(knee,SPH,dark,.01,-.35,0,.06,.04,.05);legs.push({hip,knee,ph})}
 part(g,SPH,cream,-.6,.78,0,.07,.07,.07);const band=new THREE.Mesh(new THREE.TorusGeometry(.27,.025,8,28),std(0xb3121f));band.rotation.y=Math.PI/2;band.position.set(.12,.64,0);band.scale.set(1,1.02,.95);g.add(band);
 const gold=shiny({color:0xe8c46a,metalness:1,roughness:.25});for(let i=-2;i<=2;i++)part(g,SPH,gold,.12,.64-.27*Math.cos(i*.3),i*.07,.035,.035,.035);g.userData.legs=legs;return g}
function mkSanta(){const g=new THREE.Group(),red=std(0xc8161f,{roughness:.65}),fur=std(0xfafafa,{roughness:1}),skin=std(0xf2b79a,{roughness:.6}),blk=std(0x15110f,{roughness:.5});
 part(g,SPH,red,0,.26,0,.24,.3,.21);part(g,CYL,blk,0,.2,0,.245,.045,.215);part(g,new THREE.BoxGeometry(1,1,1),shiny({color:0xe8c46a,metalness:1,roughness:.3}),.0,.2,.215,.07,.06,.02);
 part(g,CYL,fur,0,.08,0,.235,.05,.205);part(g,CYL,fur,0,.3,.2,.04,.55,.03);part(g,SPH,skin,.04,.62,0,.11,.11,.1);part(g,SPH,fur,.09,.55,0,.1,.09,.085);part(g,SPH,fur,.12,.57,0,.06,.025,.12);part(g,SPH,skin,.14,.63,0,.02,.02,.02);
 for(const sd of[-1,1]){part(g,SPH,blk,.13,.66,sd*.04,.012,.012,.012);part(g,SPH,fur,.12,.69,sd*.045,.03,.012,.03);part(g,SPH,skin,.12,.6,sd*.06,.022,.022,.02).material=std(0xf29a96)}
 const hat=part(g,CON,red,-.02,.82,0,.12,.34,.12);hat.rotation.z=.5;part(g,new THREE.TorusGeometry(1,.3,8,20),fur,.04,.71,0,.115,.115,.115).rotation.x=Math.PI/2;part(g,SPH,fur,-.17,.9,0,.045,.045,.045);
 for(const sd of[-1,1]){const arm=part(g,CYL,red,.12,.38,sd*.2,.06,.3,.06);arm.rotation.z=-1.0;part(g,SPH,fur,.24,.3,sd*.2,.06,.06,.06);const leg=part(g,CYL,red,0,0,sd*.14,.07,.3,.07);leg.position.set(.05,.05,sd*.15);leg.rotation.z=.2;part(g,SPH,blk,.1,-.12,sd*.15,.12,.07,.075)}
 part(g,SPH,std(0x8a6a44,{roughness:1}),-.33,.34,0,.19,.22,.18);for(let i=0;i<4;i++)part(g,new THREE.BoxGeometry(1,1,1),std([0xe74c5a,0x4aa3df,0xf0c24a,0x7bc47f][i]),-.3-.05*i,.5+.02*i,(i-1.5)*.07,.07,.07,.07);return g}
function mkPrincess(){const g=new THREE.Group(),skin=std(0xffdcc6,{roughness:.55}),hair=std(0xf4f0e2,{roughness:.4,metalness:.1}),
  ice=new THREE.MeshPhysicalMaterial({color:0xa6daff,roughness:.2,metalness:.15,clearcoat:1,clearcoatRoughness:.12,emissive:0x2a74c8,emissiveIntensity:.3,transparent:true,opacity:.93,side:THREE.DoubleSide});
 if(ENV){ice.envMap=ENV;ice.envMapIntensity=1.2}
 const sp=[];for(let i=0;i<=16;i++){const u=i/16;sp.push(new THREE.Vector2(.07+Math.pow(1-u,1.5)*.36+Math.sin(u*34)*.012*(1-u),.2+u*.52))}
 const skirt=new THREE.Mesh(new THREE.LatheGeometry(sp,48),ice);skirt.castShadow=true;g.add(skirt);
 const hem=new THREE.Mesh(new THREE.TorusGeometry(.43,.012,8,48),new THREE.MeshBasicMaterial({color:0xdff4ff,toneMapped:false}));hem.rotation.x=Math.PI/2;hem.position.y=.205;g.add(hem);
 part(g,SPH,std(0x69b0ee,{roughness:.35,metalness:.2,emissive:0x1a4a90,emissiveIntensity:.3}),0,.82,0,.095,.14,.085);part(g,SPH,skin,0,.97,0,.045,.04,.05);
 part(g,SPH,skin,.012,1.07,0,.1,.105,.092);part(g,SPH,hair,-.03,1.09,0,.105,.11,.1);part(g,SPH,hair,-.07,1.0,0,.07,.13,.09);
 for(const sd of[-1,1])part(g,SPH,std(0x2a3c6a),.1,1.08,sd*.04,.012,.014,.012);
 for(let i=0;i<5;i++){const a=i/5*TAU;part(g,new THREE.OctahedronGeometry(1),new THREE.MeshPhysicalMaterial({color:0xcdeeff,emissive:0x7fcfff,emissiveIntensity:.8,roughness:.05,transparent:true,opacity:.9}),Math.cos(a)*.05,1.2+(i%2)*.02,Math.sin(a)*.05,.014,.04,.014)}
 const braid=[];for(let i=0;i<9;i++)braid.push(part(g,SPH,hair,-.1-i*.03,1.0-i*.065,.09,.032-.0014*i,.032-.0014*i,.032-.0014*i));
 part(g,SPH,std(0x69b0ee),-.37,.46,.09,.03,.03,.03);const arms=[],legs=[];
 for(const sd of[-1,1]){const sh=new THREE.Group();sh.position.set(0,.9,sd*.115);g.add(sh);part(sh,CYL,std(0x8cc6f5,{transparent:true,opacity:.9}),0,-.12,0,.032,.24,.032);part(sh,SPH,skin,0,-.26,0,.034,.034,.034);arms.push({sh,sd});
  const hp=new THREE.Group();hp.position.set(0,.22,sd*.055);g.add(hp);part(hp,CYL,skin,0,-.11,0,.03,.22,.03);part(hp,SPH,std(0xcfe9ff,{roughness:.3,metalness:.4}),.03,-.24,0,.06,.035,.04);legs.push({hp,sd})}
 const cg=new THREE.PlaneGeometry(.6,.85,6,10);cg.translate(0,-.425,0);cg.rotateY(Math.PI/2);
 const cape=new THREE.Mesh(cg,new THREE.MeshPhysicalMaterial({color:0xbfe3ff,emissive:0x4a90d9,emissiveIntensity:.25,roughness:.3,transparent:true,opacity:.72,side:THREE.DoubleSide,clearcoat:1}));cape.position.set(-.06,.93,0);cape.castShadow=true;g.add(cape);
 g.userData={arms,legs,cape,base:cg.attributes.position.array.slice(),skirt,braid};return g}

const chars=new THREE.Group();world.add(chars);
const reindeer=mkReindeer(),santa=mkSanta();santa.position.set(-.04,.84,0);reindeer.add(santa);
const santaG=new THREE.Group();santaG.add(reindeer);santaG.scale.setScalar(.95);chars.add(santaG);
const princess=mkPrincess(),princG=new THREE.Group();princG.add(princess);princG.scale.setScalar(1.35);chars.add(princG);
const pLight=new THREE.PointLight(0x9fd4ff,.8,3.5,2);pLight.position.set(0,.8,0);princG.add(pLight);
const trailN=46,trailPos=new Float32Array(trailN*3),trailG=new THREE.BufferGeometry();trailG.setAttribute("position",new THREE.BufferAttribute(trailPos,3));
const trail=new THREE.Points(trailG,new THREE.PointsMaterial({map:GLOW,color:0xcfeaff,size:.2,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));trail.frustumCulled=false;world.add(trail);
const TRAIL=Array.from({length:trailN},()=>({o:U(0,.35),dy:U(.05,1.5),dl:U(-.2,.2)}));

const SPK=[0,1].map(g=>{const n=230,pos=new Float32Array(n*3);for(let i=0;i<n;i++){const y=U(BASE_Y+.2,BASE_Y+TREE_H*.95),r=profileR(y)*U(.7,1.02)+.05,a=U(0,TAU);pos.set([r*Math.cos(a),y,r*Math.sin(a)],i*3)}
 const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
 const p=new THREE.Points(geo,new THREE.PointsMaterial({map:GLOW,color:g?0xffd1e6:0xfff1c9,size:.2,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));world.add(p);return p});
const FN=160,fPos=new Float32Array(FN*3),fData=Array.from({length:FN},()=>({a:U(0,TAU),r:U(.6,3),y:U(.2,6),v:U(.08,.3),ph:U(0,TAU)}));
const fGeo=new THREE.BufferGeometry();fGeo.setAttribute("position",new THREE.BufferAttribute(fPos,3));
const fire=new THREE.Points(fGeo,new THREE.PointsMaterial({map:GLOW,color:0xffe2a8,size:.17,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0}));fire.frustumCulled=false;world.add(fire);

const snowPos=new Float32Array(SN*3),snowV=new Float32Array(SN),snowP=new Float32Array(SN);
for(let i=0;i<SN;i++){snowPos[i*3]=U(-SPX,SPX);snowPos[i*3+1]=U(0,15);snowPos[i*3+2]=U(-9,9);snowV[i]=U(.5,1.5);snowP[i]=U(0,TAU)}
const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute("position",new THREE.BufferAttribute(snowPos,3));
const snowPts=new THREE.Points(snowGeo,new THREE.PointsMaterial({map:flakeTex(false),size:.17,transparent:true,depthWrite:false,opacity:.95,color:0xffffff}));snowPts.frustumCulled=false;world.add(snowPts);
const crPos=new Float32Array(CN*3),crV=new Float32Array(CN),crP=new Float32Array(CN);
for(let i=0;i<CN;i++){crPos[i*3]=U(-SPX,SPX);crPos[i*3+1]=U(0,15);crPos[i*3+2]=U(-8,8);crV[i]=U(.4,1);crP[i]=U(0,TAU)}
const crGeo=new THREE.BufferGeometry();crGeo.setAttribute("position",new THREE.BufferAttribute(crPos,3));
const crPts=new THREE.Points(crGeo,new THREE.PointsMaterial({map:flakeTex(true),size:.42,transparent:true,depthWrite:false,opacity:.9}));crPts.frustumCulled=false;world.add(crPts);
const rainPos=new Float32Array(RN*6),rainV=new Float32Array(RN);
for(let i=0;i<RN;i++){const x=U(-SPX,SPX),y=U(0,15),z=U(-9,9);rainPos.set([x,y,z,x,y+1,z],i*6);rainV[i]=U(20,28)}
const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute("position",new THREE.BufferAttribute(rainPos,3));
const rainMat=new THREE.LineBasicMaterial({color:0xc4d6f0,transparent:true,opacity:0,depthWrite:false});
const rainL=new THREE.LineSegments(rainGeo,rainMat);rainL.frustumCulled=false;world.add(rainL);
const RIP=60,ripM=new THREE.InstancedMesh(new THREE.RingGeometry(.06,.085,20).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),RIP);ripM.frustumCulled=false;world.add(ripM);
const ripples=Array.from({length:RIP},()=>({x:0,z:0,a:1}));

const sunSprite=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:0xffe3a0,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0}));sunSprite.position.set(6.5,13,-4);sunSprite.scale.setScalar(13);world.add(sunSprite);
const rays=new THREE.Group();world.add(rays);
{const c=mkCanvas(32,256),g=c.getContext("2d"),gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,"rgba(255,244,205,.9)");gr.addColorStop(1,"rgba(255,244,205,0)");g.fillStyle=gr;g.fillRect(0,0,32,256);const rt=new THREE.CanvasTexture(c);
 for(let i=0;i<9;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(.9+R()*.9,22),new THREE.MeshBasicMaterial({map:rt,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));m.position.set(6.5,13,-4);m.userData={a:-.5+i*.1,ph:U(0,TAU)};rays.add(m)}}
const rainbow=(()=>{const c=mkCanvas(1024,512),g=c.getContext("2d"),cx=512,cy=500,cols=["255,70,90","255,160,60","255,235,80","110,220,120","90,170,255","140,110,235"];
 g.filter="blur(5px)";cols.forEach((col,i)=>{g.strokeStyle=\`rgba(\${col},.8)\`;g.lineWidth=22;g.beginPath();g.arc(cx,cy,440-i*21,Math.PI,0);g.stroke()});
 const m=new THREE.Mesh(new THREE.PlaneGeometry(26,13),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));m.position.set(0,-.4,-12);world.add(m);return m})();

const WX={snow:1,rain:0,sun:0};let wxT={snow:1,rain:0,sun:0},wxNext=5,gust=0;
const WEATHER=[[{snow:1,rain:0,sun:0},.4],[{snow:.15,rain:1,sun:0},.22],[{snow:0,rain:0,sun:1},.2],[{snow:0,rain:.6,sun:1},.18]];
const pickW=()=>{if(WX_MODE==="snow")return{snow:1,rain:0,sun:0};if(WX_MODE==="rain")return{snow:.12,rain:1,sun:0};if(WX_MODE==="sun")return{snow:0,rain:0,sun:1};if(WX_MODE==="rainbow")return{snow:0,rain:.6,sun:1};let r=R(),a=0;for(const w of WEATHER){a+=w[1];if(r<=a)return w[0]}return WEATHER[0][0]};
function reseed(){for(let i=0;i<SN;i++)snowPos[i*3]=U(-SPX,SPX);for(let i=0;i<CN;i++)crPos[i*3]=U(-SPX,SPX);for(let i=0;i<RN;i++){const x=U(-SPX,SPX);rainPos[i*6]=x;rainPos[i*6+3]=x}}
const _d=new THREE.Object3D(),_c=new THREE.Color();let t=0,paused=false,last=null;
function place(obj,r,phi,dir,y){obj.position.set(r*Math.cos(phi),y,r*Math.sin(phi));obj.rotation.y=Math.atan2(-Math.cos(phi)*dir,-Math.sin(phi)*dir)}
function step(dt){
 t+=dt;const gT=sstep(.15,2.6,t),tr=1-Math.pow(1-clamp((t-.15)/2.3,0,1),3);
 treeG.scale.set(.35+.65*tr,tr+.001,.35+.65*tr);treeG.visible=t>.12;
 const dr=sstep(1.6,3.1,t);decor.scale.setScalar(Math.max(.001,dr));decor.visible=dr>0;
 const lt=sstep(1.9,3.4,t);lights.visible=lt>0;const sr=easeBack((t-2.6)/1);starG.scale.setScalar(Math.max(.001,sr));
 sign.material.opacity=sstep(3.0,3.8,t);sign.position.y=2.35+Math.sin(t*1.3)*.04;
 const gg=clamp((t-2.3)/1.1,0,1);giftsG.children.forEach((g,i)=>{const k=clamp(gg*1.4-i*.08,0,1);g.position.y=g.userData.h0===undefined?(g.userData.h0=g.position.y):g.userData.h0;g.position.y=g.userData.h0+(1-easeBack(k))*6*(k<1?1:0)});
 giftsG.rotation.y=t*.12;giftsG.visible=t>2.3;
 if(WX_MODE!=="auto"){wxT=pickW()}else if(t>=wxNext){wxT=pickW();wxNext=t+U(4,8)}
 for(const k in WX)WX[k]+=(wxT[k]-WX[k])*Math.min(1,dt*1.2);
 const rain=WX.rain*sstep(3,4,t),sun=WX.sun*(.88+.12*Math.sin(t*4.3)*Math.sin(t*1.3))*sstep(3,4,t),snow=WX.snow*sstep(1,3,t);
 gust=Math.sin(t*.7)*.6+Math.sin(t*1.9)*.4;
 key.intensity=(.9+1.2*gT)*(1-.45*rain)+sun*1.4;key.color.setRGB(1,.94-.1*sun,.86-.25*sun);
 hemi.intensity=.5*(1-.3*rain)+sun*.25;warm.intensity=1.4*lt*(1+.35*rain);pinkL.intensity=.5*lt;blueL.intensity=.5*lt;
 renderer.toneMappingExposure=1.05-.12*rain+.08*sun;scene.fog.density=.02*rain;
 tint.style.background=\`radial-gradient(ellipse at 90% 0%,rgba(255,222,150,\${(.5*sun).toFixed(3)}),rgba(255,222,150,0) 70%),rgba(60,80,120,\${(.28*rain).toFixed(3)})\`;
 for(const b of BULBS){const f=.7+.3*Math.sin(t*b.sp0+b.ph);b.sp.material.opacity=Math.min(1,f*1.15)*lt;b.sp.scale.setScalar(.55+.45*f);b.b.visible=lt>.05}
 const sp=Math.sin(t*2.6)*.5+.5;starG.userData.g1.material.opacity=(.6+.4*sp)*sr;starG.userData.g1.scale.setScalar(2.6+1.2*sp);starG.rotation.y=Math.sin(t*.6)*.5;warm.position.y=2.4+Math.sin(t*1.7)*.12;
 SPK.forEach((p,g)=>{p.material.opacity=lt*(.15+.85*Math.max(0,Math.sin(t*2.6+g*Math.PI)))});
 const sPhi=Math.PI/2+t*.55,sa=easeBack((t-3.0)/.8);santaG.visible=sa>.01;santaG.scale.setScalar(1.15*Math.max(.001,sa));place(santaG,3.0,sPhi,1,Math.abs(Math.sin(t*5))*.06);
 const ph=t*5;reindeer.userData.legs.forEach(l=>{l.hip.rotation.z=Math.sin(ph+l.ph)*.75;l.knee.rotation.z=-Math.max(0,Math.sin(ph+l.ph+1.2))*.9});
 const pPhi=Math.PI/2-t*.45+.9,pa=easeBack((t-3.3)/.8);princG.visible=pa>.01;princG.scale.setScalar(1.6*Math.max(.001,pa));place(princG,3.35,pPhi,-1,Math.abs(Math.sin(t*4.5))*.05);
 {const u=princess.userData,w=t*4.5;u.legs.forEach(l=>l.hp.rotation.z=Math.sin(w+(l.sd>0?0:Math.PI))*.6);u.arms.forEach(a=>a.sh.rotation.z=-Math.sin(w+(a.sd>0?Math.PI:0))*.6);
  u.skirt.scale.set(1+Math.sin(w*2)*.03,1,1+Math.sin(w*2+1)*.03);u.braid.forEach((b,i)=>{b.position.z=.09+Math.sin(w-i*.6)*.012*(i+1)});
  const p=u.cape.geometry.attributes.position,b=u.base;for(let i=0;i<p.count;i++){const v=-b[i*3+1]/.85;p.setX(i,-v*(.12+.08*Math.sin(w*1.5-v*4))-v*v*.3);p.setZ(i,b[i*3+2]*(1+.1*v)+Math.sin(w*2-v*5)*.03*v)}p.needsUpdate=true;u.cape.geometry.computeVertexNormals()}
 {const tp=trailG.attributes.position.array;TRAIL.forEach((q,i)=>{const b=pPhi+(q.o+i*.012),r=3.35+q.dl;tp[i*3]=r*Math.cos(b);tp[i*3+1]=q.dy*(.3+.7*Math.abs(Math.sin(t*3+i)));tp[i*3+2]=r*Math.sin(b)});trailG.attributes.position.needsUpdate=true;trail.visible=pa>.5;trail.material.opacity=.9}
 {const fp=fGeo.attributes.position.array;fData.forEach((f,i)=>{f.y+=f.v*dt;if(f.y>6.5)f.y=.2;const r=f.r+Math.sin(t*.5+f.ph)*.2,a=f.a+t*.05;fp[i*3]=r*Math.cos(a);fp[i*3+1]=f.y;fp[i*3+2]=r*Math.sin(a)});fGeo.attributes.position.needsUpdate=true;fire.material.opacity=.85*sstep(3,4,t)}
 {const n=Math.floor(snowN*snow),a=snowPos;for(let i=0;i<n;i++){const k=i*3;a[k+1]-=snowV[i]*dt*1.4;a[k]+=(gust*.7+Math.sin(t*.8+snowP[i])*.3)*dt;a[k+2]+=Math.cos(t*.6+snowP[i])*.15*dt;
   if(a[k+1]<0){a[k+1]=15;a[k]=U(-SPX,SPX);a[k+2]=U(-9,9)}if(a[k]>SPX)a[k]=-SPX;if(a[k]<-SPX)a[k]=SPX}
  snowGeo.setDrawRange(0,n);snowGeo.attributes.position.needsUpdate=true;snowPts.visible=n>0;
  const m=Math.floor(crN*snow);for(let i=0;i<m;i++){const k=i*3;crPos[k+1]-=crV[i]*dt;crPos[k]+=(gust*.5+Math.sin(t*.7+crP[i])*.35)*dt;if(crPos[k+1]<0){crPos[k+1]=15;crPos[k]=U(-SPX,SPX);crPos[k+2]=U(-8,8)}}
  crGeo.setDrawRange(0,m);crGeo.attributes.position.needsUpdate=true;crPts.visible=m>0}
 {const n=Math.floor(rainN*rain),a=rainPos,sl=.22+gust*.12;rainMat.opacity=.3*Math.min(1,rain*1.5);
  for(let i=0;i<n;i++){const k=i*6,dy=rainV[i]*dt;a[k+1]-=dy;a[k]-=sl*dy;
   if(a[k+1]<0){if(R()<.04){const r=ripples[Math.floor(R()*RIP)];r.x=a[k];r.z=a[k+2];r.a=0}a[k+1]=15;a[k]=U(-SPX,SPX);a[k+2]=U(-9,9)}
   a[k+3]=a[k]+sl*1.1;a[k+4]=a[k+1]+1.1;a[k+5]=a[k+2]}
  rainGeo.setDrawRange(0,n*2);rainGeo.attributes.position.needsUpdate=true;rainL.visible=n>0;
  ripples.forEach((r,i)=>{r.a=Math.min(1,r.a+dt*1.6);const s=.4+r.a*3.2,al=Math.max(0,1-r.a)*Math.min(1,rain*2);_d.position.set(r.x,.03,r.z);_d.rotation.set(0,0,0);_d.scale.setScalar(rain>.02?s:.001);_d.updateMatrix();ripM.setMatrixAt(i,_d.matrix);_c.setScalar(al*.7);ripM.setColorAt(i,_c)});
  ripM.instanceMatrix.needsUpdate=true;if(ripM.instanceColor)ripM.instanceColor.needsUpdate=true}
 sunSprite.material.opacity=.75*sun;sunSprite.visible=sun>.01;
 rays.visible=sun>.02;rays.children.forEach(m=>{const a=m.userData.a+Math.sin(t*.4+m.userData.ph)*.04;m.rotation.z=a;m.position.set(6.5,13,-4);m.translateY(-11);m.material.opacity=.16*sun*(.7+.3*Math.sin(t*.9+m.userData.ph))});
 rainbow.material.opacity=Math.min(sun,rain*1.6)*.55;rainbow.visible=rainbow.material.opacity>.01;
 camera.position.set(Math.sin(t*.22)*.7,CAM_TARGET.y+CAMD*.19,CAMD*.98);camera.lookAt(CAM_TARGET.x+Math.sin(t*.22)*.1,CAM_TARGET.y,0);
}
function frame(now){const dt=last===null||paused?0:Math.min(.05,(now-last)/1000);last=now;step(dt);renderer.render(scene,camera);requestAnimationFrame(frame)}
fit();addEventListener("resize",fit);step(0);requestAnimationFrame(frame);

let yt=null,ytReady=false,muted=false;
const mb=document.getElementById("music"),hint=document.getElementById("hint"),nav=document.getElementById("nav"),btn=document.getElementById("pause");
window.onYouTubeIframeAPIReady=function(){
 yt=new YT.Player("yt-player",{videoId:"RmUWWVZw28E",width:200,height:120,playerVars:{autoplay:1,controls:0,loop:1,playlist:"RmUWWVZw28E",playsinline:1,rel:0},
  events:{onReady:e=>{ytReady=true;e.target.setVolume(90);if(!muted&&!paused)e.target.playVideo();setTimeout(()=>{if(ytReady&&e.target.getPlayerState()!==1&&!muted&&!paused)hint.hidden=false},900)},
   onStateChange:e=>{if(e.data===1)hint.hidden=true;if(e.data===0){e.target.seekTo(0,true);if(!paused)e.target.playVideo()}}}});
};
function playYt(){if(yt&&ytReady&&!muted&&!paused){yt.unMute();yt.playVideo()}}
["pointerdown","touchstart","keydown","click"].forEach(ev=>addEventListener(ev,playYt));
mb.onclick=()=>{muted=!muted;mb.textContent=muted?"Bật nhạc":"Tắt nhạc";if(yt&&ytReady){if(muted){yt.mute();hint.hidden=true}else{yt.unMute();if(!paused)yt.playVideo()}}};
let timer;const wake=()=>{nav.classList.remove("hide");clearTimeout(timer);timer=setTimeout(()=>nav.classList.add("hide"),3000)};
const toggle=()=>{paused=!paused;btn.textContent=paused?"Tiếp tục":"Tạm dừng";if(yt&&ytReady){if(paused)yt.pauseVideo();else if(!muted)yt.playVideo()}};
btn.onclick=toggle;
function replay(){t=0;wxT={snow:1,rain:0,sun:0};wxNext=5;veil.style.animation="none";void veil.offsetWidth;veil.style.animation="";if(yt&&ytReady){yt.seekTo(0,true);if(!paused)yt.playVideo()}}
document.getElementById("replay").onclick=replay;
addEventListener("pointerdown",wake);addEventListener("pointermove",wake);wake();
</script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cay-thong-noel-3d.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
