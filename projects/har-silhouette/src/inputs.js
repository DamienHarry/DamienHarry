/* HAR Silhouette. Select one capture without opening a trace's media.
 * The ZIP directory reader is adapted from Chat Export Branch Reader (MIT),
 * also by DamienHarry. The browser and CLI share the same selection checks.
 */
"use strict";
const CaptureInput=(h=>{
  const MiB=1024*1024;
  const MAX=Object.freeze({bytes:h.MAX_BYTES,packed:h.MAX_BYTES+65536,dir:16*MiB,entries:100000,tracks:128});
  const fail=(code="archive")=>{throw new h.CaptureError(code);};
  function ensure(ok,code){if(!ok)fail(code);}
  function view(bytes){return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);}
  const u16=(v,i)=>v.getUint16(i,true);
  const u32=(v,i)=>v.getUint32(i,true);
  function u64(v,i) {
    const n=u32(v,i)+4294967296*u32(v,i+4);
    ensure(Number.isSafeInteger(n));return n;
  }
  const table=Uint32Array.from({length:256},(_,n)=>{
    for(let b=0;b<8;b++)n=n&1?0xedb88320^(n>>>1):n>>>1;
    return n>>>0;
  });
  function crc32(data) {
    let sum=0xffffffff;
    for(let i=0;i<data.length;i++)sum=table[(sum^data[i])&255]^(sum>>>8);
    return (sum^0xffffffff)>>>0;
  }
  function fromBlob(blob){
    return {size:blob.size,read:async (at,n)=>new Uint8Array(await blob.slice(at,at+n).arrayBuffer())};
  }
  async function read(file,offset,length) {
    ensure(Number.isSafeInteger(offset) && Number.isSafeInteger(length) && offset>=0 &&
      length>=0 && length<=MAX.packed && length<=file.size-offset);
    const bytes=await file.read(offset,length);
    ensure(bytes.length===length);return bytes;
  }

  async function directory(file){
    ensure(Number.isSafeInteger(file.size) && file.size>=22);
    // Most exports have no ZIP comment. Read just the final record first.
    let start=file.size-22,tail=view(await read(file,start,22)),p=0;
    if(u32(tail,0)!==0x06054b50 || u16(tail,20)!==0){
      start=Math.max(0,file.size-65557);
      tail=view(await read(file,start,file.size-start));
      p=tail.byteLength-22;
      while(p>=0 && (u32(tail,p)!==0x06054b50 || p+22+u16(tail,p+20)!==tail.byteLength))p--;
      ensure(p>=0);
    }
    ensure(u32(tail,p+4)===0 && u16(tail,p+8)===u16(tail,p+10));
    let end=start+p,count=u16(tail,p+10),length=u32(tail,p+12),offset=u32(tail,p+16);
    if(count===65535 || length===0xffffffff || offset===0xffffffff || offset+length!==end){
      const locator=view(await read(file,end-20,20));
      ensure(u32(locator,0)===0x07064b50 && u32(locator,4)===0 && u32(locator,16)===1);
      const at=u64(locator,8),wide=view(await read(file,at,56));
      ensure(u32(wide,0)===0x06064b50 && u64(wide,4)>=44 && at+12+u64(wide,4)===end-20);
      ensure(u32(wide,16)===0 && u32(wide,20)===0 && u64(wide,24)===u64(wide,32));
      count=u64(wide,32);length=u64(wide,40);offset=u64(wide,48);end=at;
    }
    ensure(count<=MAX.entries && length<=MAX.dir,"directory");
    ensure(offset+length===end);
    return {bytes:await read(file,offset,length),count,offset};
  }
  function sizes(v,p) {
    const numbers=[u32(v,p+24),u32(v,p+20),u32(v,p+42)];
    if(!numbers.includes(0xffffffff))return numbers;
    let start=p+46+u16(v,p+28);
    const end=start+u16(v,p+30);
    while(start+4<=end){
      const id=u16(v,start),n=u16(v,start+2);
      start+=4;ensure(start+n<=end);
      if(id===1){
        let i=start;
        return numbers.map(value=>{
          if(value!==0xffffffff)return value;
          ensure(i+8<=start+n);
          i+=8;return u64(v,i-8);
        });
      }
      start+=n;
    }
    fail();
  }

  // Feed the native decoder incrementally. Bound output independently of any
  // length advertised by the archive. Nothing is saved to the filesystem.
  async function browserInflate(data,format,size,active){
    let decoder;
    try {decoder=new DecompressionStream(format);}
    catch{fail("compression");}
    let pos=0;
    const stream=new ReadableStream({
      pull(controller){
        if(!active()){controller.error(new h.CaptureError("canceled"));return;}
        if(pos>=data.length){controller.close();return;}
        const part=data.subarray(pos,pos+8192);
        pos+=part.length;
        controller.enqueue(part);
      }
    });
    const reader=stream.pipeThrough(decoder).getReader(),output=new Uint8Array(size);
    let used=0;
    try{
      while(true){
        ensure(active(),"canceled");
        const {done,value}=await reader.read();
        if(done)break;
        ensure(value.length<=size-used);
        output.set(value,used);used+=value.length;
      }
      ensure(used===size);
      return output;
    }finally{await reader.cancel().catch(()=>{});}
  }
  function fromNetwork(data){
    let text;
    try{text=new TextDecoder("utf-8",{fatal:true}).decode(data);}
    catch{fail("utf8");}
    const entries=[];
    for(let start=0;start<text.length;){
      let end=text.indexOf("\n",start);
      if(end===-1)end=text.length;
      const row=text.slice(start,end).trim();
      start=end+1;
      if(!row)continue;
      ensure(entries.length<h.MAX_REQUESTS,"many");
      let event;
      try{event=JSON.parse(row);}
      catch{fail("trace");}
      ensure(event?.type==="resource-snapshot" && event.snapshot &&
        typeof event.snapshot==="object" && !Array.isArray(event.snapshot),"trace");
      entries.push(event.snapshot);
    }
    return h.fromHAR({log:{entries}});
  }
  async function index(file,options={}){
    const {active=()=>true,inflate=browserInflate,extension=""}=options;
    const suffix=String(extension).toLowerCase();
    const tracks=[];
    ensure(Number.isSafeInteger(file.size) && file.size>=0);
    const check=()=>ensure(active(),"canceled");
    const add=(kind,container,size,open)=>{
      ensure(tracks.length<MAX.tracks,"directory");
      const track=tracks.length+1;
      const load=async()=>{
        check();ensure(size<=MAX.bytes,"size");
        let bytes;
        try{bytes=await open();}
        catch(error){if(error instanceof h.CaptureError)throw error;fail(container==="file"?"io":"archive");}
        check();ensure(bytes.length===size);
        return kind==="network"?fromNetwork(bytes):h.decode(bytes);
      };
      tracks.push(Object.freeze({kind,track,container,size,load}));
    };
    async function unpack(data,format,size,crc){
      check();
      const decoded=format?await inflate(data,format,size,active):data;
      ensure(decoded.length===size && crc32(decoded)===crc);
      return decoded;
    }
    if(suffix.endsWith(".zip")){
      // No initial sniff of the file prefix. It might belong to a screenshot.
      await scanZip(file,add,unpack);
    }else{
      const bytes=await read(file,0,Math.min(4,file.size));
      if(bytes[0]===0x50&&bytes[1]===0x4b&&bytes[2]===3&&bytes[3]===4){
        await scanZip(file,add,unpack);
      }else{
        const network=/\.network(?:\.gz)?$/.test(suffix);
        const kind=network?"network":"capture";
        if(bytes[0]===0x1f && bytes[1]===0x8b){
          ensure(file.size<=MAX.packed,"size");
          ensure(file.size>=18 && bytes[2]===8);
          const footer=view(await read(file,file.size-8,8));
          const size=u32(footer,4),crc=u32(footer,0);
          add(kind,"gzip",size,async()=>unpack(await read(file,0,file.size),"gzip",size,crc));
        }else{
          ensure(!suffix.endsWith(".gz"));
          add(kind,"file",file.size,()=>read(file,0,file.size));
        }
      }
    }
    check();
    ensure(tracks.length,"noTracks");
    return Object.freeze(tracks);
  }

  // Check the independent size and CRC fields before passing a member to
  // the native decoder. Some decoders tolerate excess bytes after Deflate.
  async function checkMember(file,local,start,boundary,size,packed,crc){
    const narrow=u32(local,18),plain=u32(local,22),localCRC=u32(local,14);
    const sentinel=0xffffffff;
    const wide=narrow===sentinel||plain===sentinel;
    if(u16(local,6)&8){
      // Streaming writers put final values in a descriptor after the member.
      ensure(!localCRC||localCRC===crc);
      ensure(!narrow||narrow===sentinel||narrow===packed);
      ensure(!plain||plain===sentinel||plain===size);
      const pos=start+packed, length=wide?20:12;
      ensure(pos+length<=boundary);
      const desc=view(await read(file,pos,length));
      const valid=(v,at)=>u32(v,at)===crc && u32(v,at+4)===packed &&
        (wide?u32(v,at+8)===0 && u32(v,at+12)===size && u32(v,at+16)===0:u32(v,at+8)===size);
      if(valid(desc,0))return;
      ensure(u32(desc,0)===0x08074b50 && pos+length+4<=boundary);
      ensure(valid(view(await read(file,pos+4,length)),0));
      return;
    }
    ensure(localCRC===crc);
    if(!wide){ensure(narrow===packed && plain===size);return;}
    const n=u16(local,28);
    const extra=view(await read(file,start-n,n));
    for(let p=0;p+4<=n;){
      const kind=u16(extra,p),len=u16(extra,p+2);
      p+=4;ensure(p+len<=n);
      if(kind===1){
        let k=p;
        const final=field=>{
          if(field!==sentinel)return field;
          ensure(k+8<=p+len);
          k+=8;
          return u64(extra,k-8);
        };
        ensure(final(plain)===size && final(narrow)===packed);
        return;
      }
      p+=len;
    }
    fail();
  }

  async function scanZip(file,add,unpack){
    const {bytes,count,offset}=await directory(file),v=view(bytes);
    let p=0;
    for(let j=0;j<count;j++){
      ensure(p+46<=bytes.length && u32(v,p)===0x02014b50 && u16(v,p+34)===0);
      const len=u16(v,p+28),next=p+46+len+u16(v,p+30)+u16(v,p+32);
      ensure(next<=bytes.length);
      if(len>=5 && len<=1024){
        const raw=bytes.slice(p+46,p+46+len);
        const name=new TextDecoder().decode(raw);
        const match=/^[^/\\:\x00-\x1f\uFFFD]+\.(har|network)$/i.exec(name);
        if(match){
          const [size,packed,at]=sizes(v,p);
          const crc=u32(v,p+16),flags=u16(v,p+8),method=u16(v,p+10);
          ensure(at<=offset-30 && packed<=offset-at-30);
          if(size) add(match[1].toLowerCase(),"zip",size,async()=>{
            ensure((flags&~0x080e)===0 && (method===0||method===8));
            ensure(packed<=MAX.packed,"size");
            ensure(method!==0||packed===size);
            const local=view(await read(file,at,30));
            ensure(u32(local,0)===0x04034b50 && u16(local,6)===flags && u16(local,8)===method);
            const n=u16(local,26),a=at+30+n+u16(local,28);
            ensure(n===raw.length && packed<=offset-a);
            const label=await read(file,at+30,n);
            ensure(label.every((b,i)=>b===raw[i]));
            await checkMember(file,local,a,offset,size,packed,crc);
            return unpack(await read(file,a,packed),method?"deflate-raw":"",size,crc);
          });
        }
      }
      p=next;
    }
    ensure(p===bytes.length);
  }
  return Object.freeze({index,fromBlob,fromNetwork,MAX});
})(typeof module!=="undefined"&&module.exports?require("./core.js"):Silhouette);
if(typeof module!=="undefined"&&module.exports)module.exports=CaptureInput;
