/* A fresh XLSX with one values-only sheet. Every value is a literal
 * inline string. No templates, input ZIP parts, links or formulas. MIT. */
"use strict";
const TextBook=((archive,merge)=>{
  const pkg="http://schemas.openxmlformats.org/package/2006/";
  const office="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const mime="application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const limit=12*1024*1024,encoder=new TextEncoder();
  const prolog='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const checkSize=n=>{if(n>limit)throw new merge.MergeError("long");};
  const types=`<Types xmlns="${pkg}content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="${mime}styles+xml"/>
</Types>`;
  const root=`<Relationships xmlns="${pkg}relationships">
<Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
  const links=`<Relationships xmlns="${pkg}relationships">
<Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="${office}/styles" Target="styles.xml"/>
</Relationships>`;
  const book=`<workbook xmlns="${ns}" xmlns:r="${office}">
<bookViews><workbookView activeTab="0"/></bookViews>
<sheets><sheet name="Merged" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const styles=`<styleSheet xmlns="${ns}">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF104F48"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>
<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  // No compression. All six paths below are ASCII constants. No timestamps
  // from the source files or host, even when the inputs are workbooks.
  function pack(entries){
    let total=22;
    const files=entries.map(([path,xml])=>{
      const name=encoder.encode(path),data=encoder.encode(xml);
      total+=30+46+2*name.length+data.length;
      checkSize(total);
      return {name,data,crc:archive.crc(data)};
    });
    const bytes=new Uint8Array(total),view=new DataView(bytes.buffer);
    let at=0;
    function short(n){view.setUint16(at,n,true);at+=2;}
    function word(n){view.setUint32(at,n,true);at+=4;}
    function copy(data){bytes.set(data,at);at+=data.length;}
    function info(file){
      short(20);short(0);short(0);short(0);short(33); // 1980-01-01
      word(file.crc);word(file.data.length);word(file.data.length);
      short(file.name.length);short(0);
    }
    for(const f of files){
      f.offset=at;
      word(0x04034b50);info(f);copy(f.name);copy(f.data);
    }
    const start=at;
    for(const f of files){
      word(0x02014b50);short(20);info(f);
      short(0);short(0);short(0);word(0);word(f.offset);copy(f.name);
    }
    const size=at-start;
    word(0x06054b50);short(0);short(0);short(files.length);short(files.length);
    word(size);word(start);short(0);
    if(at!==total)throw Error("Unexpected ZIP size.");
    return bytes;
  }

  function column(index){
    let out="";
    for(let n=index+1;n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;
    return out;
  }
  function escapeText(v){
    // Readers disagree on _xHHHH_ and ST_Xstring escape handling. Don't
    // silently turn a literal identifier into a character (or vice versa).
    if(v.length>32767||/[\0-\x08\x0b-\x1f\ufffe\uffff\ud800-\udfff]|_x[\da-f]{4}_/iu.test(v)||
      (v.match(/\n/g)||[]).length>253)throw new merge.MergeError("text");
    return v.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  }
  function write({header,rows}){
    const names=header.map((_,j)=>column(j)),width=header.map(()=>14);
    let size=0;
    const records=[header,...rows].map((row,i)=>{
      const tag=i===0?' ht="24" customHeight="1"':"";
      const cells=row.map((value,j)=>{
        if(value==="")return "";
        width[j]=Math.max(width[j],Math.min(45,value.length+4));
        return `<c r="${names[j]}${i+1}" t="inlineStr" s="${i?2:1}"><is><t xml:space="preserve">${escapeText(value)}</t></is></c>`;
      }).join("");
      const text=`<row r="${i+1}"${tag}>${cells}</row>`;
      checkSize(size+=text.length);
      return text;
    });
    const range="A1:"+names.at(-1)+(rows.length+1);
    const cols=width.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("");
    const sheet=`<worksheet xmlns="${ns}"><dimension ref="${range}"/>
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${cols}</cols><sheetData>${records.join("")}</sheetData>
<autoFilter ref="${range}"/></worksheet>`;
    return pack([["[Content_Types].xml",types],["_rels/.rels",root],["xl/workbook.xml",book],
      ["xl/_rels/workbook.xml.rels",links],["xl/styles.xml",styles],["xl/worksheets/sheet1.xml",sheet]]
      .map(([name,xml])=>[name,prolog+xml]));
  }
  return Object.freeze({write});
})(typeof module!=="undefined"&&module.exports?require("./archive.js"):SheetArchive,
   typeof module!=="undefined"&&module.exports?require("./merge.js"):RowMerge);
if(typeof module!=="undefined"&&module.exports)module.exports=TextBook;
