// Đọc / ghi dữ liệu JSON trong repo qua GitHub API (cần token)
const GitHub=(function(){
const KEY='hpv-tracking:token',base=`https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}`;
let mem='';
const token=()=>{try{return localStorage.getItem(KEY)||mem}catch(e){return mem}};
function setToken(t){mem=t;try{t?localStorage.setItem(KEY,t):localStorage.removeItem(KEY)}catch(e){}}
async function api(path,opt={}){
 const r=await fetch(base+path,{cache:'no-store',...opt,headers:{Authorization:'Bearer '+token(),Accept:opt.accept||'application/vnd.github+json',...(opt.body?{'Content-Type':'application/json'}:{})}});
 if(!r.ok){
  const why={401:'Token sai hoặc đã hết hạn.',403:'Token không đủ quyền hoặc đã vượt giới hạn gọi API.',404:'Không tìm thấy repo/file, hoặc token chưa được cấp quyền cho repo này.'}[r.status];
  let detail='';try{detail=(await r.json()).message||''}catch(x){}
  const msg=/not accessible by/i.test(detail)?'Token chưa có quyền ghi. Hãy cấp Contents: Read and write cho repo '+CONFIG.repo+'.':why||'GitHub trả về lỗi '+r.status+'.';
  const e=new Error(msg+(detail?' (GitHub: '+detail+')':''));e.status=r.status;throw e;
 }
 return r.json();
}
const read=(file,ref=CONFIG.branch)=>api(`/contents/data/${file}?ref=${ref}`,{accept:'application/vnd.github.raw+json'});
async function check(){
 await api('');
 // Thử ghi thật một blob rỗng (không tạo commit): chỉ thành công khi token có quyền Contents: Read and write
 await api('/git/blobs',{method:'POST',body:JSON.stringify({content:'',encoding:'utf-8'})});
}
// Ghi data/<kind>.json và data/version.json trong cùng một commit
async function publish(kind,fileName,data){
 for(let attempt=1;;attempt++){
  const head=(await api(`/git/ref/heads/${CONFIG.branch}`)).object.sha;
  const tree=(await api(`/git/commits/${head}`)).tree.sha;
  let version={};
  try{version=await read('version.json',head)}catch(e){if(e.status!==404)throw e}
  const updatedAt=Math.max(Date.now(),((version[kind]||{}).updatedAt||0)+1);
  version[kind]={updatedAt,fileName};
  const entry=(name,obj)=>({path:'data/'+name,mode:'100644',type:'blob',content:JSON.stringify(obj)});
  const nt=await api('/git/trees',{method:'POST',body:JSON.stringify({base_tree:tree,tree:[entry(kind+'.json',{updatedAt,fileName,data}),entry('version.json',version)]})});
  const commit=await api('/git/commits',{method:'POST',body:JSON.stringify({message:`Cập nhật dữ liệu ${kind}: ${fileName}`,tree:nt.sha,parents:[head]})});
  try{await api(`/git/refs/heads/${CONFIG.branch}`,{method:'PATCH',body:JSON.stringify({sha:commit.sha,force:false})});return updatedAt}
  catch(e){if(e.status!==422||attempt>=3)throw e} // có người vừa ghi trước: làm lại trên bản mới nhất
 }
}
return {token,setToken,check,read,publish};
})();
