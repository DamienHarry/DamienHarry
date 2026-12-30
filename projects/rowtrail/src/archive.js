/* Minimal, read-only ZIP access for ordinary XLSX workbooks. MIT. */
"use strict";
const SheetArchive = (() => {
  const MB=1024*1024;
  const crcTable=Uint32Array.from({length:256},(_,i)=>{
    for(let n=0;n<8;n++)i=(i&1)?(i>>>1)^0xedb88320:i>>>1;
    return i>>>0;
  });
  function check(ok) { if(!ok)throw Error("Unsupported or damaged workbook archive."); }
  function crc(bytes) {
    let c=0xffffffff;
    for(let i=0;i<bytes.length;i++)c=(c>>>8)^crcTable[(c^bytes[i])&255];
    return (c^0xffffffff)>>>0;
  }
  async function inflate(bytes,length) {
    if(typeof module!=="undefined" && module.exports){
      const data=require("node:zlib").inflateRawSync(bytes,{maxOutputLength:Math.max(1,length),info:true});
      check(data.engine.bytesWritten===bytes.byteLength);
      return data.buffer;
    }
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    const reader=stream.getReader(),out=new Uint8Array(length);
    let written=0;
    try {
      while(true) {
        const {done,value}=await reader.read();
        if(done)break;
        check(value.length<=length-written);
        out.set(value,written);
        written+=value.length;
      }
      check(written===length);
      return out;
    } finally { await reader.cancel().catch(()=>{}); }
  }

  function open(bytes) {
    check(bytes instanceof Uint8Array && bytes.length>=22 && bytes.length<=12*MB);
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
    // Standard single-disk archives only. The comment must reach the end of the input.
    const min=Math.max(0,bytes.length-65557);
    let end=bytes.length-22;
    while(end>=min && !(u32(end)===0x06054b50 && end+22+u16(end+20)===bytes.length))end--;
    check(end>=min && u16(end+4)===0 && u16(end+6)===0);
    const count=u16(end+10),start=u32(end+16);
    check(count>0 && count<=2048 && u16(end+8)===count && start+u32(end+12)===end);
    const files=new Map(),labels=new Set(),spans=[];
    const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
    const nameAt=(p,n)=>decoder.decode(bytes.subarray(p,p+n));
    let p=start;
    for(let i=0;i<count;i++){
      check(p+46<=end && u32(p)===0x02014b50 && u16(p+34)===0);
      const flags=u16(p+8),method=u16(p+10),checksum=u32(p+16);
      const packed=u32(p+20),size=u32(p+24),n=u16(p+28),header=u32(p+42);
      const next=p+46+n+u16(p+30)+u16(p+32);
      check(n && n<=512 && next<=end && (flags & ~0x080e)===0 && (method===8||method===0));
      const name=nameAt(p+46,n);
      check(!/[\x00-\x1f\\]/.test(name) && !name.startsWith("/") && !name.split("/").some(s=>s===".."||s==="."));
      check(!labels.has(name.toLowerCase()));
      labels.add(name.toLowerCase());
      check(header+30<=start && u32(header)===0x04034b50 && u16(header+6)===flags && u16(header+8)===method);
      check(u16(header+26)===n && nameAt(header+30,n)===name);
      const from=header+30+n+u16(header+28);
      check(size!==0xffffffff && from+packed<=start && (method!==0 || packed===size));
      if(!(flags&8)){
        check(u32(header+14)===checksum && u32(header+18)===packed && u32(header+22)===size);
      }
      files.set(name,{from,packed,method,size,checksum});
      spans.push([header,from+packed]);
      p=next;
    }
    check(p===end);
    spans.sort((a,b)=>a[0]-b[0]);
    for(let i=1;i<spans.length;i++)check(spans[i][0]>=spans[i-1][1]);

    // Inflate only the requested XML part, and never write a ZIP path to disk.
    async function xml(name,limit) {
      const entry=files.get(name);
      check(entry && entry.size>0 && entry.size<=limit);
      const raw=bytes.subarray(entry.from,entry.from+entry.packed);
      const decoded=entry.method===8?await inflate(raw,entry.size):raw;
      check(decoded.length===entry.size && crc(decoded)===entry.checksum);
      return new TextDecoder("utf-8",{fatal:true}).decode(decoded);
    }
    return Object.freeze({xml,has:name=>files.has(name)});
  }
  return Object.freeze({open,crc});
})();
if(typeof module!=="undefined" && module.exports)module.exports=SheetArchive;
