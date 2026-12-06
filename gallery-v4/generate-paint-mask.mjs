import {deflateSync} from 'node:zlib';
import {paintAlphaField} from './components/paint-mask.mjs';
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function chunk(type,data){const name=Buffer.from(type),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);let c=0xffffffff;for(const part of [name,data])for(const b of part)c=table[(c^b)&255]^(c>>>8);crc.writeUInt32BE((c^0xffffffff)>>>0);return Buffer.concat([size,name,data,crc]);}
// Grayscale + alpha PNG, no image library or run-time effect dependency.
export function generatePaintMask(width=1200,height=1000){
 const rows=Buffer.alloc((width*2+1)*height),pixels=paintAlphaField(width,height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)rows[y*(width*2+1)+2+x*2]=pixels[y*width+x];
 const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=4;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
