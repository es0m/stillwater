import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join } from 'node:path';

const args=process.argv.slice(2),source=args[args.indexOf('--source')+1],refined=args[args.indexOf('--refined')+1];
const natural=args.includes('--natural');
if(!args.includes('--source')||(!natural&&!args.includes('--refined')))throw new Error('Supply --source and --refined folders, or --natural --source.');
const output=resolve('public','textures');
await mkdir(output,{recursive:true});
const entries=natural?[
  {id:'limestone',folder:source,file:'weathered-karst.png',crop:[0,0,1,1],roughness:.88,relief:.9},
  {id:'silt',folder:source,file:'living-lakebed.png',crop:[0,0,1,1],roughness:.94,relief:.7},
  {id:'ice',folder:source,file:'frosted-blue-ice.png',crop:[0,0,1,1],roughness:.32,relief:.65},
]:[
  {id:'silt',folder:source,file:'lakebed-silt.png',crop:[.04,.76,.2,.2],roughness:.94,relief:.2},
  {id:'limestone',folder:refined,file:'limestone-surface.png',crop:[.02,.02,.96,.96],roughness:.89,relief:.55},
  {id:'marble',folder:refined,file:'marble-surface.png',crop:[.035,.035,.40,.40],roughness:.72,relief:.13},
  {id:'bronze',folder:refined,file:'bronze-surface.png',crop:[.06,.06,.88,.39],roughness:.58,relief:.32},
  {id:'timber',folder:source,file:'weathered-timber.png',crop:[.23,.035,.23,.39],rotate:true,roughness:.84,relief:.44},
  {id:'alloy',folder:refined,file:'painted-alloy-surface.png',crop:[.03,.03,.94,.94],roughness:.64,relief:.19},
];
const executablePath=[process.env.CHROME_PATH,'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find(p=>p&&existsSync(p));
const browser=await chromium.launch({executablePath,headless:true});
try{
  const page=await browser.newPage();
  for(const entry of entries){
    const bytes=await readFile(join(entry.folder,entry.file));
    const result=await page.evaluate(async({data,entry,natural})=>{
      const image=new Image();image.src=`data:image/png;base64,${data}`;await image.decode();
      const size=512,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
      const ctx=canvas.getContext('2d',{willReadFrequently:true}),[x,y,w,h]=entry.crop;
      if(entry.rotate){ctx.translate(size,0);ctx.rotate(Math.PI/2);}
      ctx.drawImage(image,image.width*x,image.height*y,image.width*w,image.height*h,0,0,size,size);
      ctx.resetTransform();
      const original=ctx.getImageData(0,0,size,size),pixels=original.data;
      let average=0;for(let i=0;i<pixels.length;i+=4)average+=(pixels[i]+pixels[i+1]+pixels[i+2])/3;
      average/=size*size;
      const blur=document.createElement('canvas');blur.width=blur.height=size;
      const bc=blur.getContext('2d',{willReadFrequently:true});bc.filter='blur(36px)';
      bc.drawImage(canvas,-64,-64,size+128,size+128);
      const illumination=bc.getImageData(0,0,size,size).data;
      for(let i=0;i<pixels.length;i+=4){
        const broad=(illumination[i]+illumination[i+1]+illumination[i+2])/3;
        const correction=Math.max(.82,Math.min(1.18,average/Math.max(1,broad)));
        for(let c=0;c<3;c++)pixels[i+c]=pixels[i+c]*correction;
      }
      const smooth=t=>t*t*(3-2*t);
      // Matching opposite borders makes repeat wrapping valid without mirroring the whole image.
      for(let axis=0;axis<2;axis++)for(let v=0;v<size;v++)for(let u=0;u<64;u++){
        const a=(axis===0?v*size+u:u*size+v)*4,b=(axis===0?v*size+size-1-u:(size-1-u)*size+v)*4;
        const blend=1-smooth(u/63);
        for(let c=0;c<3;c++){const mean=(pixels[a+c]+pixels[b+c])/2;pixels[a+c]=pixels[a+c]*(1-blend)+mean*blend;pixels[b+c]=pixels[b+c]*(1-blend)+mean*blend;}
      }
      ctx.putImageData(original,0,0);
      const color=canvas.toDataURL('image/jpeg',.9).split(',')[1],detail=ctx.createImageData(size,size);
      bc.clearRect(0,0,size,size);bc.filter=natural?'blur(1.5px)':'none';bc.drawImage(canvas,0,0);
      const reliefPixels=bc.getImageData(0,0,size,size).data;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const i=(y*size+x)*4,r=pixels[i]/255,g=pixels[i+1]/255,b=pixels[i+2]/255,luma=r*.2126+g*.7152+b*.0722;
        const patina=Math.max(0,Math.min(1,(g-r+.07)*4));
        const metal=entry.id==='bronze'?.95-patina*.75:entry.id==='alloy'?.15+Math.max(0,1-Math.abs(r-b)*12)*.65:0;
        let hash=Math.imul(x^Math.imul(y,374761393),668265263);
        hash=Math.imul(hash^(hash>>>13),1274126177);
        const grain=natural?0:((hash>>>0)/4294967296-.5)*.07;
        const height=(reliefPixels[i]*.2126+reliefPixels[i+1]*.7152+reliefPixels[i+2]*.0722)/255;
        detail.data[i]=Math.max(0,Math.min(255,128+(height-.5)*entry.relief*180+grain*255));
        detail.data[i+1]=Math.min(255,(entry.roughness+(entry.id==='bronze'?patina*.3:0)+(luma-.5)*.08)*255);
        detail.data[i+2]=metal*255;detail.data[i+3]=255;
      }
      // The packed channels are periodic too, including the added fine grain.
      for(let y=0;y<size;y++)for(let c=0;c<3;c++){const a=y*size*4+c,b=(y*size+size-1)*4+c;detail.data[a]=detail.data[b]=(detail.data[a]+detail.data[b])/2;}
      for(let x=0;x<size;x++)for(let c=0;c<3;c++){const a=x*4+c,b=((size-1)*size+x)*4+c;detail.data[a]=detail.data[b]=(detail.data[a]+detail.data[b])/2;}
      ctx.putImageData(detail,0,0);
      return{color,detail:canvas.toDataURL('image/png').split(',')[1]};
    },{data:bytes.toString('base64'),entry,natural});
    for(const [key,ext]of[['color','jpg'],['detail','png']])await writeFile(join(output,`${entry.id}-${key}.${ext}`),Buffer.from(result[key],'base64'));
    console.log(`Prepared ${entry.id}: albedo + packed relief/roughness/metalness`);
  }
  const previous=natural?JSON.parse(await readFile(join(output,'manifest.json'),'utf8')):null;
  await writeFile(join(output,'manifest.json'),JSON.stringify({
    source:'Generated with the Image Intelligence MCP create_assets tool; cropped, illumination-balanced and edge-blended locally.',
    size:512,albedoColorSpace:'sRGB',detailChannels:{r:'approximate relief',g:'roughness',b:'metalness'},
    materials:[...(previous?.materials||[]).filter(e=>!entries.some(n=>n.id===e.id)),...entries.map(({folder,...entry})=>entry)],
  },null,2)+'\n');
}finally{await browser.close();}
