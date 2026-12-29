"use strict";
// Tiny fixture writer. Values and XML are invented, and never read from user files.
const {crc32,deflateRawSync}=require("node:zlib");
const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pkg="http://schemas.openxmlformats.org/package/2006/";
const part="xl/worksheets/sheet1.xml";

function pack(parts,method=8) {
  const local=[],directory=[];
  let pos=0,length=0;
  for(const [name,text] of Object.entries(parts)){
    const label=Buffer.from(name),data=Buffer.from(text),compressed=method===8?deflateRawSync(data):data;
    const h=Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50);
    h.writeUInt16LE(20,4);h.writeUInt16LE(method,8);
    h.writeUInt32LE(crc32(data),14);
    h.writeUInt32LE(compressed.length,18);h.writeUInt32LE(data.length,22);
    h.writeUInt16LE(label.length,26);
    const d=Buffer.alloc(46);
    d.writeUInt32LE(0x02014b50);d.writeUInt16LE(20,4);
    h.copy(d,6,4,30);d.writeUInt32LE(pos,42);
    local.push(h,label,compressed);directory.push(d,label);
    pos+=h.length+label.length+compressed.length;
    length+=d.length+label.length;
  }
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(directory.length/2,8);end.writeUInt16LE(directory.length/2,10);
  end.writeUInt32LE(length,12);end.writeUInt32LE(pos,16);
  return Buffer.concat([...local,...directory,end]);
}
function parts(rows,extra=""){
  return {
    "[Content_Types].xml":'<Types xmlns="'+pkg+'content-types"><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>',
    "_rels/.rels":'<Relationships xmlns="'+pkg+'relationships"><Relationship Id="r1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml":'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><workbookPr/><sheets><sheet name="表 1" sheetId="1" r:id="s1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":'<Relationships xmlns="'+pkg+'relationships"><Relationship Id="s1" Type="'+rel+'/worksheet" Target="/'+part+'"/></Relationships>',
    [part]:'<worksheet xmlns="'+ns+'"><sheetData>'+rows+'</sheetData>'+extra+'</worksheet>'
  };
}
const inline=(value,at="")=>'<c '+(at?'r="'+at+'" ':'')+'t="inlineStr"><is><t>'+value+'</t></is></c>';
const header='<row>'+inline("id")+inline("value")+'</row>';
const row=(cell,attrs="")=>'<row '+attrs+'>'+inline("01")+cell+'</row>';
module.exports={pack,parts,inline,header,row,part};
