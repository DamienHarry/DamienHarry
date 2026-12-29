"use strict";
const Report = (function(core) {
  // Analyze a freshly validated value for every export. Never copy raw HAR
  // objects, DOM, arbitrary labels, filenames or HTML into the snapshot.
  const colors=["#8493ad","#d6699e","#8459cc","#41979f","#c57819","#097fa8","#b2b9c6"];
  const labels=["Queue","DNS","Connect","Send","Wait","Receive","Other"];
  const zhLabels=["排队","DNS","连接","发送","等待","接收","其他"];
  const types=["文档","脚本","样式","图片","字体","数据","媒体","其他"];
  const kind=(r,zh)=>zh?types[core.KINDS.indexOf(r.kind)]:r.kind;
  const site=r=>r.site?"S"+r.site:"—";
  const status=r=>r.family?r.family+"xx":"—";
  function markdown(input,zh=false) {
    const c=core.totals(input);
    const pick=(a,b)=>zh?b:a;
    return [
      "## HAR Silhouette","",
      pick("| Requests | Span | Peak in flight | HTTP 4xx / 5xx | p95 wait |",
           "| 请求数 | 总跨度 | 并发峰值 | HTTP 4xx / 5xx | 等待 p95 |"),
      "| ---: | ---: | ---: | ---: | ---: |",
      "| "+[c.requests,c.span+" ms",c.peak,c.errors,c.p95Wait===null?"—":c.p95Wait+" ms"].join(" | ")+" |","",
      pick("Network occupancy was "+c.alone+" ms solo, "+c.overlap+" ms concurrent and "+c.idle+" ms idle.",
           "单请求占用 "+c.alone+" ms，多请求并行 "+c.overlap+" ms，空闲 "+c.idle+" ms。"),
      pick(c.measuredWaits+" measured waits, "+c.unknownStatus+" unknown statuses, "+c.partial+" partial timings, "+
           c.inconsistent+" inconsistent timings and "+c.skipped+" skipped records.",
           "可用等待时间 "+c.measuredWaits+" 条，状态未知 "+c.unknownStatus+" 条，计时不全 "+c.partial+
           " 条，计时不一致 "+c.inconsistent+" 条，跳过 "+c.skipped+" 条。"),
      pick("These intervals describe this capture. They do not establish a critical path.",
           "区间只描述这份记录中的并发情况，不能据此确定页面关键路径。"),""
    ].join("\n");
  }
  function html(input,zh=false) {
    const {counts:c,rows,longestGap:g}=core.analyze(input);
    const pick=(a,b)=>zh?b:a;
    const pct=x=>(100*x/(c.span||1)).toFixed(6)+"%";
    const stat=(key,value)=>"<div><span>"+key+"</span><strong>"+value+"</strong></div>";
    const ms=n=>n===null?"—":n+" ms";
    // Keep static files usable in a mail preview. Select by duration, then
    // restore chronological order. Counts still cover the entire capture.
    const selected=rows.length>300?rows.slice().sort((a,b)=>b.duration-a.duration||a.no-b.no)
      .slice(0,300).sort((a,b)=>a.at-b.at||a.no-b.no):rows;
    const table=selected.map(r=>{
      let at=r.at;
      const strips=r.parts.map((v,i)=>{
        const left=at;at+=v;
        return v?'<b style="left:'+pct(left)+';width:'+pct(v)+';background:'+colors[i]+'"></b>':"";
      }).join("");
      return "<tr><th>#"+r.no+"</th><td>"+kind(r,zh)+" · "+site(r)+"</td><td>"+status(r)+
        '</td><td class="wide"><div class="bar">'+strips+"</div></td><td>"+r.at+"</td><td>"+r.duration+
        "</td><td>"+(r.waitKnown?r.parts[4]:"—")+"</td><td>"+r.solo+"</td></tr>";
    }).join("");
    const keys=zh?zhLabels:labels;
    const legend=keys.map((s,i)=>'<span><i style="background:'+colors[i]+'"></i>'+s+"</span>").join("");
    return [
      '<!doctype html><html lang="'+pick("en","zh-CN")+'"><head><meta charset="utf-8">',
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">',
      '<meta name="viewport" content="width=device-width,initial-scale=1"><title>HAR Silhouette</title>',
      '<style>*{box-sizing:border-box}body{margin:0;color:#1c2939;background:#f5f7fa;font:15px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}main{max-width:1150px;margin:auto;padding:30px 20px}h1{letter-spacing:-.045em;margin:0}p{color:#48596b}.stats,.legend{display:flex;flex-wrap:wrap;gap:15px;margin:14px 0}.stats div{background:#fff;padding:15px;border:1px solid #d4dbe5;flex:1 1 150px;border-radius:10px}.stats strong{display:block;font-size:23px}.legend{font-size:13px}i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}.wrap{overflow:auto;border:1px solid #d4dbe5;background:white;border-radius:10px}table{border-collapse:collapse;width:100%;font-size:13px;white-space:nowrap}td,th{padding:9px 10px;text-align:right;border-bottom:1px solid #e2e6ea}td:nth-child(2),th:nth-child(2){text-align:left}.wide{width:52%;min-width:220px;text-align:center}.bar{background:#f5f6fa;height:12px;position:relative}.bar b{position:absolute;top:0;bottom:0}.foot{font-size:13px}tr{break-inside:avoid}thead{background:#e9eef6}@media print{body{background:white;print-color-adjust:exact}main{padding:0}.wrap{overflow:visible}.wide{min-width:80px}td,th{font-size:10px;padding:6px 3px}}</style></head><body><main>',
      "<h1>HAR Silhouette</h1><p>"+pick("Relative request timings · All times in milliseconds · Origins grouped by temporary labels",
                                      "相对请求时序 · 时间单位为毫秒 · 站点采用本次临时编号")+"</p>",
      '<div class="stats">'+stat(pick("Requests","请求数"),c.requests)+stat(pick("Span","跨度"),ms(c.span))+
        stat(pick("Peak in flight","并发峰值"),c.peak)+stat(pick("p95 wait","等待 p95"),ms(c.p95Wait))+
        stat("HTTP 4xx / 5xx",c.errors)+"</div>",
      "<p>"+pick("Solo","单请求")+" "+ms(c.alone)+" · "+pick("Parallel","并发")+" "+ms(c.overlap)+" · "+pick("Idle","空闲")+" "+ms(c.idle)+
        (g?" · "+pick("Longest idle interval","最长空闲区间")+" "+g.at+"–"+(g.at+g.duration)+" ms":"")+"</p>",
      '<div class="legend">'+legend+"</div>",
      rows.length>300?"<p>"+pick("Showing the 300 longest requests in start order. Counts cover all valid requests.",
                                 "按开始时间排列耗时最长的 300 个请求。汇总包含全部有效请求。")+"</p>":"",
      '<div class="wrap"><table><thead><tr><th>ID</th><th>'+pick("Resource","资源")+'</th><th>HTTP</th><th class="wide">0 – '+ms(c.span)+
        "</th><th>"+pick("Start","开始")+"</th><th>"+pick("Total","耗时")+"</th><th>"+pick("Wait","等待")+"</th><th>"+
        pick("Solo","独占")+"</th></tr></thead><tbody>"+table+"</tbody></table></div>",
      '<p class="foot">'+markdown(input,zh).trim().split("\n").slice(-2).join(" ")+"</p>",
      '<p class="foot">'+pick("No raw URLs, headers, payloads or wall-clock timestamps. Request patterns may still identify a service.",
        "不包含网址、请求头、内容或绝对时间戳。请求模式仍可能暴露服务特征。")+"</p></main></body></html>"
    ].join("\n")+"\n";
  }
  function changes(baseline,current,zh=false) {
    const comparison=core.compare(baseline,current);
    const {baseline:b,current:c}=comparison;
    const pick=(a,b)=>zh?b:a;
    const cell=(v,delta=false)=>v===null?"—":(delta&&v>0?"+":"")+v;
    const row=values=>"| "+values.join(" | ")+" |";
    const metric=(title,k,obj=comparison)=>row([title,cell(obj.baseline[k]),cell(obj.current[k]),cell(obj.delta[k],true)]);
    const heading=title=>[row([title,pick("Baseline","基准"),pick("Current","本次"),pick("Change","变化")]),
      "| --- | ---: | ---: | ---: |"];
    const lines=["## HAR Silhouette · "+pick("Capture comparison","两次记录对比"),"",
      ...heading(pick("Elapsed time (ms)","经过时间（毫秒）")),
      metric(pick("Total span","记录跨度"),"span"),metric(pick("Idle","空闲"),"idle"),
      metric(pick("Solo wait","单请求等待"),"soloWait"),
      metric(pick("Other solo time","单请求其他阶段"),"soloOther"),
      metric(pick("Solo with uncertain phases","单请求计时不全"),"soloUncertain"),
      metric(pick("Parallel","并行"),"overlap"),"",
      pick("The five intervals partition the span. Solo wait counts response waiting with exactly one active request and complete timing.",
           "跨度分成五类，互不重复。单请求等待仅统计唯一活动请求计时完整且处在等待响应阶段的时间。"),"",
      ...heading(pick("Capture metrics","记录指标")),
      metric(pick("Requests","请求数"),"requests"),metric(pick("Peak in flight","并发峰值"),"peak"),
      metric(pick("p95 wait (ms)","等待 p95（毫秒）"),"p95Wait"),
      metric(pick("Measured waits","有等待记录"),"measuredWaits"),
      metric("HTTP 4xx","4xx",comparison.status),metric("HTTP 5xx","5xx",comparison.status),
      metric(pick("Unknown HTTP status","HTTP 状态未知"),"unknownStatus"),
      metric(pick("Partial timings","计时不全"),"partial"),
      metric(pick("Inconsistent timings","计时矛盾"),"inconsistent"),
      metric(pick("Skipped","跳过"),"skipped"),"",
      pick("| Resource | Waits / requests before | Waits / requests now | p95 before (ms) | p95 now (ms) | Change (ms) |",
           "| 资源 | 基准等待样本 / 请求 | 本次等待样本 / 请求 | 基准 p95（毫秒） | 本次 p95（毫秒） | 变化（毫秒） |"),
      "| --- | ---: | ---: | ---: | ---: | ---: |"];
    for(const r of comparison.resources){
      const a=r.baseline,z=r.current;
      if(!a.requests&&!z.requests)continue;
      lines.push(row([kind(r,zh),a.measuredWaits+"/"+a.requests,z.measuredWaits+"/"+z.requests,
        cell(a.p95Wait),cell(z.p95Wait),cell(r.delta.p95Wait,true)]));
    }
    lines.push("",pick("Change = current − baseline. A dash means unavailable. The p95 uses measured waits only.",
                       "变化为本次减去基准。横线表示无数据。等待 p95 只使用有记录的样本。"));
    if([b,c].some(x=>x.skipped||x.partial||x.inconsistent||x.unknownStatus))
      lines.push("",pick("**Incomplete coverage.** Check missing measurements before interpreting changes.",
                         "**数据覆盖不全。** 解读变化前请核对缺失项。"));
    if(comparison.resources.some(x=>x.delta.requests!==0))
      lines.push("",pick("**The resource mix changed.** Review the request counts for each type.",
                         "**各类资源的请求数有变化。** 请逐类核对数量。"));
    lines.push("",pick("These are whole captures. No requests or origins are matched. A difference does not establish a cause. Counts and timing patterns may identify a service.",
                       "按整份记录比较，未匹配具体请求或站点。差值不能确定原因。计数和时序仍可能透露服务特征。"),"");
    return lines.join("\n");
  }
  return Object.freeze({html,markdown,changes,kind,status,site});
})(typeof module!=="undefined"&&module.exports?require("./core.js"):Silhouette);
if(typeof module!=="undefined"&&module.exports)module.exports=Report;
