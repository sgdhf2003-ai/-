// Add to the CURRENT app, after app.js. No new app or accounts.
let n04ReviewIdentity_ = "", n04ReviewEpoch_ = 0;
function n04ReviewSyncAccess_(){
  const panel=document.getElementById("n04ReviewPanel");
  if(!panel)return;
  const u=state.currentUser,token=u&&u.sessionToken;
  const allowed=!!token&&["assistant","admin"].includes(u.role);
  if(!allowed||token!==n04ReviewIdentity_){n04ReviewEpoch_++;document.getElementById("n04ReviewList").replaceChildren();document.getElementById("n04ReviewMessage").textContent="";}
  n04ReviewIdentity_=allowed?token:"";panel.hidden=!allowed;
}
function n04ReviewReset_(){
  n04ReviewIdentity_="";n04ReviewEpoch_++;
  const p=document.getElementById("n04ReviewPanel");if(p){p.hidden=true;document.getElementById("n04ReviewList").replaceChildren();document.getElementById("n04ReviewMessage").textContent="";}
}
function n04ReviewEl_(tag,text){
  const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);return e;
}
function n04ReviewTimingLine_(d){
  const t=d.reservationTiming;
  if(!t||!t.holdDate||!t.expiresAt||!t.reminderAt)return n04ReviewEl_("p","保留期限：單據日期待核對；不使用上傳日期或到貨日期。");
  const basis=t.source==="documentHoldDate"?"單據保留日":"單據日期";
  return n04ReviewEl_("p","單據日期："+basis+" "+t.holdDate+" ｜ 保留期限依合計坪數及收訂狀態重新計算"+(t.requiresDateReview?" ｜ 單據有特殊期限，請確認。":""));
}
function n04FormalDatePreview_(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return "";
  const [y,m,d]=value.split("-").map(Number),end=new Date(Date.UTC(y,m+1,Math.min(d,new Date(Date.UTC(y,m+2,0)).getUTCDate())));const reminder=new Date(end);reminder.setUTCDate(reminder.getUTCDate()-7);
  return "預設到期 "+end.toISOString().slice(0,10)+" ｜ 提醒 "+reminder.toISOString().slice(0,10);
}
function n04FormalHoldForm_(d,stores){
  if(!Array.isArray(stores)||!stores.length)return n04ReviewEl_("p","正式建單目前尚未開放。");
  const panel=n04ReviewEl_("details");panel.className="info-card";
  panel.append(n04ReviewEl_("summary","正式保留／直接報備（核對）"),n04ReviewEl_("p","確認實際片數；0 代表略過此品項。系統依庫存表換算坪數；超過 10 坪未收訂最多保留 7 天。直接報備不建立保留。"));
  const form=n04ReviewEl_("form");form.className="entry-form";panel.append(form);
  const label=(name,input)=>{const l=n04ReviewEl_("label",name);l.append(input);form.append(l);return input;};
  const search=n04ReviewEl_("input");search.type="search";search.placeholder="輸入店名／編號搜尋";label("搜尋店家",search);
  const sel=n04ReviewEl_("select");sel.required=true;label("店家與負責業務",sel);
  const draw=()=>{const old=sel.value||d.storeId||"",term=search.value.trim().toLowerCase();sel.replaceChildren();const prompt=n04ReviewEl_("option","請選擇店家");prompt.value="";sel.append(prompt);
    for(const st of stores){if(term&&![(st.name||""),(st.code||""),(st.owner||"")].join(" ").toLowerCase().includes(term)&&st.id!==old)continue;const o=n04ReviewEl_("option",st.name+" ｜ "+(st.owner||"未指定")+" ｜ "+(st.code||""));o.value=st.id;sel.append(o);}if(stores.some(st=>st.id===old))sel.value=old;};
  search.addEventListener("input",draw);draw();
  const date=n04ReviewEl_("input");date.type="date";date.required=true;date.value=d.reservationTiming?.holdDate||"";label("單據保留日期／填單日",date);
  const preview=n04ReviewEl_("p","確認時自動核算坪數與期限。");preview.setAttribute("aria-live","polite");form.append(preview);
  let specialDate=null,specialCheck=null;
  if(d.reservationTiming?.specialTerm){specialDate=n04ReviewEl_("input");specialDate.type="date";specialDate.required=true;label("特殊期限：依單據填寫實際到期日",specialDate);specialCheck=n04ReviewEl_("input");specialCheck.type="checkbox";specialCheck.required=true;label("我已核對單據特殊期限",specialCheck);}
  const status=n04ReviewEl_("select");status.required=true;for(const v of ["","已收訂","未收訂","直接報備"]){const o=n04ReviewEl_("option",v||"請選收訂狀態");o.value=v;status.append(o);}label("收訂／處理方式",status);
  if(d.paymentEvidence?.status==="RECEIVED"&&["已收訂","未收訂","直接報備"].includes(d.paymentEvidence.choice)){status.value=d.paymentEvidence.choice;form.append(n04ReviewEl_("p","業助 LINE 已回覆："+status.value+"（正式建單仍須核對）"));}else if(d.paymentEvidence?.status==="CONFLICT")form.append(n04ReviewEl_("p","收到不同收訂回覆，請主管核對。"));
  const syncSpecial=()=>{const report=status.value==="直接報備";if(specialDate)specialDate.required=!report;if(specialCheck)specialCheck.required=!report;};status.addEventListener("change",syncSpecial);syncSpecial();
  const manualBox=n04ReviewEl_("div");manualBox.hidden=true;const manualPing=n04ReviewEl_("input");manualPing.type="number";manualPing.min="0.01";manualPing.step="0.01";const manualConfirmed=n04ReviewEl_("input");manualConfirmed.type="checkbox";const ml=n04ReviewEl_("label","依原廠規格人工核對合計坪數");ml.append(manualPing);const mc=n04ReviewEl_("label","我已確認這個總坪數");mc.append(manualConfirmed);manualBox.append(ml,mc);form.append(manualBox);
  const address=n04ReviewEl_("input");address.required=true;address.maxLength=200;address.value=d.documentAddress||"";label("保留地址（依單據核對）",address);
  const note=n04ReviewEl_("textarea");note.maxLength=500;label("備註（選填）",note);
  const fieldBox=n04ReviewEl_("div");form.append(fieldBox);const fields=[];
  const existing=d.draftKind==="document"?d.items:[{itemId:d.itemId,productCode:d.productCode,description:d.description,printedOrderQuantity:d.dispatchQuantity,reserveQuantity:d.sameLotReserveQuantity}];
  let manualCount=0;
  function addItem(item){
    const row=n04ReviewEl_("fieldset");row.className="info-card";row.append(n04ReviewEl_("legend",item.description||item.productCode||"補錄漏讀品項"));
    const code=n04ReviewEl_("input");code.type="text";code.maxLength=40;code.value=item.productCode||"";const cl=n04ReviewEl_("label","確認品號");cl.append(code);row.append(cl);
    const qty=n04ReviewEl_("input");qty.type="number";qty.min="0";qty.max="5000";qty.step="1";qty.required=true;qty.inputMode="numeric";if(Number.isSafeInteger(item.reserveQuantity)&&item.reserveQuantity>=0)qty.value=String(item.reserveQuantity);
    const ml=n04ReviewEl_("label"),qtyCaption=n04ReviewEl_("span",status.value==="直接報備"?"報備片數（只記錄，不占庫存；0＝略過）":"實際保留片數（0＝不保留）");ml.append(qtyCaption,qty);row.append(ml);
    if(Number.isSafeInteger(item.printedOrderQuantity))row.append(n04ReviewEl_("p","單據辨識片數："+item.printedOrderQuantity+"；勿直接視為保留量。"));
    const lotLabel=n04ReviewEl_("label","實際保留批號"),lot=n04ReviewEl_("select");lotLabel.hidden=true;lotLabel.append(lot);row.append(lotLabel);
    code.addEventListener("input",()=>{lot.replaceChildren();lotLabel.hidden=true;});
    fields.push({itemId:item.itemId,code,qty,qtyCaption,lot,lotLabel});fieldBox.append(row);
  }
  for(const item of existing)if(item.itemId)addItem(item);
  const add=()=>{if(fields.length<50){manualCount++;addItem({itemId:"manual-"+manualCount,productCode:"",reserveQuantity:null});}};
  if(!fields.length)add();
  status.addEventListener("change",()=>{for(const f of fields){f.qtyCaption.textContent=status.value==="直接報備"?"報備片數（只記錄，不占庫存；0＝略過）":"實際保留片數（0＝不保留）";if(status.value==="直接報備")f.lotLabel.hidden=true;}});
  const extra=n04ReviewEl_("button","新增漏讀品項");extra.type="button";extra.addEventListener("click",add);form.append(extra);
  const submit=n04ReviewEl_("button","核算並建立保留／報備");submit.type="submit";submit.className="primary-button";form.append(submit);
  form.addEventListener("submit",async ev=>{
    ev.preventDefault();
    const items=fields.map(v=>({itemId:v.itemId,productCode:v.code.value.trim().toUpperCase(),quantity:v.qty.value===""?null:v.qty.valueAsNumber}));
    const picked=stores.find(st=>st.id===sel.value),msg=document.getElementById("n04ReviewMessage");
    if(!picked||!date.value||!status.value||!address.value.trim()||items.some(i=>!Number.isSafeInteger(i.quantity)||i.quantity<0||i.quantity>5000||(i.quantity>0&&!/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(i.productCode)))||!items.some(i=>i.quantity>0)){msg.textContent="請核對店家、日期、狀態、地址及實際片數（保留或報備）。";return;}
    let lines=items.filter(i=>i.quantity>0).map(i=>i.productCode+"："+i.quantity+" 片");
    const token=n04ReviewIdentity_,epoch=n04ReviewEpoch_;submit.disabled=true;
    const directReport=status.value==="直接報備";
    const payload={draftId:d.draftId,revision:d.revision,storeId:picked.id,holdDate:date.value,reservationStatus:directReport?"":status.value,holdAddress:address.value.trim(),note:note.value,items,specialExpiresAt:specialDate?.value||"",specialConfirmed:!!specialCheck?.checked,directReport,manualPing:manualPing.value,manualConfirmed:!manualBox.hidden&&manualConfirmed.checked};
    try{
      const policy=await n04ReviewRequest_({...payload,action:"previewOcrHoldPolicy"},token);
      if(epoch!==n04ReviewEpoch_||token!==n04ReviewIdentity_)return;
      if(!policy.ok){if(policy.reason==="AREA_UNCONFIRMED"){manualBox.hidden=false;preview.textContent="缺少或有衝突的商品規格："+(policy.unknown||[]).join("、")+"；請依原廠資料確認合計坪數。";}else {const why={PAYMENT_UNCONFIRMED:"請確認是否收訂",DATE_UNCONFIRMED:"請核對單據原始日期",ITEM_UNCONFIRMED:"請核對型號及片數",UNIT_UNCONFIRMED:"箱片換算不明，請核對",AREA_CATALOG_NOT_CONFIGURED:"商品換算來源尚未接通，未建單",AREA_CATALOG_SCHEMA:"商品換算表格式有異動，未建單",EXPIRED_DOCUMENT:"單據期限已過，請選報備或核對",POLICY_UNAVAILABLE:"核算服務暫不可用"};preview.textContent=why[policy.reason]||"尚未核對完成，未建單。";}return;}
      if(policy.rule==="REPORT_REVIEW"){preview.textContent="七天期限已到，請選「直接報備」，不新增保留。";return;}
      const effectiveExpiry=!directReport&&specialDate&&specialCheck?.checked?specialDate.value:policy.expiresAt;if(!directReport&&policy.rule==="SEVEN_DAYS"&&effectiveExpiry>policy.expiresAt){preview.textContent="超過 10 坪且未收訂，特殊到期日也不可超過 "+policy.expiresAt;return;}const summary="合計 "+policy.areaPing.toFixed(2)+" 坪｜"+(directReport?"直接報備（不占庫存）":policy.rule==="SEVEN_DAYS"?"最多保留七天，至 "+effectiveExpiry:"保留至 "+effectiveExpiry);
      preview.textContent=summary;
      if(!directReport&&["N10","N10_PREVIEW"].includes(policy.stockMode)){
        let incomplete=false,manual=false;
        for(const i of items){
          if(i.quantity===0)continue;
          const f=fields.find(x=>x.itemId===i.itemId),opts=policy.stockOptions?.find(x=>x.itemId===i.itemId)?.options||[],selected=f.lot.value;
          const eligible=opts.filter(o=>o.eligible===true);manual=manual||opts.some(o=>o.reason==="EXISTING_MANUAL_REVIEW");
          f.lot.replaceChildren();const prompt=n04ReviewEl_("option","請確認批號");prompt.value="";f.lot.append(prompt);
          for(const opt of eligible){const o=n04ReviewEl_("option",opt.batch+" ｜ 可用 "+opt.available+" 片");o.value=opt.batch;f.lot.append(o);}
          f.lotLabel.hidden=false;f.lot.value=eligible.some(o=>o.batch===selected)?selected:(eligible.length===1?eligible[0].batch:"");
          if(!f.lot.value){incomplete=true;continue;}
          i.batch=f.lot.value;i.batchConfirmed=true;
        }
        if(manual){msg.textContent="原庫存已有相同店家手動保留，請先對帳，不重複保留。";return;}
        if(incomplete){msg.textContent="請選擇每個品項的實際批號；若沒有可用批號，請核對庫存。";return;}
        if(policy.stockMode==="N10_PREVIEW"){msg.textContent="批號與庫存已核算；目前僅預覽，未建立保留或扣庫存。";return;}
        payload.stockConfirmed=true;
        lines=items.filter(i=>i.quantity>0).map(i=>i.productCode+"："+i.quantity+" 片｜批號 "+i.batch);
      }
      if(!window.confirm((directReport?"建立案場報備？":"建立正式保留紀錄？")+"\n"+picked.name+" / 業務 "+picked.owner+"\n單據日期："+date.value+"\n"+summary+"\n"+lines.join("\n")+"\n我已核對原始單據。"))return;
      const r=await n04ReviewRequest_({...payload,action:directReport?"finalizeOcrDirectReport":"finalizeOcrDraftHold",confirmed:true},token);
      if(epoch!==n04ReviewEpoch_||token!==n04ReviewIdentity_)return;
      if(r.ok){await n04ReviewLoad_();msg.textContent=r.message||(r.stockCommitted&&r.managerProjected?"已正式保留，庫存及管家已核對。":"已完成。");}else msg.textContent=r.message||(r.code==="EXISTING_MANUAL_REVIEW"?"原庫存已有手動保留，請先對帳，不重複保留。":r.code==="MANAGER_PROJECTION_PENDING"?"庫存已確認，管家紀錄待同步；請勿另建重複案件。":"未能確認結果，請重新讀取。");
    }
    catch(e){if(epoch===n04ReviewEpoch_)msg.textContent="建單結果未確認，請重新讀取草稿與保留紀錄，不要另建重複案件。";}finally{submit.disabled=false;}
  });
  return panel;
}
function n04ReviewDocumentCard_(d,stores){
  const card=n04ReviewEl_("article");card.className="info-card";
  card.append(n04ReviewEl_("h3",(d.storeName||"店家待核對")+" · "+d.items.length+" 項單據"),
    n04ReviewEl_("p","單號："+(d.documentNumber||"待核對")+" ｜ 訂購日："+(d.documentDate||"待核對")),
    n04ReviewEl_("p","負責業務："+(d.salesOwner||"待配對（未指定）")),
    n04ReviewEl_("p","工地："+(d.documentAddress||"待核對")),
    n04ReviewEl_("strong","印刷數量不是正式保留量；先確認單據內容，不會扣庫存。"));
  card.append(n04ReviewTimingLine_(d));
  const form=n04ReviewEl_("form");form.className="entry-form";
  const fields=[];
  for(const item of d.items){
    const row=n04ReviewEl_("fieldset");row.className="info-card";
    row.append(n04ReviewEl_("legend",item.description||item.productCode||"品項待核對"));
    const codeLabel=n04ReviewEl_("label","品號"),code=n04ReviewEl_("input");code.type="text";code.required=true;code.maxLength=40;code.value=item.productCode||"";codeLabel.append(code);row.append(codeLabel);
    const qtyLabel=n04ReviewEl_("label","單據印刷片數"),qty=n04ReviewEl_("input");qty.type="number";qty.required=true;qty.min="1";qty.max="5000";qty.step="1";qty.inputMode="numeric";if(item.printedOrderQuantity!==null)qty.value=String(item.printedOrderQuantity);qtyLabel.append(qty);row.append(qtyLabel);
    if(item.processingHint===true)row.append(n04ReviewEl_("p",item.quantitySplitConfirmed===true&&Number.isSafeInteger(item.dispatchQuantity)&&Number.isSafeInteger(item.reserveQuantity)?"加工 "+item.dispatchQuantity+" 片；同批保留 "+item.reserveQuantity+" 片；合計 "+(item.dispatchQuantity+item.reserveQuantity)+" 片":"加工／保留片數尚未確認，必須分開核對。"));
    row.append(n04ReviewEl_("p",(item.spec||"規格待核對")+" ｜ "+(item.printedOrderQuantityConfirmed?"已確認單據數量":"待確認")));
    form.append(row);fields.push({itemId:item.itemId,code,qty});
  }
  if(fields.length){
    const button=n04ReviewEl_("button",d.items.every(i=>i.printedOrderQuantityConfirmed)?"重新確認品項及印刷數量":"確認整張單據品項及印刷數量");button.className="primary-button";button.type="submit";form.append(button);
    form.addEventListener("submit",async event=>{
      event.preventDefault();
      const items=fields.map(f=>({itemId:f.itemId,productCode:f.code.value.trim().toUpperCase(),printedOrderQuantity:f.qty.value===""?null:f.qty.valueAsNumber}));
      if(items.some(i=>!/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(i.productCode)||!Number.isSafeInteger(i.printedOrderQuantity)||i.printedOrderQuantity<1||i.printedOrderQuantity>5000)){document.getElementById("n04ReviewMessage").textContent="請核對每個品號與印刷片數。";return;}
      if(!window.confirm(items.map(i=>i.productCode+"："+i.printedOrderQuantity+" 片").join("\n")+"\n僅確認單據印刷數量，不建立保留、不扣庫存。"))return;
      const token=n04ReviewIdentity_,epoch=n04ReviewEpoch_;button.disabled=true;
      try{const r=await n04ReviewRequest_({action:"confirmOcrDraftDocument",draftId:d.draftId,revision:d.revision,items,confirmed:true},token);if(epoch!==n04ReviewEpoch_||token!==n04ReviewIdentity_)return;document.getElementById("n04ReviewMessage").textContent=r.message;if(r.ok)await n04ReviewLoad_();}
      catch(e){if(epoch===n04ReviewEpoch_)document.getElementById("n04ReviewMessage").textContent="結果未確認，請先重新讀取草稿。";}finally{button.disabled=false;}
    });card.append(form);
  }else card.append(n04ReviewEl_("p","尚無可確認品項，請查看原圖與補核提示。"));
  if(d.photoId&&/^[A-Za-z0-9_-]{10,100}$/.test(d.photoId)){const link=n04ReviewEl_("a","查看原照片（需 Drive 權限）");link.href="https://drive.google.com/file/d/"+encodeURIComponent(d.photoId)+"/view";link.target="_blank";link.rel="noopener noreferrer";card.append(link);}
  card.append(n04ReviewEl_("p","其他欄位仍須核對："+(d.missing||"請檢查原單據")),n04FormalHoldForm_(d,stores));return card;
}
function n04ReviewCard_(d,stores){
  if(d.draftKind==="document"&&Array.isArray(d.items))return n04ReviewDocumentCard_(d,stores);
  const card=n04ReviewEl_("article");card.className="info-card";
  card.append(n04ReviewEl_("h3",d.storeName+" · "+d.productCode),n04ReviewEl_("p","負責業務："+d.salesOwner+" ｜ "+(d.spec||"規格待核對")),n04ReviewEl_("p","交貨地點："+(d.deliveryLocation||"待核對")),n04ReviewEl_("p","工地："+(d.documentAddress||"待核對")),n04ReviewEl_("p","到貨："+(d.deliveryDate||"待核對")));
  if(d.processingHint)card.append(n04ReviewEl_("strong","疑似先送加工，再保留同批。"));
  card.append(n04ReviewTimingLine_(d));
  const form=n04ReviewEl_("form");form.className="entry-form";
  const num=(label,value)=>{const l=n04ReviewEl_("label",label),i=n04ReviewEl_("input");i.type="number";i.min="0";i.max="5000";i.step="1";i.required=true;i.inputMode="numeric";if(value!==null)i.value=String(value);l.append(i);form.append(l);return i;};
  const ship=num(d.processingHint?"先送加工片數":"先出貨片數",d.dispatchQuantity), hold=num("同批保留片數",d.sameLotReserveQuantity);
  const q=n04ReviewEl_("p",d.question);q.setAttribute("aria-live","polite");
  const read=()=>[ship.value===""?null:ship.valueAsNumber,hold.value===""?null:hold.valueAsNumber];
  const update=()=>{const [a,b]=read();q.textContent=[a,b].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=5000)&&a+b>0&&a+b<=5000?"本案共需 "+(a+b)+" 片，"+a+" 片先"+(d.processingHint?"送加工廠":"出貨")+"，另 "+b+" 片同批保留，是否正確？":"請確認兩個數字，不確定不可填 0。";};
  const confirm=n04ReviewEl_("button",d.quantitySplitConfirmed?"重新確認草稿數量":"確認草稿數量");confirm.className="primary-button";confirm.type="submit";
  for(const input of [ship,hold])input.addEventListener("input",update);
  form.append(q,confirm);
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const [a,b]=read();if(![a,b].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=5000)||a+b<=0||a+b>5000)return;
    if(!window.confirm(q.textContent+"\n僅保存到 OCR 草稿，不建立正式保留或扣庫存。"))return;
    const token=n04ReviewIdentity_,epoch=n04ReviewEpoch_;confirm.disabled=true;
    try{const response=await n04ReviewRequest_({action:"confirmOcrDraftSplit",draftId:d.draftId,revision:d.revision,dispatchQuantity:a,sameLotReserveQuantity:b,confirmed:true},token);if(epoch!==n04ReviewEpoch_||token!==n04ReviewIdentity_)return;document.getElementById("n04ReviewMessage").textContent=response.message;if(response.ok)await n04ReviewLoad_();}
    catch(e){if(epoch===n04ReviewEpoch_)document.getElementById("n04ReviewMessage").textContent="結果未確認，請先重新讀取草稿。";}finally{confirm.disabled=false;}
  });
  card.append(form);
  if(d.photoId&&/^[A-Za-z0-9_-]{10,100}$/.test(d.photoId)){const link=n04ReviewEl_("a","查看原照片（需 Drive 權限）");link.href="https://drive.google.com/file/d/"+encodeURIComponent(d.photoId)+"/view";link.target="_blank";link.rel="noopener noreferrer";card.append(link);}
  card.append(n04ReviewEl_("p","其他欄位仍須核對："+(d.missing||"請檢查原單據")),n04FormalHoldForm_(d,stores));return card;
}
async function n04ReviewRequest_(payload,token){
  if(!token||token!==n04ReviewIdentity_||getCloudApiUrl()!==DEFAULT_CLOUD_API_URL)throw Error("未核准的後台連線");
  const r=await sendCloudWriteWithResponse_(Object.assign({},payload,{sessionToken:token}));
  return r;
}
async function n04ReviewLoad_(){
  n04ReviewSyncAccess_();
  if(!n04ReviewIdentity_)return;
  const token=n04ReviewIdentity_,epoch=++n04ReviewEpoch_,list=document.getElementById("n04ReviewList"),msg=document.getElementById("n04ReviewMessage");
  list.replaceChildren();msg.textContent="讀取草稿中…";
  try{const r=await n04ReviewRequest_({action:"listOcrDraftReview"},token);if(epoch!==n04ReviewEpoch_||token!==n04ReviewIdentity_)return;if(!r.ok||!Array.isArray(r.drafts))throw Error("READ_FAILED");for(const d of r.drafts)list.append(n04ReviewCard_(d,r.storeOptions||[]));list.append(n11OutboundPanel_(token,epoch));msg.textContent=r.drafts.length?"請核對單據品項與數量（未正式保留）":"目前沒有待核對草稿。";}
  catch(e){if(epoch===n04ReviewEpoch_)msg.textContent="無法讀取草稿，請重新登入後重試；草稿資料未因讀取失敗而刪除。";}
}
document.getElementById("n04ReviewLoad")?.addEventListener("click",n04ReviewLoad_);
n04ReviewSyncAccess_();

