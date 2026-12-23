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
  return n04ReviewEl_("p","預設兩個月（尚未正式保留）："+basis+" "+t.holdDate+" ｜ 到期 "+t.expiresAt+" ｜ 提醒 "+t.reminderAt+(t.requiresDateReview?" ｜ 單據有特殊期限，請確認後再建單。":""));
}
function n04ReviewDocumentCard_(d){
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
  card.append(n04ReviewEl_("p","其他欄位仍須核對："+(d.missing||"請檢查原單據")));return card;
}
function n04ReviewCard_(d){
  if(d.draftKind==="document"&&Array.isArray(d.items))return n04ReviewDocumentCard_(d);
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
  card.append(n04ReviewEl_("p","其他欄位仍須核對："+(d.missing||"請檢查原單據")));return card;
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
  try{const r=await n04ReviewRequest_({action:"listOcrDraftReview"},token);if(epoch!==n04ReviewEpoch_||token!==n04ReviewIdentity_)return;if(!r.ok||!Array.isArray(r.drafts))throw Error("READ_FAILED");for(const d of r.drafts)list.append(n04ReviewCard_(d));msg.textContent=r.drafts.length?"請核對單據品項與數量（未正式保留）":"目前沒有待核對草稿。";}
  catch(e){if(epoch===n04ReviewEpoch_)msg.textContent="無法讀取草稿，原保留功能仍正常。";}
}
document.getElementById("n04ReviewLoad")?.addEventListener("click",n04ReviewLoad_);
n04ReviewSyncAccess_();
