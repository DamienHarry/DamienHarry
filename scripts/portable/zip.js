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
  function demo(id, zh) {
    if (id==="anki-updates") return zh ? "#identity-zh" : "#identity";
    if (id==="notebook-merge") return zh ? "#loop-zh" : "#loop";
    if (id==="streamloom") return zh ? "#sdk-zh" : "#sdk";
    if (id==="cueharbor") return zh ? "#padding-zh" : "#padding-en";
    if (id==="json-pointer-diff") return zh ? "#drift-zh" : "#drift-en";
    return "";
  }
  // Keep the ZIP index usable without JavaScript, storage, a server or a network.
  // A fragment selects the second language without copying any tool payloads.
  function landing(items, zh) {
    const sections={
      ai:["AI & sources","对话与文献"],media:["Media","影音"],code:["Developer tools","开发工具"],
      research:["Science","科学计算"],study:["Study & reading","学习与阅读"],data:["Market data","市场数据"]
    };
    const groupFor=p=>Object.hasOwn(sections,p.section)?p.section:"misc";
    const nameFor=(id,cn)=>id==="misc"?(cn?"其他":"More"):sections[id][+cn];
    const groups=[...new Set(items.map(groupFor))];
    const filters=groups.map(id=>'.edition:has(input[value="'+id+'"]:checked) li:not(.'+id+'){display:none}').join("");
    function edition(cn) {
      const t=(en,other)=>cn?other:en;
      const rows=items.map(p=>{
        if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(p.id)) throw Error("Invalid tool link");
        const id=groupFor(p), group=nameFor(id,cn);
        const file=p.id+'.html'+demo(p.id,cn);
        return '<li class="'+id+'"><a href="'+file+'"><span>'+group+'<b aria-hidden="true"></b></span>'+
          '<strong>'+escapeText(p.name)+'</strong><p>'+escapeText(cn?p.zh:p.en)+'</p></a></li>';
      }).join("\n");
      const n=items.length;
      const count=t(n+(n===1?" tool":" tools"),n+" 款工具");
      // Native radio groups give keyboard navigation without a script.
      const filter=groups.length<2?"":'<fieldset><legend>'+t("Category","类别")+'</legend>'+
        ['all',...groups].map(id=>{
          const label=id==='all'?t('All','全部'):nameFor(id,cn);
          const total=id==='all'?n:items.filter(p=>groupFor(p)===id).length;
          return '<label><input name="group-'+t('en','zh')+'" type="radio" value="'+id+'"'+
            (id==='all'?' checked':'')+'><span>'+label+' · '+total+'</span></label>';
        }).join('')+'</fieldset>';
      return '<section class="edition" tabindex="-1" id="'+t('en','zh')+'" lang="'+t('en','zh-CN')+'">'+
        '<header><strong>DamienHarry</strong><a class="switch" lang="'+t('zh-CN','en')+'" href="'+
        t('#zh','#en')+'">'+t('中文','English')+'</a></header>'+
        '<div class="intro"><h1>'+t('My offline tools','我的离线工具')+'</h1><span>'+count+'</span></div>'+
        '<p>'+t('Extract the whole folder first. Choose a tool to open its local copy. External links need a connection.',
          '请先解压整个文件夹，点击卡片打开本地工具。外部链接需要联网。')+'</p>'+filter+
        '<ul>'+rows+'</ul><footer><a href="licenses.txt">'+t('Licenses and sources','许可与来源')+'</a>'+
        '<a href="sha256sums.txt">SHA-256</a><p>'+t('Check exports for private data before sharing.',
          '分享前请检查导出内容是否含有私人数据。')+'</p></footer></section>';
    }
    const style=`:root{color-scheme:light;--ink:#142d29;--muted:#50625f;--bg:#f4f8f6;--paper:#fff;--line:#d4e2dc;--mint:#e0f3ea;--green:#00634f}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--ink:#ecf8f3;--muted:#bcd4ca;--bg:#12201e;--paper:#1a2c28;--line:#3b554e;--mint:#24473e;--green:#91e7c7}}
*{box-sizing:border-box;min-width:0}body,p,h1,ul{margin:0}
body{font:16px/1.5 system-ui,sans-serif;color:var(--ink);background:var(--bg);overflow-wrap:anywhere}
main{max-width:1140px;padding:0 30px;margin:auto}
.edition{outline:none}.edition:first-child:not(:target),.edition:first-child:target+.edition{display:none}
header,.intro,footer,li span{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}
header{border-bottom:1px solid var(--line);padding:20px 0;font-size:19px}
.intro{justify-content:flex-start;margin:28px 0 6px}h1{font-size:clamp(26px,4vw,39px);letter-spacing:-.04em;line-height:1.2}
.intro span{font-size:14px;padding:4px 10px;border-radius:20px;background:var(--mint);color:var(--green);font-weight:650}
a{color:var(--green);text-underline-offset:3px}a:focus-visible{outline:3px solid var(--green);outline-offset:3px}
.switch{font-size:15px;text-decoration:none;border:1px solid var(--green);border-radius:8px;padding:7px 15px}
p{color:var(--muted)}
ul{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px;padding:0;margin:24px 0}
li a{display:block;height:100%;padding:18px 20px 20px;border-radius:15px;border:1px solid var(--line);background:var(--paper);text-decoration:none}
li a:hover,.switch:hover{background:var(--mint);border-color:var(--green)}
li span{font-weight:600;font-size:13px;margin-bottom:5px}
li b{height:9px;width:9px;border:solid currentColor;border-width:2px 2px 0 0;transform:rotate(45deg);margin-right:3px}
fieldset{display:none}
@supports selector(:has(*)){
  fieldset{padding:0;border:0;margin:22px 0 0;display:flex;flex-wrap:wrap;gap:9px}
  legend{position:absolute;clip-path:inset(100%);width:1px;height:1px;overflow:hidden}
  label{position:relative;cursor:pointer}label span{display:block;border-radius:8px;border:1px solid var(--line);font-size:14px;font-weight:600;padding:8px 12px;background:var(--paper)}
  input{position:absolute;width:1px;height:1px;clip-path:inset(50%);margin:0}
  label:hover span{border-color:var(--green)}
  input:focus-visible+span{outline:3px solid var(--green);outline-offset:3px}
  input:checked+span{background:var(--green);color:var(--paper);border-color:var(--green)}
  `+filters+`
}
@media(forced-colors:active){input:checked+span{outline:3px solid Highlight;text-decoration:underline}}
li strong{font-size:20px;letter-spacing:-.025em;color:var(--ink)}
li p{font-size:15px;margin-top:5px}footer{padding:20px 0 35px;border-top:1px solid var(--line);justify-content:flex-start;font-size:14px;gap:18px}
@media(max-width:620px){main{padding-inline:15px}header{padding:14px 0}li a{padding:14px 16px}ul{gap:10px}.intro{margin-top:21px}}
@media print{li{break-inside:avoid}.switch{display:none}}`;
    return '<!doctype html><html lang="'+(zh?"zh-CN":"en")+'"><head><meta charset="utf-8">'+
      '<meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+
      '<link rel="icon" href="data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2040%2040%22%3E%3Crect%20width%3D%2240%22%20height%3D%2240%22%20rx%3D%2210%22%20fill%3D%22%23005750%22%2F%3E%3Cpath%20d%3D%22M10%2011H30M10%2020H26M10%2029H21%22%20stroke%3D%22white%22%20stroke-width%3D%224%22%2F%3E%3C%2Fsvg%3E">'+
      '<title>DamienHarry · '+(zh?'我的离线工具':'My offline tools')+'</title><style>'+style+'</style></head>'+
      '<body><main>'+edition(!zh)+edition(!!zh)+'</main></body></html>';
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
  return {archive,makeFiles,unpackBase64,crc32,landing,demo};
})();
if (typeof module !== "undefined") module.exports = PortableZip;
