// Đọc và chuẩn hoá 3 loại file (dùng chung cho dữ liệu nhúng sẵn và nút Import)
const Core=(function(){
const norm=s=>String(s==null?'':s).normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
const txt=v=>String(v==null?'':v).normalize('NFC').trim();
const num=v=>typeof v==='number'?v:(parseFloat(String(v==null?'':v).replace(/,/g,''))||0);
const SPEC={
 target:{label:'Turnover target',cols:['MONTH','SS','POS_CODE','SM NAME','SUB DIV','TARGET SO']},
 raw:{label:'RPT061',opt:['Đã đóng đơn','Mã NVBH'],cols:['Tên vị trí công việc','Tên NVBH','Đội bán hàng','Mã đơn hàng','Tình trạng đơn hàng','Ngày tạo đơn hàng','Mã CH','Sub Division','Thành tiền trước CK','Giá trị sau CK']},
 mcp:{label:'RPT145',opt:['MÃ NVBH'],cols:['TUYẾN BH','TÊN NVBH','MÃ KH','LOẠI KH']}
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
  for(const [code,name,team,order,status,date,outlet,sub,before,after,closed,emp] of t){
   const d=day(date);if(!txt(code)||!d)continue;
   const k=[d,txt(code),txt(name),txt(team),txt(order),txt(status),txt(outlet),txt(sub),day(closed),txt(emp)].join('\t');
   const a=g.get(k)||[0,0];a[0]+=num(before);a[1]+=num(after);g.set(k,a);
  }
  if(!g.size)throw new Error('File RPT061 không có dòng đơn hàng nào.');
  // cột 0-7: ngày, vị trí, tên, đội, đơn, trạng thái, cửa hàng, sub; 8 = trước CK, 9 = sau CK, 10 = ngày Đã đóng đơn, 11 = Mã NVBH
  return {rows:[...g].map(([k,a])=>{const p=k.split('\t'),e=p.pop(),c=p.pop();return p.concat(a.map(x=>Math.round(x*100)/100),[c,e])})};
 }
 const g=new Map();
 for(const [code,name,kh,type,emp] of t){
  if(!txt(code)||!txt(kh))continue;
  g.set(txt(code)+'\t'+txt(kh),[txt(code),txt(name),txt(kh),norm(type).replace(/\s/g,''),txt(emp)]);
 }
 if(!g.size)throw new Error('File RPT145 không có khách hàng nào.');
 return {rows:[...g.values()]};
}
// Hạn đóng đơn = ngày thứ 2 kể từ ngày tạo, không đếm Chủ nhật và ngày nghỉ (hol: tập yyyy-mm-dd)
// Cho kết quả như quy tắc cũ: thứ 6 -> thứ 2, thứ 7 và Chủ nhật -> thứ 3 tuần kế tiếp
function deadline(d,hol){
 const t=new Date(d+'T00:00:00Z'),iso=()=>t.toISOString().slice(0,10);
 for(let n=2;n>0;){t.setUTCDate(t.getUTCDate()+1);if(t.getUTCDay()!==0&&!(hol&&hol.has(iso())))n--}
 return iso();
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
 // Mã NVBH lấy từ RPT145: TUYẾN BH (= POS_CODE) -> MÃ NVBH. Doanh số RPT061 gắn theo Mã NVBH rồi quy về POS_CODE
 const pos2emp=new Map(),emp2pos=new Map();
 for(const m of D.mcp.rows)if(m[4]){pos2emp.set(m[0],m[4]);emp2pos.set(m[4],m[0])}
 const skip=t=>!opt.smvl&&/SMVL/i.test(t);
 // Một POS_CODE có thể có nhiều NVBH trong Turnover target (đổi người giữa tháng): tách riêng từng người theo tên
 const nm=s=>String(s||'').normalize('NFC').replace(/\s+/g,' ').trim().toLowerCase(),tn=new Map();
 for(const [,code,name] of D.target.rows){if(skip(code))continue;let a=tn.get(code);if(!a)tn.set(code,a=new Map());a.set(nm(name),name)}
 const dup=c=>tn.has(c)&&tn.get(c).size>1;
 const pick=(code,name)=>{const a=tn.get(code);if(!a||a.size<2)return code;
  let n=a.get(nm(name));if(!n){const m=D.mcp.rows.find(x=>x[0]===code);n=m&&a.get(nm(m[1]))}
  return code+'|'+(n||[...a.values()][0])};
 const keyOf=x=>{const e=x[11];let b=e&&emp2pos.get(e);
  if(!b)b=(dup(x[1])&&tn.get(x[1]).has(nm(x[2])))?x[1]:(e||x[1]);return pick(b,x[2])};
 const empByKey=new Map();for(const x of D.raw.rows)if(x[11])empByKey.set(keyOf(x),x[11]);
 const empOf=(c,k)=>empByKey.get(k||c)||(dup(c)?c:(pos2emp.get(c)||c));
 for(const [ss,code,name,sub,v] of D.target.rows){
  if(skip(code))continue;
  const key=pick(code,name);let r=reps.get(key);if(!r){r=blank();Object.assign(r,{code,emp:empOf(code,key),name,ss});reps.set(key,r)}
  const i=si.get(norm(sub));if(i!=null)r.subT[i]+=v;
  if(!fs||norm(sub)===norm(fs))r.ct+=v;
 }
 const inMonth=D.raw.rows.filter(x=>x[0].startsWith(pre));
 // NVBH có trong RPT061 hoặc RPT145 nhưng không có trong Turnover target
 const extra=(code,name,team)=>{if(skip(code+team)||reps.has(code))return;const r=blank();Object.assign(r,{code,emp:empOf(code),name,team,ss:'',noTarget:true});reps.set(code,r)};
 for(const x of D.raw.rows)if(x[0].startsWith(pre))extra(keyOf(x),x[2],x[3]);
 const route=c=>c.replace(/\.[^.]*$/,''),teamOf=new Map(D.raw.rows.map(x=>[route(x[1]),x[3]]));
 for(const [code,name] of D.mcp.rows)extra(pick(code,name),name,teamOf.get(route(code))||'');
 const used=inMonth.filter(x=>!skip(x[3]+x[1])&&!opt.excluded.has(x[5]));
 const last=used.reduce((a,x)=>x[0]>a?x[0]:a,'');
 const bought=new Map(),hasClose=used.some(x=>x[10]);
 for(const x of used){
  const [d,,name,team,order,status,outlet,sub]=x,code=keyOf(x),v=opt.basis==='before'?x[8]:x[9];
  const r=reps.get(code);
  if(!r)continue;
  const i=si.get(norm(sub));if(i!=null)r.sub[i]+=v;
  if(fs&&norm(sub)!==norm(fs))continue;
  r.thcd+=v;if(d===last)r.thn+=v;
  if(v>0&&hasClose&&norm(team)==='MIX_LE'){const c=x[10],dl=deadline(d,opt.holDates);if(c){if(c<=dl){r.okV+=v;r.okO.add(order)}else r.lateO.add(order)}}
  if(v>0){r.orders.add(order);let b=bought.get(code);if(!b)bought.set(code,b=new Set());b.add(outlet)}
 }
 for(const [pc,mn,kh,type] of D.mcp.rows){
  const code=pick(pc,mn),r=reps.get(code);if(!r||!r.vip[type])continue;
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
 const groups=[...gm].map(([ss,list])=>{const no=ss[0]==='~',p=ss.indexOf('-');return{ss,noTarget:no,id:no?(ss.slice(1)||'Khác'):p>0?ss.slice(0,p):ss,name:no?'Chưa có SS trong Turnover target':p>0?ss.slice(p+1):ss,list:list.sort((a,b)=>a.code.localeCompare(b.code,'vi',{numeric:true})||String(a.name).localeCompare(String(b.name),'vi')),total:sum(list)}})
  .sort((a,b)=>{if(a.noTarget!==b.noTarget)return a.noTarget?1:-1;const so=n=>/Sơn$/.test(n)?0:1;return so(a.name)-so(b.name)||a.name.localeCompare(b.name,'vi')||a.id.localeCompare(b.id)});
 const statuses=[...new Set(inMonth.map(x=>x[5]))].sort();
 const all=[...reps.values()];
 return {hasClose,month,subs,groups,sum,total:sum(all),targeted:sum(all.filter(r=>!r.noTarget)),extra:all.filter(r=>r.noTarget),last,statuses,inMonth:inMonth.length,
  noMcp:all.filter(r=>!D.mcp.rows.some(m=>m[0]===r.code)).map(r=>r.emp)};
}
return {parse,compute,workdays,deadline};
})();
