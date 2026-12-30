"use strict";
// A deliberately small writer for a list of controlled files. STORE avoids
// depending on a compression library or a network request. No archive reader.
const PortableZip = (() => {
  const table = Uint32Array.from({length:256}, (_,i) => {
    for (let b=0; b<8; b++) i = i & 1 ? (i >>> 1) ^ 0xedb88320 : i >>> 1;
    return i >>> 0;
  });
  function crc32(bytes) {
    let sum = 0xffffffff;
    for (const x of bytes) sum = table[(sum ^ x) & 255] ^ (sum >>> 8);
    return (sum ^ 0xffffffff) >>> 0;
  }
  const encoder = new TextEncoder();
  function header(size) {
    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    return {bytes, short:(p,v) => view.setUint16(p,v,true), long:(p,v) => view.setUint32(p,v,true)};
  }
  function archive(files) {
    if (!Array.isArray(files) || !files.length || files.length > 256) throw Error("File count");
    const names = new Set(), local = [], directory = [];
    let offset = 0, dirSize = 0;
    for (const [name,data] of files) {
      if (typeof name !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}\.(?:html|txt)$/.test(name) ||
          /^(con|prn|aux|nul|com[0-9]|lpt[0-9])\./.test(name) || names.has(name))
        throw Error("Unsafe or repeated file name");
      names.add(name);
      const path = encoder.encode(name);
      const bytes = typeof data === "string" ? encoder.encode(data) : data;
      if (!(bytes instanceof Uint8Array) || offset + bytes.length > 32 * 1024 * 1024)
        throw Error("File size");
      const check = crc32(bytes);
      const h = header(30), d = header(46);
      h.long(0,0x04034b50);
      d.long(0,0x02014b50);
      d.short(4,20);
      // Shared fields in the local header and central directory. UTF-8 names,
      // no extra fields, and a fixed representable DOS date for stable bytes.
      for (const [b,p] of [[h,4],[d,6]]) {
        b.short(p,20); b.short(p+2,0x800); b.short(p+8,33);
        b.long(p+10,check); b.long(p+14,bytes.length);
        b.long(p+18,bytes.length); b.short(p+22,path.length);
      }
      d.long(42,offset);
      local.push(h.bytes,path,bytes);
      directory.push(d.bytes,path);
      offset += h.bytes.length + path.length + bytes.length;
      dirSize += d.bytes.length + path.length;
    }
    const end = header(22);
    end.long(0,0x06054b50);
    end.short(8,files.length); end.short(10,files.length);
    end.long(12,dirSize); end.long(16,offset);
    return new Blob([...local,...directory,end.bytes], {type:"application/zip"});
  }
  function unpackBase64(text) {
    const raw = atob(text);
    const bytes = new Uint8Array(raw.length);
    for (let i=0; i<raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  function escapeText(s) {
    return s.replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  }
  function landing(items, zh) {
    const title=zh?"我的离线工具":"My offline tools";
    const help=zh?"解压整个文件夹，点击名称打开工具。工具内的 GitHub 等外部链接需要联网。分享前请检查导出内容。":
      "Extract the entire folder, then choose a tool. External links such as GitHub require a connection. Review every export before sharing.";
    const rows=items.map(p=>'<li><a href="'+escapeText(p.id)+'.html'+(p.id==="streamloom"?(zh?"#sdk-zh":"#sdk"):"")+'">'+escapeText(p.name)+
      '</a><p>'+escapeText(zh?p.zh:p.en)+'</p></li>').join("\n");
    return '<!doctype html><html lang="'+(zh?"zh-CN":"en")+'"><meta charset="utf-8">'+
      '<meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'">'+
      '<title>'+title+'</title><style>body{color:#15372c;background:#f5f9f5;padding:22px;font:16px/1.55 system-ui;max-width:760px;margin:auto;overflow-wrap:anywhere}'+
      'ul{padding:0}li{list-style:none;border-bottom:1px solid #c2d4cf;padding:17px 0}a{color:#00684f;text-underline-offset:4px;font-weight:640}p{margin:7px 0}</style>'+
      '<main><h1>'+title+'</h1><p>'+help+'</p><ul>'+rows+'</ul><a href="licenses.txt">'+
      (zh?"许可与来源":"Licenses and sources")+'</a> · <a href="sha256sums.txt">SHA-256</a></main></html>';
  }
  function makeFiles(items, source, zh) {
    if (!items.length) throw Error("Select a tool");
    const docs = ["DamienHarry · Offline collection",source.directory];
    const hashes = [];
    const files = items.map(p=>{
      const name=p.id+".html";
      const bytes=unpackBase64(p.data);
      if (bytes.byteLength!==p.bytes || !Object.hasOwn(source.licenses,p.license)) throw Error("Incomplete tool");
      docs.push(p.name+" · "+p.repo,source.licenses[p.license]);
      if (p.id==="suite-delta" || p.id==="rowtrail" || p.id==="lagproof")
        docs.push("saxes 6.0.0 (ISC and upstream notices) and xmlchars 2.2.0 (MIT). Full notices are embedded in "+name+".");
      if (p.id==="pluraldeck")
        docs.push("FormatJS ICU and skeleton parsers, fast-memoize (MIT) and intl-messageformat (BSD-3-Clause). Full notices are embedded in pluraldeck.html.");
      if (p.id==="heading-bridge")
        docs.push("Markdown and HTML parsers and heading utilities. Full third-party notices are embedded in heading-bridge.html.");
      if (p.id==="maskpair") docs.push("pixelmatch 8.0.0 (ISC). Its full notice is embedded in maskpair.html.");
      hashes.push(p.sha256+"  "+name);
      return [name,bytes];
    });
    return [["index.html",landing(items,zh)],...files,["licenses.txt",docs.join("\n\n")+"\n"],
            ["sha256sums.txt",hashes.join("\n")+"\n"]];
  }
  return {archive,makeFiles,unpackBase64,crc32,landing};
})();
if (typeof module !== "undefined") module.exports = PortableZip;
