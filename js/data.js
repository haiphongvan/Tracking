// Tải dữ liệu JSON và phát hiện bản mới
const Store=(function(){
const KINDS=['target','raw','mcp'];
const D={},seen={},info={};
// Trên github.io đọc file cùng trang; môi trường khác (VSCode, máy khác) đọc từ trang đã xuất bản
const online=location.hostname.endsWith('github.io');
const sources=online?['data/']:[CONFIG.siteDataUrl,'data/'];
async function get(url){
 const r=await fetch(url+(url.includes('?')?'&':'?')+'t='+Date.now(),{cache:'no-store'});
 if(!r.ok)throw new Error('Không tải được '+url+' ('+r.status+')');
 return r.json();
}
function readers(){
 const list=sources.map(base=>({name:base==='data/'&&!online?'file JSON trên máy':'trang web',read:f=>get(base+f)}));
 if(GitHub.token())list.unshift({name:'GitHub',read:f=>GitHub.read(f)}); // có token: thấy bản mới ngay, không chờ trang build
 return list;
}
let busy=null,from='';
async function pull(){
 let error;
 for(const src of readers()){
  try{
   const version=await src.read('version.json');let changed=[];
   const fresh=await Promise.all(KINDS.filter(k=>version[k]&&version[k].updatedAt>(seen[k]||0)).map(async k=>[k,await src.read(k+'.json')]));
   for(const [k,f] of fresh)if(f.updatedAt>(seen[k]||0)){D[k]=f.data;seen[k]=f.updatedAt;info[k]=f.fileName;changed.push(k)}
   from=src.name;return changed;
  }catch(e){error=e}
 }
 throw error;
}
const refresh=()=>busy||(busy=pull().finally(()=>busy=null));
return {D,seen,info,refresh,ready:()=>KINDS.every(k=>D[k]),source:()=>from,
 setLocal:(k,data,name)=>{D[k]=data;info[k]=name},
 published:(k,stamp)=>{seen[k]=Math.max(seen[k]||0,stamp)}};
})();