function n11OutboundPanel_(token,epoch){
 const box=n04ReviewEl_("details");box.className="info-card";
 box.append(n04ReviewEl_("summary","出貨與加工核對"));
 const list=n04ReviewEl_("div"),message=n04ReviewEl_("p","僅處理已接庫存台帳的保留，不重扣實體庫存。");box.append(message,list);
 const load=n04ReviewEl_("button","讀取今天實際出貨候選");load.type="button";box.append(load);
 const valid=()=>token===n04ReviewIdentity_&&epoch===n04ReviewEpoch_;
 const req=async p=>{const r=await n04ReviewRequest_(p,token);if(!r.ok)throw Error(r.message||r.code||r.errorCode||"需核對");return r;};
 const field=(parent,t,type="text")=>{const lab=n04ReviewEl_("label",t),x=n04ReviewEl_("input");x.type=type;x.required=true;lab.append(x);parent.append(lab);return x;};
 const check=(parent,label)=>{const x=field(parent,label,"checkbox");return x;};
 const make=(row,processing)=>{
  const f=n04ReviewEl_("form");f.className="entry-form";f.append(n04ReviewEl_("p",row.customer+"｜"+row.site+"｜"+(row.stockKey||row.model+"｜"+row.lot)+"｜"+(processing?"加工中 "+row.processing+" 片":"倉庫 "+row.warehouse+" "+row.date+"｜登記 "+row.aggregate+"｜剩餘 "+row.remaining+" 片")));
  const doc=field(f,"實際完成的出貨單號"),line=field(f,"單據項次"),q=field(f,"實際出貨片數","number");q.min=1;q.max=processing?row.processing:row.remaining;q.step=1;
  let purpose=null,location=null,date=null;if(processing){date=field(f,"實際交付日期","date");}else{purpose=n04ReviewEl_("select");for(const v of [["FULL","全數出貨"],["PARTIAL","部分出貨"],["PROCESSING","送加工"]]){const o=n04ReviewEl_("option",v[1]);o.value=v[0];purpose.append(o)}f.append(purpose);location=field(f,"加工廠名稱（送加工時必填）");location.required=false;}
  const verified=check(f,processing?"已確認實際交付此案場":"已確認實際出貨、單據店家/地址/型號/批號吻合、庫存已登記");
  const b=n04ReviewEl_("button","確認並更新");b.type="submit";f.append(b);
  f.addEventListener("submit",async ev=>{ev.preventDefault();if(!valid()||!verified.checked||!Number.isSafeInteger(q.valueAsNumber)||q.valueAsNumber<1)return;b.disabled=true;
    try{let r;if(processing){r=await req({action:"n11ProcessingComplete",holdId:row.holdId,documentId:doc.value.trim(),lineId:line.value.trim(),quantity:q.valueAsNumber,actualDate:date.value,completed:true,customerConfirmed:true});}
      else{const prepared=await req({action:"n11PrepareOutbound",...row});await req({action:"n11ChooseOutbound",token:prepared.token,choice:purpose.value});r=await req({action:"n11ConfirmOutbound",token:prepared.token,documentId:doc.value.trim(),lineId:line.value.trim(),quantity:q.valueAsNumber,destination:location.value.trim(),completed:true,warehousePosted:true,customerConfirmed:true});}
      if(valid()){message.textContent="已確認讀回；沒有重扣實體庫存。";f.remove();}}
    catch(e){if(valid())message.textContent="尚未確認完成："+e.message+"；先重新讀取，勿重複建立。";}finally{b.disabled=false;}
  });list.append(f);
 };
 load.onclick=async()=>{if(!valid())return;load.disabled=true;try{const r=await req({action:"n11ListOutbound"});if(!valid())return;list.replaceChildren();for(const row of r.rows||[])make(row,false);for(const row of r.processing||[])make(row,true);
    for(const h of (r.holds||[]).filter(v=>v.remaining>0&&!v.processing)){
      const c=n04ReviewEl_("p",h.customer+"｜"+h.model+"｜保留 "+h.remaining+"片｜到期 "+h.expiry),btn=n04ReviewEl_("button","取消保留");btn.type="button";c.append(btn);
      const execute=async(kind,ids)=>{if(!window.confirm("確認實際沒有待出貨或加工，才釋放原台帳保留？"))return;try{const v=await req({action:"n11OwnerLifecycle",actionType:kind,draftId:h.draftId,holdIds:ids,confirmed:true,noPendingMovement:true});message.textContent="作業已讀回；未更改實體庫存。";}catch(e){message.textContent="未確認："+e.message;}};
      btn.onclick=()=>execute("CANCEL",[h.holdId]);
      if(h.rule==="SEVEN_DAYS"&&h.payment==="未收訂"){const e=n04ReviewEl_("button","到期轉報備");e.type="button";e.onclick=()=>execute("EXPIRE_TO_REPORT",(r.holds||[]).filter(x=>x.draftId===h.draftId&&x.remaining>0).map(x=>x.holdId));c.append(e);}list.append(c);
    }message.textContent=(r.rows?.length||r.processing?.length)?"依已完成單據核對，不依倉庫登記量直接扣除。":"沒有符合已接庫存台帳的候選。";}catch(e){if(valid())message.textContent=e.message;}finally{load.disabled=false;}};
 return box;
}
