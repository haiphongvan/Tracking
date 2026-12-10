// Đọc và chuẩn hoá 3 loại file (dùng chung cho dữ liệu nhúng sẵn và nút Import)
const Core=(function(){
const norm=s=>String(s==null?'':s).normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
const txt=v=>String(v==null?'':v).normalize('NFC').trim();
const num=v=>typeof v==='number'?v:(parseFloat(String(v==null?'':v).replace(/,/g,''))||0);
const SPEC={
 target:{label:'Turnover target',cols:['MONTH','SS','POS_CODE','SM NAME','SUB DIV','TARGET SO']},
 raw:{label:'RPT061',opt:['Đã đóng đơn'],cols:['Tên vị trí công việc','Tên NVBH','Đội bán hàng','Mã đơn hàng','Tình trạng đơn hàng','Ngày tạo đơn hàng','Mã CH','Sub Division','Thành tiền trước CK','Giá trị sau CK']},
 mcp:{label:'RPT145',cols:['TUYẾN BH','TÊN NVBH','MÃ KH','LOẠI KH']}
};
function table(XLSX,wb,kind){
 const sp=SPEC[kind],need=sp.cols.map(norm);let best=null;
 for(const n of wb.SheetNames){
  const rows=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:null});
  for(let i=0;i<Math.min(rows.length,15);i++){
   const h=(rows[i]||[]).map(norm),miss=need.filter(c=>!h.includes(c));
   if(!miss.length){const ix=need.concat((sp.opt||[]).map(norm)).map(c=>h.indexOf(c));return rows.slice(i+1).filter(r=>r&&r.length).map(r=>ix.map(j=>j<0?null:r[j]))}
   if(!best||miss.length<best.length)best=miss;
  }
 }
 const names=(best||need).map(m=>sp.cols[need.indexOf(m)]);
 throw new Error('Không đúng file '+sp.label+'. Thiếu cột: '+names.join(', '));
}
function day(v){
 if(typeof v==='number'){const d=new Date(Math.round((v-25569)*864e5));return d.toISOString().slice(0,10)}
 const m=String(v||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
 if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
 const k=String(v||'').match(/^\d{4}-\d\d-\d\d/);return k?k[0]:'';
}
function parse(XLSX,wb,kind){
 const t=table(XLSX,wb,kind);
 if(kind==='target'){
  const g=new Map(),months={};
  for(const [mo,ss,code,name,sub,v] of t){
   const m=txt(mo).match(/^(\d{1,2})\/(\d{4})$/);if(!m||!txt(code)||!txt(ss))continue;
   months[txt(mo)]=(months[txt(mo)]||0)+1;
   const k=[txt(mo),txt(ss),txt(code),txt(name),txt(sub)].join('\t');g.set(k,(g.get(k)||0)+num(v));
  }
  const month=Object.keys(months).sort((a,b)=>months[b]-months[a])[0];
  if(!month)throw new Error('File Turnover target không có dòng dữ liệu hợp lệ.');
  const rows=[];for(const [k,v] of g){const p=k.split('\t');if(p[0]===month)rows.push([p[1],p[2],p[3],p[4],v])}
  return {month,rows};
 }
 if(kind==='raw'){
  const g=new Map();
  for(const [code,name,team,order,status,date,outlet,sub,before,after,closed] of t){
   const d=day(date);if(!txt(code)||!d)continue;
   const k=[d,txt(code),txt(name),txt(team),txt(order),txt(status),txt(outlet),txt(sub),day(closed)].join('\t');
   const a=g.get(k)||[0,0];a[0]+=num(before);a[1]+=num(after);g.set(k,a);
  }
  if(!g.size)throw new Error('File RPT061 không có dòng đơn hàng nào.');
  // cột 0-7 như cũ, 8 = trước CK, 9 = sau CK, 10 = ngày Đã đóng đơn (rỗng nếu chưa đóng)
  return {rows:[...g].map(([k,a])=>{const p=k.split('\t'),c=p.pop();return p.concat(a.map(x=>Math.round(x*100)/100),[c])})};
 }
 const g=new Map();
 for(const [code,name,kh,type] of t){
  if(!txt(code)||!txt(kh))continue;
  g.set(txt(code)+'\t'+txt(kh),[txt(code),txt(name),txt(kh),norm(type).replace(/\s/g,'')]);
 }
 if(!g.size)throw new Error('File RPT145 không có khách hàng nào.');
 return {rows:[...g.values()]};
}
// Hạn đóng đơn: tạo đơn + 2 ngày; đơn tạo thứ 6 thì hạn là thứ 2, thứ 7 hoặc Chủ nhật thì hạn là thứ 3 tuần kế tiếp
function deadline(d){
 const t=new Date(d+'T00:00:00Z'),w=t.getUTCDay();
 t.setUTCDate(t.getUTCDate()+(w===6||w===5?3:2));
 return t.toISOString().slice(0,10);
}
function workdays(month,upto){
 const [m,y]=month.split('/').map(Number),last=new Date(y,m,0).getDate();let n=0;
 for(let d=1;d<=Math.min(upto||last,last);d++)if(new Date(y,m-1,d).getDay()!==0)n++;
 return n;
}
const SUBS=['Refreshment Drinks','Seasoning','Convenience Foods','Processed Meats','Home Care','Coffee','Nutrition','Beer'];
function compute(D,opt){
 const month=D.target.month,[mm,yy]=month.split('/'),pre=yy+'-'+mm.padStart(2,'0');
 const subs=SUBS.slice();
 for(const r of D.target.rows)if(r[3]&&!subs.some(s=>norm(s)===norm(r[3])))subs.push(r[3]);
 const si=new Map(subs.map((s,i)=>[norm(s),i]));
 const fs=opt.sub; // '' = tất cả
 const blank=()=>({okV:0,okO:new Set(),lateO:new Set(),ct:0,thn:0,thcd:0,orders:new Set(),vpoSum:0,sub:subs.map(()=>0),subT:subs.map(()=>0),vip:{VIP3:[new Set(),new Set()],VIP5:[new Set(),new Set()],VIPSI:[new Set(),new Set()]}});
 const reps=new Map();
 const skip=t=>!opt.smvl&&/SMVL/i.test(t);
 for(const [ss,code,name,sub,v] of D.target.rows){
  if(skip(code))continue;
  let r=reps.get(code);if(!r){r=blank();Object.assign(r,{code,name,ss});reps.set(code,r)}
  const i=si.get(norm(sub));if(i!=null)r.subT[i]+=v;
  if(!fs||norm(sub)===norm(fs))r.ct+=v;
 }
 const inMonth=D.raw.rows.filter(x=>x[0].startsWith(pre));
 // NVBH có trong RPT061 hoặc RPT145 nhưng không có trong Turnover target
 const extra=(code,name,team)=>{if(skip(code+team)||reps.has(code))return;const r=blank();Object.assign(r,{code,name,team,ss:'',noTarget:true});reps.set(code,r)};
 for(const x of D.raw.rows)if(x[0].startsWith(pre))extra(x[1],x[2],x[3]);
 const route=c=>c.replace(/\.[^.]*$/,''),teamOf=new Map(D.raw.rows.map(x=>[route(x[1]),x[3]]));
 for(const [code,name] of D.mcp.rows)extra(code,name,teamOf.get(route(code))||'');
 const used=inMonth.filter(x=>!skip(x[3]+x[1])&&!opt.excluded.has(x[5]));
 const last=used.reduce((a,x)=>x[0]>a?x[0]:a,'');
 const bought=new Map(),hasClose=used.some(x=>x[10]);
 for(const x of used){
  const [d,code,name,team,order,status,outlet,sub]=x,v=opt.basis==='before'?x[8]:x[9];
  const r=reps.get(code);
  if(!r)continue;
  const i=si.get(norm(sub));if(i!=null)r.sub[i]+=v;
  if(fs&&norm(sub)!==norm(fs))continue;
  r.thcd+=v;if(d===last)r.thn+=v;
  if(v>0&&hasClose&&norm(team)==='MIX_LE'){const c=x[10],dl=deadline(d);if(c){if(c<=dl){r.okV+=v;r.okO.add(order)}else r.lateO.add(order)}}
  if(v>0){r.orders.add(order);let b=bought.get(code);if(!b)bought.set(code,b=new Set());b.add(outlet)}
 }
 for(const [code,,kh,type] of D.mcp.rows){
  const r=reps.get(code);if(!r||!r.vip[type])continue;
  r.vip[type][1].add(code+'|'+kh);if(bought.get(code)&&bought.get(code).has(kh))r.vip[type][0].add(code+'|'+kh);
 }
 function sum(list){
  const s=blank();
  for(const r of list){s.okV+=r.okV;r.okO.forEach(o=>s.okO.add(o));r.lateO.forEach(o=>s.lateO.add(o));s.ct+=r.ct;s.thn+=r.thn;s.thcd+=r.thcd;r.orders.forEach(o=>s.orders.add(o));
   r.sub.forEach((v,i)=>{s.sub[i]+=v;s.subT[i]+=r.subT[i]});
   for(const k in s.vip)for(const j of[0,1])r.vip[k][j].forEach(o=>s.vip[k][j].add(o));}
  return s;
 }
 const gm=new Map();
 for(const r of reps.values()){const k=r.noTarget?'~'+r.team:r.ss;let a=gm.get(k);if(!a)gm.set(k,a=[]);a.push(r)}
 const groups=[...gm].map(([ss,list])=>{const no=ss[0]==='~',p=ss.indexOf('-');return{ss,noTarget:no,id:no?(ss.slice(1)||'Khác'):p>0?ss.slice(0,p):ss,name:no?'Chưa có SS trong Turnover target':p>0?ss.slice(p+1):ss,list:list.sort((a,b)=>a.code.localeCompare(b.code,'vi',{numeric:true})),total:sum(list)}})
  .sort((a,b)=>{if(a.noTarget!==b.noTarget)return a.noTarget?1:-1;const so=n=>/Sơn$/.test(n)?0:1;return so(a.name)-so(b.name)||a.name.localeCompare(b.name,'vi')||a.id.localeCompare(b.id)});
 const statuses=[...new Set(inMonth.map(x=>x[5]))].sort();
 const all=[...reps.values()];
 return {hasClose,month,subs,groups,sum,total:sum(all),targeted:sum(all.filter(r=>!r.noTarget)),extra:all.filter(r=>r.noTarget),last,statuses,inMonth:inMonth.length,
  noMcp:all.filter(r=>!D.mcp.rows.some(m=>m[0]===r.code)).map(r=>r.code)};
}
return {parse,compute,workdays,deadline};
})();
