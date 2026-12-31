// Simulates students answering Checkpoint 1 (career quiz up to k_cp1) to tune the early-stop rule in index.html.
// Run: python3 -m http.server 8765 &   then   node tools/sim-cp1.mjs <C|B> <students> <focus 0..1> <full|stop>
// Prints one JSON array: per student, the leader and its lead after each screen. See research/cp1-stop.md.
let chromium;try{({chromium}=await import("playwright"))}catch{({chromium}=(await import("/opt/node22/lib/node_modules/playwright/index.js")).default)}
const [J,N,FOCUS,MODE]=[process.argv[2]||"C",+(process.argv[3]||200),+(process.argv[4]||0.8),process.argv[5]||"full"];
const b=await chromium.launch();const p=await b.newPage();await p.route('**/sw.js',r=>r.abort());await p.route('**/supabase.min.js',r=>r.fulfill({contentType:'text/javascript',body:'window.supabase={createClient:()=>({auth:{getSession:()=>Promise.resolve({data:{session:null}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}})}'}));
await p.goto("http://localhost:8765/#home");await p.waitForTimeout(1500);await p.evaluate(()=>cdbLoad());await p.waitForFunction(()=>typeof CDB!=="undefined"&&CDB&&CDB.fields,null,{timeout:30000});
const out=await p.evaluate(([J,N,FOCUS,MODE])=>{
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const fam=id=>(CDB.fields[id]||{}).family||"?";
  const H=cdbHave();
  const rank=a=>careerResult(flatPairs(a),99).filter(x=>!H||H.has(x.d.id));
  const famRank=L=>{const m={};L.forEach(x=>{const f=fam(x.d.id);if(m[f]==null||x.pct>m[f])m[f]=x.pct});return Object.entries(m).sort((x,y)=>y[1]-x[1])};
  const score=(a,goal)=>{const L=rank(a);if(J==="C"){const fr=famRank(L);return (fr.find(x=>x[0]===goal)||[0,0])[1]-(fr[0][0]===goal?(fr[1]||[0,0])[1]:fr[0][1])}const t=L.find(x=>x.d.id===goal);return (t?t.pct:0)-Math.max(...L.filter(x=>x.d.id!==goal).map(x=>x.pct))};
  const pick=(a,cands,apply,goal)=>{if(rnd()>FOCUS)return cands[Math.floor(rnd()*cands.length)];let best=null,bs=-1e9;for(const c of cands){const b2=JSON.parse(JSON.stringify(a));apply(b2,c);const s=score(b2,goal);if(s>bs){bs=s;best=c}}return best};
  const ids=["k_self","k_env","k_strong","k_energy","k_days","rate1","rate2","rate3","k_want","k_expo","k_dream","k_vs1","k_vs2"];
  const fams=[...new Set(Object.values(CDB.fields).map(f=>f.family))];
  const res=[];
  for(let n=0;n<N;n++){seed=n*7919+13;
    let a={_j:J,c_track:"job",c_resfile:"none",c_lishot:"none"},goal;
    if(J==="C"){goal=fams[Math.floor(rnd()*fams.length)]}
    else{const F=CDB.families[Math.floor(rnd()*CDB.families.length)];a._area=F.id;a._areaF=famFields(F.id);a._areaN=F.name;const fs=a._areaF.filter(x=>!H||H.has(x));goal=fs[Math.floor(rnd()*fs.length)]}
    const trace=[];
    for(const id of ids){const q=QUIZ.career.qs.find(x=>x.id===id);const W=MODE==="full"?(q.when0||q.when):q.when;if(W&&!W(a))continue;
      if(q.kind==="rate"){const T=taskList(q,a);a[q.id]={};for(const t of T){a[q.id][t]=pick(a,["love","maybe","no"],(b2,c)=>{b2[q.id]=Object.assign({},a[q.id],{[t]:c})},goal)}}
      else for(const x of partsOf(q,a)){
        if(x.kind==="text"){a[x.id]=x.id==="c_kgood"?"Organizing people":"";continue}
        if(x.kind==="pairs"){a[x.id]={};for(const [pk,a1,,b1] of x.pairs){a[x.id][pk]=pick(a,[a1,b1],(b2,c)=>{b2[x.id]=Object.assign({},a[x.id],{[pk]:c})},goal)}continue}
        const O=(typeof x.opts==="function"?x.opts(a):x.opts||[]).map(o=>o.v);if(!O.length)continue;
        if(x.kind==="many"){const k=x.max||2;const ch=[];for(let i=0;i<k;i++){const c=pick(a,O.filter(o=>!ch.includes(o)),(b2,c)=>{b2[x.id]=[...ch,c]},goal);if(c==null)break;ch.push(c)}a[x.id]=ch}
        else a[x.id]=pick(a,O,(b2,c)=>{b2[x.id]=c},goal)}
      const L=rank(a),fr=famRank(L);if(MODE!=='full'||1)trace.push({id,fam:fr[0][0],fgap:fr[0][1]-(fr[1]||[0,0])[1],top:L[0].d.id,gap:L[0].pct-(L[1]?L[1].pct:0),tp:L[0].pct})}
    res.push({goal,trace})}
  return res},[J,N,FOCUS,MODE]);
console.log(JSON.stringify(out));await b.close();
