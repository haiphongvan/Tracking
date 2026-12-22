const $=id=>document.getElementById(id);
const D=Store.D;
const st={basis:'after',sub:'',off:new Set(),sort:'code',dir:1,excluded:new Set(['Đã hủy']),cong:null,qua:null,pct:false,smvl:true};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const nf=(d)=>new Intl.NumberFormat('vi-VN',{minimumFractionDigits:d,maximumFractionDigits:d});
const f0=nf(0),f1=nf(1),f2=nf(2);
function m(v,d){if(!v)return '-';const x=v/1e6;let f=d==null?(Math.abs(x)<10?f1:f0):nf(d);const s=f.format(x);return /^-?0(,0+)?$/.test(s)?'-':s}
const dmy=s=>s?s.split('-').reverse().join('/'):'—';
let R,cong,qua,con,tg;
const ratio=r=>r.ct>0?r.thcd/r.ct:null;
function row(r,cls,label,code){
 const p=ratio(r),good=p!=null&&p>tg,need=r.ct>0?r.thcd-r.ct:null,bq=need!=null&&con>0?need/con:null,nc=need<0?'neg':'pos';
 const prog=p==null?'<td>-</td>':`<td class="prog ${good?'g':'r'}"><b>${f1.format(p*100)}%</b><div class="track"><i style="width:${Math.max(0,Math.min(100,p*100))}%"></i><u style="left:calc(${Math.min(100,tg*100)}% - 1px)"></u></div></td>`;
 const vip=k=>{const [a,b]=r.vip[k];return `<td>${b.size?a.size+'/'+b.size:'-'}</td>`};
 const subs=R.subs.map((s,i)=>{const v=r.sub[i],t=r.subT[i],q=t>0?v/t:null;
  return `<td title="${esc(s)}: chỉ tiêu ${m(t)} · thực hiện ${m(v)}${q==null?'':' · đạt '+f1.format(q*100)+'%'}">${m(v)}${st.pct&&q!=null?`<small class="${q>tg?'pos':'neg'}">${f1.format(q*100)}%</small>`:''}</td>`}).join('');
 return `<tr class="${cls}"><td class="n">${esc(label)}</td><td class="code">${esc(code||'')}</td><td>${m(r.ct,r.ct<1e9?1:0)}</td><td>${m(r.thn)}</td><td>${m(r.thcd)}</td>${prog}<td class="${cls==='npp'?'':nc}">${m(need)}</td><td class="${cls==='npp'?'':nc}">${bq==null?'-':m(bq)}</td><td class="gap"></td><td>${r.orders.size?f2.format(r.thcd/r.orders.size/1e6):'-'}</td>${vip('VIP3')}${vip('VIP5')}${vip('VIPSI')}<td class="gap"></td>${subs}</tr>`;
}
function sorted(list){
 const k=st.sort,val={code:r=>r.code,name:r=>r.name.split(' ').pop()+' '+r.name,pct:r=>ratio(r)||0,thcd:r=>r.thcd,thn:r=>r.thn,ct:r=>r.ct,need:r=>r.thcd-r.ct,vpo:r=>r.orders.size?r.thcd/r.orders.size:0,VIP3:r=>r.vip.VIP3[0].size,VIP5:r=>r.vip.VIP5[0].size,VIPSI:r=>r.vip.VIPSI[0].size}[k]||(r=>r.sub[+k.slice(1)]);
 return list.slice().sort((a,b)=>{const x=val(a),y=val(b);return (typeof x==='string'?x.localeCompare(y,'vi',{numeric:true}):y-x)*st.dir});
}
function render(){
 if(!Store.ready())return;
 const mo=D.target.month,[hm,hy]=mo.split('/');
 if(st.holMonth!==mo){st.holMonth=mo;try{st.hol=new Set(JSON.parse(localStorage.getItem('hpv-hol-card:'+mo))||[])}catch(e){st.hol=new Set()}}
 st.holDates=new Set([...st.hol].map(d=>hy+'-'+hm.padStart(2,'0')+'-'+String(d).padStart(2,'0'))); // chỉ dùng cho thẻ Doanh số / % đạt
 R=Core.compute(D,st);
 const lastDay=R.last?+R.last.slice(8):0;
 cong=st.cong??Core.workdays(R.month);qua=st.qua??(lastDay?Core.workdays(R.month,lastDay):0);
 con=Math.max(0,cong-qua);tg=cong?Math.min(1,qua/cong):0;
 if(document.activeElement!==$('cong'))$('cong').value=cong;
 if(document.activeElement!==$('qua'))$('qua').value=qua;
 $('tg').textContent=f1.format(tg*100)+'%';$('con').textContent=con;
 $('basis').value=st.basis;
 $('meta').textContent=`Tháng ${R.month} · THN là ngày ${dmy(R.last)} · Đơn vị: triệu đồng · ${st.basis==='after'?'Giá trị sau CK':'Giá trị trước CK'}`+(st.sub?' · Sub Division: '+st.sub:'');
 {const dim=new Date(+hy,+hm,0).getDate(),lead=(new Date(+hy,+hm-1,1).getDay()+6)%7;let c=['T2','T3','T4','T5','T6','T7','CN'].map(x=>`<b>${x}</b>`).join('')+'<span></span>'.repeat(lead);
  for(let d=1;d<=dim;d++){const sun=new Date(+hy,+hm-1,d).getDay()===0;c+=`<button type="button" data-d="${d}" class="${sun?'sun':st.hol.has(d)?'on':''}" ${sun?'disabled title="Chủ nhật"':''} aria-pressed="${st.hol.has(d)}">${d}</button>`}
  $('cal').innerHTML=`<div class="head"><span>Tháng ${esc(mo)}</span><button type="button" data-clear="1">Bỏ chọn tất cả</button></div><div class="grid">${c}</div>`;
  $('cal').hidden=!st.calOpen;$('hollbl').textContent='Ngày nghỉ: '+(st.hol.size?[...st.hol].sort((a,b)=>a-b).join(', '):'không')+' ▾'}
 const n_=R.groups.filter(g=>!st.off.has(g.ss)).length;
 $('fsslbl').textContent='SS: '+(n_===R.groups.length?'Tất cả':n_+'/'+R.groups.length+' đã chọn')+' ▾';
 $('fss').innerHTML='<button type="button" data-all="1">Chọn tất cả</button> <button type="button" data-all="0">Bỏ chọn tất cả</button>'+R.groups.map(g=>`<label><input type="checkbox" value="${esc(g.ss)}" ${st.off.has(g.ss)?'':'checked'}> ${esc(g.id+' – '+g.name)}</label>`).join('');
 $('fsub').innerHTML='<option value="">Tất cả Sub Division</option>'+R.subs.map(s=>`<option>${esc(s)}</option>`).join('');$('fsub').value=st.sub;
 $('stt').innerHTML=R.statuses.map(s=>`<label><input type="checkbox" value="${esc(s)}" ${st.excluded.has(s)?'':'checked'}> ${esc(s||'(trống)')}</label>`).join('');
 const th=(t,k)=>`<th data-k="${k}" tabindex="0">${esc(t)}${st.sort===k?(st.dir>0?(k==='code'?' ▲':' ▼'):(k==='code'?' ▼':' ▲')):''}</th>`;
 let h=`<thead><tr><th class="n" rowspan="2" data-k="name">SS / NVBH</th><th colspan="7">Sellout</th><th class="gap" rowspan="2"></th><th colspan="4">VIP MCH (mua / tuyến)</th><th class="gap" rowspan="2"></th><th colspan="${R.subs.length}">Sub Division</th></tr><tr>${th('MÃ NVBH','code')}${th('CT','ct')}${th('THN','thn')}${th('THCD','thcd')}${th('Tiến độ','pct')}${th('Cần Thêm','need')}<th>BQ/ ngày</th>${th('VPO BQ','vpo')}${th('VIP3','VIP3')}${th('VIP5','VIP5')}${th('VIP Sỉ','VIPSI')}${R.subs.map((s,i)=>th(s,'s'+i)).join('')}</tr></thead><tbody>`;
 const shown=R.groups.filter(g=>!st.off.has(g.ss)),all=shown.length===R.groups.length,byName={};
 shown.forEach(g=>(byName[g.name]=byName[g.name]||[]).push(g));
 shown.forEach(g=>{
  h+=row(g.total,'ss',g.noTarget?`${g.id} – ${g.name}`:`SS ${g.id} – ${g.name}`,g.list.length+' NVBH');
  sorted(g.list).forEach((r,i)=>h+=row(r,'rep',`${i+1}. ${r.name}`,r.emp||r.code));
  const same=byName[g.name];
  if(same.length>1&&same[same.length-1]===g)h+=row(R.sum(same.flatMap(x=>x.list)),'sum',`SUM ${g.name.split(' ').pop()} (${same.length} mã SS)`,'');
 });
 if(all){if(R.extra.length)h+=row(R.targeted,'sum','Cộng các SS có chỉ tiêu','');h+=row(R.total,'npp','TỔNG NPP (tất cả NVBH)','')}
 else if(shown.length>1){const l=shown.flatMap(g=>g.list),t=l.filter(r=>!r.noTarget);if(t.length&&t.length<l.length)h+=row(R.sum(t),'sum','Cộng SS có chỉ tiêu (đã chọn)','');h+=row(R.sum(l),'npp',`TỔNG ${shown.length} SS đã chọn`,'')}
 else if(!shown.length)h+=`<tr><td class="n">Chưa chọn SS nào</td><td colspan="${13+R.subs.length}"></td></tr>`;
 $('tbl').innerHTML=h+'</tbody>';
 const view=all?R.total:R.sum(shown.flatMap(g=>g.list));
 $('so').textContent=f0.format(view.ct/1e6)+' / '+f0.format(view.thcd/1e6);
 $('sop').textContent=view.ct>0?'THCD đạt '+f1.format(view.thcd/view.ct*100)+'% CT':'Chưa có chỉ tiêu';
 if(!R.hasClose){$('cl').textContent='-';$('clp').textContent='Cần Import lại RPT061 (có cột Đã đóng đơn)'}
 else{const ok=view.okO.size,tot=ok+view.lateO.size;
  $('cl').textContent=f0.format(view.okV/1e6)+' / '+(tot?f1.format(ok/tot*100)+'%':'-');
  $('clp').textContent=ok+' / '+tot+' đơn đạt (MIX_LE, bỏ đơn chưa đóng)'}
 let n=`<p><b>Cách tính:</b> CT = TARGET SO. THN = doanh số ngày tạo đơn mới nhất. THCD = cộng dồn trong tháng. Tiến độ = THCD / CT (xanh nếu lớn hơn Timegone, đỏ nếu không; vạch đen trên thanh là Timegone). Cần Thêm = THCD − CT (số âm là còn thiếu). BQ/ngày = Cần Thêm / ngày còn lại. VPO BQ = THCD / số đơn hàng có doanh số. Mã NVBH hiển thị lấy từ RPT145 (TUYẾN BH = POS_CODE của Turnover target); doanh số RPT061 gắn theo Mã NVBH. VIP = số khách VIP có mua / số khách VIP trên tuyến (RPT145). SMVL tính hay không theo ô "Gồm SMVL".</p><p><b>Doanh số / % đạt:</b> đơn đạt là đơn có ngày Đã đóng đơn không quá 2 ngày sau ngày tạo; đơn tạo thứ 6 đạt nếu đóng trước hoặc trong thứ 2 tuần kế tiếp; đơn tạo thứ 7 hoặc Chủ nhật đạt nếu đóng trước hoặc trong thứ 3 tuần kế tiếp. Doanh số là tổng giá trị các đơn đạt. % đạt = số đơn đạt / tổng số đơn, bỏ các đơn chưa có ngày Đã đóng đơn. Thẻ này chỉ tính đơn có Đội bán hàng = MIX_LE. Ngày nghỉ chọn trong thẻ được tính như Chủ nhật (không đếm vào 2 ngày hạn đóng đơn) và chỉ ảnh hưởng thẻ này.</p>`;
 if(R.extra.length){const s=R.sum(R.extra);n+=`<p><b>Không có trong Turnover target:</b> ${R.extra.length} NVBH, THCD ${m(s.thcd)} triệu, không có chỉ tiêu. Doanh số này được cộng vào TỔNG NPP nên Tiến độ ở dòng đó cao hơn dòng "Cộng các SS có chỉ tiêu".</p>`}
 if(R.noMcp.length)n+=`<p><b>Không có danh sách khách trong RPT145:</b> ${R.noMcp.map(esc).join(', ')}.</p>`;
 if(!R.inMonth)n+=`<p class="neg">RPT061 không có đơn nào thuộc tháng ${esc(R.month)} của file chỉ tiêu.</p>`;
 $('note').innerHTML=n;
}
function say(t,c){$('msg').textContent=t;$('msg').className=c}
let kind;
document.querySelectorAll('[data-imp]').forEach(b=>b.onclick=()=>{kind=b.dataset.imp;$('file').value='';$('file').click()});
const LABEL={raw:'RPT061',mcp:'RPT145',target:'Turnover target'};
const time=t=>new Date(t).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
let unsynced=new Set(),queue=Promise.resolve();
function status(extra){
 const p=Object.keys(LABEL).filter(k=>Store.seen[k]).map(k=>`${LABEL[k]} ${time(Store.seen[k])}`).join(' · ');
 $('sync').textContent=(extra||(p?'Dữ liệu dùng chung: '+p+' (đọc từ '+Store.source()+')':'Chưa có dữ liệu'))+(unsynced.size?' · CHƯA ĐỒNG BỘ: '+[...unsynced].map(k=>LABEL[k]).join(', '):'');
}
function resetDays(k){st.cong=st.qua=null;if(k==='raw')st.excluded=new Set(['Đã hủy'])}
async function refresh(manual){
 try{
  const changed=await Store.refresh();
  if(changed.length){changed.forEach(k=>{unsynced.delete(k);resetDays(k)});render()}
  status();
  if(manual)say(changed.length?'Đã cập nhật: '+changed.map(k=>LABEL[k]).join(', ')+'.':'Đang là dữ liệu mới nhất.','ok');
 }catch(e){status(Store.ready()?'Mất kết nối, đang giữ dữ liệu cũ':'Không tải được dữ liệu');if(manual||!Store.ready())say(location.protocol==='file:'?'Không tải được dữ liệu. Hãy mở bằng Live Server hoặc kiểm tra mạng.':e.message,'err')}
}
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;const k=kind;say('Đang đọc '+f.name+' …','ok');
 await new Promise(r=>setTimeout(r,30));
 let data;
 try{data=Core.parse(XLSX,XLSX.read(await f.arrayBuffer(),{type:'array'}),k)}
 catch(err){say(err.message+' Dữ liệu đang hiển thị được giữ nguyên.','err');return}
 Store.setLocal(k,data,f.name);unsynced.add(k);resetDays(k);render();
 if(!GitHub.token()){status();say(`Đã nạp ${f.name} trên máy này. CHƯA đồng bộ cho máy khác: bấm "Cài đặt đồng bộ", lưu token rồi Import lại.`,'err');return}
 say(`Đã nạp ${f.name}. Đang ghi lên GitHub …`,'ok');
 queue=queue.then(async()=>{
  try{
   const stamp=await GitHub.publish(k,f.name,data);
   Store.published(k,stamp);if(Store.D[k]===data)unsynced.delete(k);status();
   say(`Đã đồng bộ ${f.name}. Máy có token thấy ngay trong ${CONFIG.pollSeconds} giây; máy khác thấy sau khi GitHub Pages cập nhật (thường 1–2 phút).`,'ok');
  }catch(err){status();say(`Đã nạp ${f.name} trên máy này nhưng CHƯA đồng bộ được: ${err.message}`,'err')}
 });
};
window.addEventListener('beforeunload',e=>{if(unsynced.size){e.preventDefault();e.returnValue=''}});
$('repo').textContent=CONFIG.owner+'/'+CONFIG.repo;
$('cfg').onclick=()=>{$('panel').hidden=!$('panel').hidden};
$('tsave').onclick=async()=>{
 const t=$('token').value.trim();if(!t){say('Chưa dán token.','err');return}
 GitHub.setToken(t);say('Đang kiểm tra token …','ok');
 try{await GitHub.check();$('token').value='';$('panel').hidden=true;say('Token hợp lệ. Từ giờ mỗi lần Import sẽ được đồng bộ.','ok');refresh()}
 catch(e){GitHub.setToken('');say(e.message,'err')}
};
$('tdel').onclick=()=>{GitHub.setToken('');say('Đã xoá token khỏi trình duyệt này.','ok')};
$('refresh').onclick=()=>refresh(true);
$('basis').onchange=e=>{st.basis=e.target.value;render()};
$('print').onclick=()=>window.print();
$('cong').onchange=e=>{st.cong=e.target.value===''?null:Math.max(1,+e.target.value);render()};
$('qua').onchange=e=>{st.qua=e.target.value===''?null:Math.max(0,+e.target.value);render()};
$('fss').onchange=e=>{e.target.checked?st.off.delete(e.target.value):st.off.add(e.target.value);render()};
$('fss').onclick=e=>{const a=e.target.dataset.all;if(a==null)return;e.stopPropagation();st.off=new Set(a==='1'?[]:R.groups.map(g=>g.ss));render()};
document.addEventListener('click',e=>document.querySelectorAll('details[open]').forEach(d=>{if(e.target.isConnected&&!d.contains(e.target))d.open=false}));
$('fsub').onchange=e=>{st.sub=e.target.value;render()};
$('sort').onchange=e=>{st.sort=e.target.value;st.dir=1;render()};
$('hollbl').onclick=()=>{st.calOpen=!st.calOpen;$('cal').hidden=!st.calOpen};
$('cal').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.clear)st.hol.clear();else{const d=+b.dataset.d;st.hol.has(d)?st.hol.delete(d):st.hol.add(d)}
 try{localStorage.setItem('hpv-hol-card:'+st.holMonth,JSON.stringify([...st.hol]))}catch(x){}render()};
document.addEventListener('click',e=>{if(st.calOpen&&e.target.isConnected&&!e.target.closest('#clcard')){st.calOpen=false;$('cal').hidden=true}});
$('smvl').onchange=e=>{st.smvl=e.target.checked;render()};
$('pct').onchange=e=>{st.pct=e.target.checked;render()};
$('stt').onchange=e=>{e.target.checked?st.excluded.delete(e.target.value):st.excluded.add(e.target.value);render()};
$('tbl').onclick=e=>{const t=e.target.closest('th[data-k]');if(!t)return;const k=t.dataset.k;st.dir=st.sort===k?-st.dir:1;st.sort=k;$('sort').value=k;render()};
$('tbl').onkeydown=e=>{if(e.key==='Enter')e.target.click()};
const imports=document.querySelectorAll('[data-imp]');
imports.forEach(b=>b.disabled=true);
refresh().finally(()=>imports.forEach(b=>b.disabled=false));
setInterval(()=>{if(!document.hidden)refresh()},CONFIG.pollSeconds*1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
