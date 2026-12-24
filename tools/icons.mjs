// Rasterize the game's vector mark on its own background with mask-safe padding.
import {chromium} from 'playwright-core';
import {readFile,writeFile} from 'node:fs/promises';

const dir=new URL('../docs/assets/',import.meta.url);
const svg=await readFile(new URL('icon.svg',dir),'utf8');
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'});
try {
  const page=await browser.newPage();
  for (const size of [192,512]) {
    const icon=await page.evaluate(async({size,svg})=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=size;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#10231b';
      ctx.fillRect(0,0,size,size);
      const mark=new Image();
      mark.src='data:image/svg+xml,'+encodeURIComponent(svg.replace('<svg ', '<svg width="1024" height="1024" '));
      await mark.decode();
      ctx.drawImage(mark,.123*size,.123*size,.754*size,.754*size);
      return canvas.toDataURL().split(',')[1];
    },{size,svg});
    await writeFile(new URL('app-'+size+'.png',dir),Buffer.from(icon,'base64'));
  }
} finally {await browser.close();}
