"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const vm=require("node:vm");
const code=readFileSync(join(__dirname,"index.html"),"utf8").split("<script>")[1].split("</script>")[0];
new vm.Script(code);
const {tieLine,format}=vm.runInNewContext(
  code.slice(0,code.indexOf("const fields="))+"\n({tieLine,format})"
);
const near=(x,y,eps=1e-11)=>assert.ok(Math.abs(x-y)<=eps,"expected "+x+" ≈ "+y);
test("worked case shows both limiting readings and exact nominal balance",()=>{
  const r=tieLine(10,40,70,1,2,1,100);
  near(r.alphaMass,50);near(r.betaMass,50);near(r.reconstructed,40);
  near(r.dbeta_dC0,1/60);
  near(r.betaBounds[0],.45);near(r.betaBounds[1],.55);
  assert.deepEqual(JSON.parse(JSON.stringify(r.betaLimits[0])),{left:11,bulk:38,right:71,beta:.45,alpha:.55});
  near(r.alphaMassBounds[0],45);near(r.alphaMassBounds[1],55);
});
test("endpoint fractions, narrow spans and out-of-domain readings",()=>{
  near(tieLine(0,0,100,0,0,0,3).beta,0);
  near(tieLine(0,100,100,0,0,0,3).alpha,0);
  near(tieLine(40,40.0001,40.0002,0,0,0,1).beta,.5,1e-8);
  assert.match(format(1e-12),/e-12$/);
  for(const values of [[0,40,100,1,0,0,1],[1,1,1,0,0,0,1],[0,.5,1,0,.6,0,1],[0,1,2,0,0,0,0],
    [0,1,2,0,0,-1,1],[0,0,1e-320,0,0,0,1],[NaN,1,2,0,0,0,1],[1,5,12,0,0,0,Infinity]])
    assert.throws(()=>tieLine(...values));
});
test("500 independent boxes retain mass and bound intermediate measurements",()=>{
  let seed=702;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  for(let n=0;n<500;n++){
    const a=5+rand()*15,b=80+rand()*15,c=35+rand()*30;
    const da=rand()*4,db=rand()*4,dc=rand()*3,m=rand()*1000+1;
    const r=tieLine(a,c,b,da,dc,db,m);
    near(r.alpha+r.beta,1);near(r.alphaMass+r.betaMass,m);near(r.reconstructed,c);
    for(const [i,row] of r.betaLimits.entries()){
      near(row.beta,r.betaBounds[i]);
      near(row.alpha*row.left+row.beta*row.right,row.bulk);
    }
    for(let i=0;i<15;i++){
      const l=a+(rand()*2-1)*da,x=c+(rand()*2-1)*dc,h=b+(rand()*2-1)*db;
      const alpha=m*(h-x)/(h-l),beta=m-alpha;
      assert.ok(alpha>=r.alphaMassBounds[0]-1e-10&&alpha<=r.alphaMassBounds[1]+1e-10);
      assert.ok(beta>=r.betaMassBounds[0]-1e-10&&beta<=r.betaMassBounds[1]+1e-10);
    }
    const h=1e-5;
    for(const [i,key] of ["dbeta_dCa","dbeta_dC0","dbeta_dCb"].entries()){
      const f=delta=>{
        const v=[a,c,b];v[i]+=delta;
        return (v[1]-v[0])/(v[2]-v[0]);
      };
      near(r[key],(f(h)-f(-h))/(2*h),1e-9);
    }
  }
});
