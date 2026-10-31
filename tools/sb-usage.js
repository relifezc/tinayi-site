const https=require('https');
const PAT='sbp_fc5719b99e8df9dcb2eb0722c029cac796d9d2c7';
const REF='rslmvoocyvaufddstijy';
function get(path){return new Promise(r=>{https.get({hostname:'api.supabase.com',path,headers:{Authorization:`Bearer ${PAT}`}},res=>{let d='';res.on('data',c=>d+=c);res.on('end',()=>r({s:res.statusCode,b:d}));}).on('error',e=>r({s:0,b:String(e)}));});}
(async()=>{
  for(const p of [`/v1/projects/${REF}`,`/v1/projects/${REF}/usage`,`/v1/organizations`]){
    const r=await get(p); console.log('==',p,r.s); console.log(r.b.slice(0,1200));
  }
})();
