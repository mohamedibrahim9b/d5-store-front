(function(){
"use strict";
var C=window.COMMERCE_CONFIG||{}, LS={cart:"d5_cart_v1",orders:"d5_orders_v1",stock:"d5_stock_v1",prices:"d5_prices_v1"};
function read(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}}
function save(k,v){localStorage.setItem(k,JSON.stringify(v))}
var cart=read(LS.cart,[]), orders=read(LS.orders,[]), stockOv=read(LS.stock,{}), priceOv=read(LS.prices,{});
var discount=0, shipId="standard", view="cart", lastOrder=null;
var couponCode="", srvTotals=null, quoteSeq=0;
function prod(name){var p=(C.products||{})[name]||{price:0,stock:0,desc:"",sku:name};return{name:name,price:priceOv[name]!=null?priceOv[name]:p.price,oldPrice:p.oldPrice,stock:stockOv[name]!=null?stockOv[name]:p.stock,desc:p.desc,sku:p.sku}}
function money(n){return Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})+" "+(C.currency||"ر.س")}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function totals(){
 /* الأرقام المعروضة هي أرقام السيرفر؛ الحساب المحلي بس شاشة مؤقتة لحد ما الرد يوصل */
 if(srvTotals)return{sub:srvTotals.subtotal,disc:srvTotals.discount,shipping:srvTotals.shippingCost,tax:srvTotals.vat,total:srvTotals.total,shipName:srvTotals.shippingName||"",server:true};
 var sub=cart.reduce(function(s,i){return s+i.price*i.qty},0);var disc=sub*discount;var ship=(C.shipping||[]).find(function(x){return x.id===shipId});var shipping=cart.length&&ship?ship.price:0;var tax=(sub-disc)*(C.taxRate||0);return{sub:sub,disc:disc,shipping:shipping,tax:tax,total:sub-disc+shipping+tax,shipName:ship?ship.name:""}}
function requestQuote(cb){
 srvTotals=null;
 if(!window.__d5Quote||!cart.length){if(cb)cb(null);return}
 var seq=++quoteSeq;
 var items=cart.map(function(i){var p=(C.products||{})[i.name]||{};return{sku:p.sku||i.sku||i.name,qty:i.qty,size:i.size||"",color:i.color||""}});
 window.__d5Quote(items,couponCode,shipId).then(function(res){
  if(seq!==quoteSeq)return;
  srvTotals=res&&res.totals?res.totals:null;
  if(srvTotals)discount=srvTotals.subtotal?srvTotals.discount/srvTotals.subtotal:0;
  if(ov.classList.contains("open"))render();
  if(cb)cb(srvTotals);
 });
}
var css=document.createElement("style");css.textContent=`
/* ===== COMMERCE HUD — same futuristic obsidian/gold tech style as loader + inspect dial ===== */
:root{--hud-gold:#E8C98F;--hud-gold2:#C49B58;--hud-line:rgba(223,185,124,.45);--hud-ink:#FFFBF2;--hud-muted:#C9B995;
--chamfer:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px);
--chamfer-sm:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)}
#shopBtn{position:fixed;top:calc(14px + env(safe-area-inset-top));right:14px;z-index:40;border:none;clip-path:var(--chamfer-sm);
 background:linear-gradient(160deg,rgba(38,29,18,.92),rgba(14,11,7,.94));color:#FAF1DF;padding:11px 16px;
 font:700 14px system-ui;cursor:pointer;box-shadow:inset 0 0 0 1px var(--hud-line),0 0 18px rgba(245,200,120,.18);
 display:flex;align-items:center;gap:9px}
#shopBtn .ring{position:relative;width:26px;height:26px;flex:0 0 26px;border-radius:50%;
 border:1.5px solid rgba(230,193,128,.85);box-shadow:0 0 10px rgba(230,193,128,.35),inset 0 0 8px rgba(230,193,128,.2);
 display:grid;place-items:center;font:700 12px ui-monospace,Menlo,monospace;color:#FFE9B5}
#shopBtn .ring:before,#shopBtn .ring:after{content:"";position:absolute;background:#E6C180;box-shadow:0 0 5px rgba(230,193,128,.8)}
#shopBtn .ring:before{top:-4px;left:50%;width:2px;height:5px;transform:translateX(-50%)}
#shopBtn .ring:after{bottom:-4px;left:50%;width:2px;height:5px;transform:translateX(-50%)}
body.inspect-open #shopBtn{display:none}
#shopOverlay{position:fixed;inset:0;z-index:60;background:rgba(8,6,4,.68);backdrop-filter:blur(6px);display:none;direction:rtl;
 font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}
#shopOverlay.open{display:block}
#shopOverlay:before{content:"";position:absolute;inset:0;pointer-events:none;
 background:linear-gradient(rgba(218,180,116,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(218,180,116,.06) 1px,transparent 1px);
 background-size:36px 36px;
 -webkit-mask-image:radial-gradient(ellipse 70% 60% at 50% 45%,transparent 40%,#000 100%);
         mask-image:radial-gradient(ellipse 70% 60% at 50% 45%,transparent 40%,#000 100%)}
#shopPanel{position:absolute;top:0;bottom:0;right:0;width:min(480px,100vw);color:#F7EFE0;display:flex;flex-direction:column;
 background:
  radial-gradient(ellipse 90% 26% at 50% 0%,rgba(235,190,115,.14),transparent 70%),
  linear-gradient(rgba(216,180,120,.045) 1px,transparent 1px),
  linear-gradient(90deg,rgba(216,180,120,.045) 1px,transparent 1px),
  linear-gradient(165deg,rgba(28,21,13,.98),rgba(12,9,6,.99));
 background-size:100% 100%,26px 26px,26px 26px,100% 100%;
 border-left:1px solid var(--hud-line);box-shadow:-24px 0 60px rgba(0,0,0,.6),0 0 26px rgba(245,200,120,.10)}
#shopHead{position:relative;padding:16px 20px 12px;border-bottom:1px solid rgba(223,185,124,.28)}
#shopHead:before{content:"";position:absolute;top:0;left:50%;transform:translateX(-50%);width:150px;height:2.5px;
 background:#FFF0C8;box-shadow:0 0 12px rgba(245,205,130,.85),0 0 28px rgba(245,205,130,.45)}
.shop-sys{display:flex;justify-content:space-between;align-items:center;direction:ltr;margin-bottom:9px;
 font:8.5px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.18em;color:rgba(214,180,126,.6)}
.shop-sys .dots{display:flex;gap:4px}
.shop-sys .dots i{width:5px;height:5px;border-radius:50%;display:block;background:#C49B58}
.shop-sys .dots i:first-child{background:#FFE9B5;box-shadow:0 0 6px rgba(255,233,181,.9);animation:shopPulse 2.4s ease-in-out infinite}
.shop-sys .dots i:last-child{background:rgba(196,155,88,.28)}
@keyframes shopPulse{0%,100%{opacity:1}50%{opacity:.45}}
.shop-headrow{display:flex;align-items:center;justify-content:space-between}
#shopHead h2{margin:0;font-size:21px;color:var(--hud-ink);text-shadow:0 0 14px rgba(248,206,128,.35)}
#shopHead h2:before{content:"// ";color:rgba(214,180,126,.5);font:600 15px ui-monospace,Menlo,monospace}
#shopHead small{color:var(--hud-muted);font-size:12px}
.shop-x{background:rgba(223,185,124,.08);border:none;clip-path:var(--chamfer-sm);box-shadow:inset 0 0 0 1px var(--hud-line);
 color:#FAF1DF;width:40px;height:40px;font-size:16px;cursor:pointer;flex:0 0 40px}
.shop-steps{display:flex;align-items:center;gap:6px;margin-top:12px;direction:ltr}
.shop-steps i{flex:1;height:2px;background:rgba(196,155,88,.22);position:relative}
.shop-steps i.on{background:linear-gradient(90deg,#C49B58,#FFE9B5);box-shadow:0 0 8px rgba(248,205,125,.55)}
.shop-steps span{font:8.5px ui-monospace,Menlo,monospace;letter-spacing:.16em;color:rgba(214,180,126,.65)}
#shopTabs{display:flex;gap:6px;padding:11px 14px;overflow:auto;border-bottom:1px solid rgba(223,185,124,.16);scrollbar-width:none}
#shopTabs::-webkit-scrollbar{display:none}
#shopTabs button{white-space:nowrap;background:rgba(223,185,124,.07);color:#E8DCC8;border:none;clip-path:var(--chamfer-sm);
 box-shadow:inset 0 0 0 1px rgba(223,185,124,.38);padding:8px 14px;cursor:pointer;font-weight:600;font-size:13.5px}
#shopTabs button.on{background:linear-gradient(180deg,#FBE6B8,#DFB56E 55%,#C49B58);color:#19130C;
 box-shadow:0 0 14px rgba(248,205,125,.45)}
#shopBody{overflow:auto;padding:16px 18px 28px;flex:1;position:relative}
.shop-card{position:relative;background:linear-gradient(165deg,rgba(34,26,17,.72),rgba(16,12,8,.78));
 border:1px solid rgba(223,185,124,.30);clip-path:var(--chamfer);padding:15px;margin-bottom:12px}
.shop-card:before{content:"";position:absolute;top:0;right:14px;width:44px;height:2px;
 background:linear-gradient(90deg,transparent,#E8C98F);box-shadow:0 0 8px rgba(248,205,125,.6)}
.shop-card h3{color:#F0D29A;text-shadow:0 0 10px rgba(248,206,128,.3)}
.shop-row{display:flex;justify-content:space-between;gap:12px;align-items:center}
.shop-muted{color:var(--hud-muted);font-size:13px;line-height:1.7}
.shop-gold{color:#F0D29A;font-weight:700;text-shadow:0 0 10px rgba(248,206,128,.35);font-variant-numeric:tabular-nums}
.qty{display:inline-flex;align-items:center;gap:10px;font-variant-numeric:tabular-nums}
.qty button{flex:0 0 32px;width:32px;height:32px;min-width:32px;min-height:32px;aspect-ratio:1/1;padding:0;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;line-height:1;border-radius:50%;border:1.5px solid rgba(230,193,128,.7);background:rgba(20,15,9,.5);
 color:#FFE9B5;font-size:16px;cursor:pointer;box-shadow:0 0 8px rgba(230,193,128,.22),inset 0 0 8px rgba(230,193,128,.14)}
.shop-btn{width:100%;border:none;clip-path:var(--chamfer);padding:15px;
 background:linear-gradient(180deg,#FBE6B8,#DFB56E 55%,#C49B58);color:#19130C;font:800 16px system-ui;cursor:pointer;
 margin-top:10px;box-shadow:0 0 18px rgba(248,205,125,.32)}
.shop-btn:active{filter:brightness(1.08)}
.shop-btn.alt{background:rgba(223,185,124,.07);color:#F3E5C3;box-shadow:inset 0 0 0 1px var(--hud-line)}
.shop-in{width:100%;box-sizing:border-box;background:rgba(8,6,4,.55);border:1px solid rgba(223,185,124,.35);
 clip-path:var(--chamfer-sm);color:#FFFBF2;padding:12px 13px;margin:5px 0 11px;font:15px system-ui;outline:none}
.shop-in:focus{border-color:#FFE9B5;box-shadow:0 0 12px rgba(248,205,125,.30)}
.shop-in::placeholder{color:rgba(201,185,149,.5)}
label.shop-l{font-size:13px;color:rgba(232,201,143,.75);font-weight:600;letter-spacing:.03em}
label.shop-l:before{content:"// ";color:rgba(214,180,126,.45);font:10px ui-monospace,Menlo,monospace}
.shop-radio{display:flex;gap:10px;align-items:flex-start;background:rgba(223,185,124,.05);
 border:1px solid rgba(223,185,124,.24);clip-path:var(--chamfer-sm);padding:13px;margin-bottom:9px;cursor:pointer}
.shop-radio:has(input:checked){border-color:rgba(255,233,181,.75);background:rgba(223,185,124,.12);
 box-shadow:0 0 14px rgba(248,205,125,.20),inset 0 0 18px rgba(248,205,125,.06)}
.shop-radio input{accent-color:#DFB56E;width:18px;height:18px;margin-top:2px}
.tot div{display:flex;justify-content:space-between;padding:6px 0;color:#E8DCC8;font-variant-numeric:tabular-nums}
.tot .grand{border-top:1px solid rgba(223,185,124,.4);font-size:18px;color:#F0D29A;font-weight:800;
 text-shadow:0 0 12px rgba(248,206,128,.4)}
.del{background:none;border:0;color:#FF9D8A;cursor:pointer;font-size:13px}
.badge{display:inline-block;padding:3px 11px;clip-path:var(--chamfer-sm);background:rgba(223,185,124,.14);
 box-shadow:inset 0 0 0 1px rgba(223,185,124,.5);color:#F0D29A;font-size:12px}
table.shop-t{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}
table.shop-t td,table.shop-t th{padding:8px 4px;border-bottom:1px solid rgba(223,185,124,.14);text-align:right}
table.shop-t th{color:rgba(232,201,143,.7);font-size:12px;letter-spacing:.04em}
table.shop-t input,table.shop-t select{width:74px;background:rgba(0,0,0,.45);color:#FFFBF2;
 border:1px solid rgba(196,155,88,.45);clip-path:var(--chamfer-sm);padding:6px}
.shop-ringbig{width:84px;height:84px;margin:6px auto;border-radius:50%;position:relative;display:grid;place-items:center;
 border:1.5px solid rgba(230,193,128,.85);color:#FFE9B5;font-size:34px;
 box-shadow:0 0 22px rgba(230,193,128,.35),inset 0 0 22px rgba(230,193,128,.16)}
.shop-ringbig:before{content:"";position:absolute;inset:7px;border-radius:50%;border:1px dashed rgba(230,193,128,.45)}
.shop-ringbig:after{content:"";position:absolute;top:-7px;left:50%;width:2px;height:11px;transform:translateX(-50%);
 background:#E6C180;box-shadow:0 0 7px rgba(230,193,128,.9)}
#inspectDesc{color:#E8DCC8;font-size:12.5px;line-height:1.65;margin:2px 0 8px}
#inspectStock{font-size:12px;color:#B9E2B0;margin-bottom:8px}
#inspectStock:before{content:"// ";color:rgba(214,180,126,.45);font:10px ui-monospace,Menlo,monospace}
#inspectQty{display:flex;align-items:center;gap:12px;margin:8px 0 12px;color:#E8DCC8;font-size:13px}
@media(max-width:640px){
#shopBtn{top:auto;bottom:calc(18px + env(safe-area-inset-bottom));right:16px;min-height:52px;padding:12px 18px}
#shopPanel{top:auto;left:0;right:0;bottom:0;width:100vw;height:min(92dvh,92vh);border-left:0;
 border-top:1px solid rgba(223,185,124,.55);
 clip-path:polygon(18px 0,calc(100% - 18px) 0,100% 18px,100% 100%,0 100%,0 18px)}
#shopPanel:before{content:"";width:64px;height:3px;margin:10px auto 0;flex:0 0 auto;
 background:linear-gradient(90deg,transparent,rgba(245,214,150,.9),transparent);box-shadow:0 0 10px rgba(248,205,125,.6)}
#shopHead{padding-top:12px}
#shopBody{padding-bottom:calc(28px + env(safe-area-inset-bottom))}
.shop-btn{min-height:54px}.shop-in{min-height:50px;font-size:16px}#shopTabs button{min-height:44px}}
.shop-mbar{display:none}
@media(max-width:640px){
 #shopPanel{width:100vw}
 .shop-mbar{display:flex;gap:10px;align-items:center;position:sticky;bottom:0;
  margin:14px -18px calc(-28px - env(safe-area-inset-bottom));padding:10px 18px calc(10px + env(safe-area-inset-bottom));
  background:rgba(12,9,6,.97);border-top:1px solid rgba(223,185,124,.28);backdrop-filter:blur(8px)}
 .shop-mbar .mbar-tot{font:800 15px system-ui;color:#FFE9B5;white-space:nowrap}
 .shop-mbar .shop-btn{margin:0;flex:1;min-height:48px}
}
@media(prefers-reduced-motion:reduce){.shop-sys .dots i:first-child{animation:none}}
`;document.head.appendChild(css);
var btn=document.createElement("button");btn.id="shopBtn";document.body.appendChild(btn);
var ov=document.createElement("div");ov.id="shopOverlay";ov.innerHTML='<div id="shopPanel"><div id="shopHead"><div class="shop-sys" aria-hidden="true"><span>SYS // COMMERCE</span><span class="dots"><i></i><i></i><i></i></span><span>ONLINE</span></div><div class="shop-headrow"><div><h2 id="shopTitle">سلة الشراء</h2><small>'+esc(C.storeName||"المتجر")+' · أسعار تجريبية قابلة للتعديل</small></div><button class="shop-x" id="shopClose">✕</button></div><div class="shop-steps" id="shopSteps" aria-hidden="true"></div></div><div id="shopTabs"></div><div id="shopBody"></div></div>';document.body.appendChild(ov);
var body=ov.querySelector("#shopBody"),tabs=ov.querySelector("#shopTabs"),title=ov.querySelector("#shopTitle");
function count(){return cart.reduce(function(s,i){return s+i.qty},0)}
function paintBtn(){btn.innerHTML='<span class="ring">'+count()+'</span> سلة الشراء' }
var __shopHidden=[];
function notifyParentShop(open){
 /* بانل المتجر بيغطي القاعة، فالازرار العايمة بتاعت القاعة متتشافش من وراه */
 var ids=["shopBtn","d5OrdersBtn","basketToggleWrap","guideHelp"];
 try{
  if(open){
   __shopHidden=[];
   ids.forEach(function(id){var e=document.getElementById(id); if(e&&getComputedStyle(e).display!=="none"){__shopHidden.push([e,e.style.display]);e.style.display="none";}});
  }else{
   __shopHidden.forEach(function(p){try{p[0].style.display=p[1]}catch(e){}});
   __shopHidden=[];
  }
 }catch(e){}
 try{ if(window.parent&&window.parent!==window) window.parent.postMessage({type:"shop-state",open:!!open},"*"); }catch(e){}
}
function open(v){view=v||view;ov.classList.add("open");requestQuote();render._v=null;body.scrollTop=0;render();notifyParentShop(true)}
function close(){ov.classList.remove("open");notifyParentShop(false)}
btn.onclick=function(){open("cart")};ov.querySelector("#shopClose").onclick=close;
ov.addEventListener("click",function(e){if(e.target===ov)close()});
var TABS=[["cart","السلة"],["checkout","إتمام الطلب"]];
function render(){
 tabs.innerHTML=TABS.map(function(t){return '<button data-v="'+t[0]+'" class="'+(view===t[0]?"on":"")+'">'+t[1]+'</button>'}).join("");
 tabs.querySelectorAll("button").forEach(function(b){b.onclick=function(){view=b.dataset.v;render();body.scrollTop=0;try{window.scrollTo(0,0)}catch(e){}}});
 var stepIdx={cart:1,checkout:2,done:3}[view]||0;
 ov.querySelector("#shopSteps").innerHTML=stepIdx?("<span>STEP 0"+stepIdx+" / 03</span>"+[1,2,3].map(function(i){return '<i class="'+(i<=stepIdx?"on":"")+'"></i>'}).join("")):'<span>SYS // READY</span><i class="on"></i>';
 title.textContent={cart:"سلة الشراء",checkout:"إتمام الطلب",done:"تأكيد الطلب",track:"طلباتي"}[view]||"المتجر";
 ({cart:vCart,checkout:vCheckout,done:vDone,track:vTrack}[view]||vCart)();
 if(render._v!==view){body.scrollTop=0;render._v=view;try{window.scrollTo(0,0)}catch(e){}}
 paintBtn();
}
function totalsHtml(){
 if(window.__d5Ready===false)return '<div class="shop-card tot"><div class="shop-muted">جاري تحميل الأسعار…</div></div>';
 if(window.__d5Ready===true&&!Object.keys(C.products||{}).length)return '<div class="shop-card tot"><div class="shop-muted">تعذّر تحميل المنتجات — حدّث الصفحة.</div></div>';
 var t=totals();return '<div class="shop-card tot"><div><span>المجموع الفرعي</span><span>'+money(t.sub)+'</span></div>'+(t.disc?'<div><span>الخصم</span><span>-'+money(t.disc)+'</span></div>':"")+'<div><span>الشحن</span><span>'+money(t.shipping)+'</span></div><div><span>الضريبة ('+Math.round((C.taxRate||0)*100)+'٪)</span><span>'+money(t.tax)+'</span></div><div class="grand"><span>الإجمالي</span><span>'+money(t.total)+'</span></div></div>'}
function vCart(){
 if(!cart.length){body.innerHTML='<div class="shop-card" style="text-align:center;padding:34px 16px"><div class="shop-ringbig">◍</div><p>سلتك فاضية لسه.</p><p class="shop-muted">قرّب من أي منتج واضغط عليه، اختار اللون والمقاس، وبعدين «أضف للسلة».</p></div>';return}
 body.innerHTML=cart.map(function(i,idx){return '<div class="shop-card"><div class="shop-row"><div><b>'+esc(i.name)+'</b><div class="shop-muted">'+esc(i.sku||"")+(i.size?" · مقاس "+esc(i.size):"")+(i.colorName?" · "+esc(i.colorName):"")+'</div><div class="shop-gold">'+money(i.price)+'</div></div><div style="text-align:left"><div class="qty"><button data-a="dec" data-i="'+idx+'">−</button><b>'+i.qty+'</b><button data-a="inc" data-i="'+idx+'">+</button></div><div style="margin-top:8px"><button class="del" data-a="del" data-i="'+idx+'">حذف</button></div></div></div></div>'}).join("")
 +'<div class="shop-card"><label class="shop-l">كود الخصم</label><div class="shop-row"><input class="shop-in" id="coupon" style="margin:0" placeholder="WELCOME10"><button class="shop-btn alt" id="applyCoupon" style="width:auto;margin:0;padding:11px 18px">تطبيق</button></div><div class="shop-muted" id="couponMsg">'+(discount?"تم تطبيق خصم "+Math.round(discount*100)+"٪":"")+'</div></div>'
 +totalsHtml()+'<button class="shop-btn" id="goCheckout">إتمام الطلب ←</button><button class="shop-btn alt" id="continueShop">متابعة التسوق</button>'
 +'<div class="shop-mbar"><span class="mbar-tot">'+money(totals().total)+'</span><button class="shop-btn" id="mbarGo">إتمام الطلب ←</button></div>';
 body.querySelectorAll("[data-a]").forEach(function(b){b.onclick=function(){var i=+b.dataset.i;if(b.dataset.a==="del")cart.splice(i,1);else if(b.dataset.a==="inc")cart[i].qty=Math.min(prod(cart[i].name).stock||99,cart[i].qty+1);else{cart[i].qty--;if(cart[i].qty<1)cart.splice(i,1)}save(LS.cart,cart);render();requestQuote()}});
 body.querySelector("#applyCoupon").onclick=function(){couponCode=body.querySelector("#coupon").value.trim().toUpperCase();discount=0;render();requestQuote(function(t){var m=body.querySelector("#couponMsg");if(m)m.textContent=(t&&t.discount>0)?"تم تطبيق خصم "+Math.round((t.discount/t.subtotal)*100)+"٪":"الكود غير صحيح"});};
 body.querySelector("#goCheckout").onclick=function(){view="checkout";render()};
 var mb=body.querySelector("#mbarGo");if(mb)mb.onclick=function(){view="checkout";render()};
 body.querySelector("#continueShop").onclick=close;
}
function vCheckout(){
 if(!cart.length){body.innerHTML='<div class="shop-card">السلة فاضية.</div>';return}
 body.innerHTML='<form id="coForm"><div class="shop-card"><h3 style="margin-top:0;color:#f0d9a8">بيانات العميل والتوصيل</h3>'
 +'<label class="shop-l">الاسم الكامل *</label><input class="shop-in" name="name" placeholder="مثال: محمد أحمد">'
 +'<label class="shop-l">رقم الجوال *</label><input class="shop-in" name="phone" inputmode="tel" placeholder="05xxxxxxxx">'
 +'<label class="shop-l">المدينة *</label><select class="shop-in" name="city">'+((C.cities&&C.cities.length)?C.cities:["الرياض","جدة","مكة المكرمة","المدينة المنورة","الدمام","الخبر","الظهران","بريدة","أبها","تبوك","الطائف","حائل","جيزان","نجران","ينبع","الجبيل","الأحساء","خميس مشيط"]).map(function(c){return '<option value="'+c+'">'+c+'</option>'}).join("")+'<option value="أخرى">أخرى</option></select>'
 +'<div id="cityOtherWrap" style="display:none"><label class="shop-l">اسم المدينة *</label><input class="shop-in" name="cityOther" placeholder="اكتب اسم المدينة"></div>'
 +'<label class="shop-l">العنوان *</label><input class="shop-in" name="address" placeholder="الحي، الشارع، رقم المبنى">'
 +'<label class="shop-l">ملاحظات</label><input class="shop-in" name="notes" placeholder="اختياري"></div>'
 +'<div class="shop-card"><h3 style="margin-top:0;color:#f0d9a8">طريقة التوصيل</h3>'
 +(C.shipping||[]).map(function(s){return '<label class="shop-radio"><input type="radio" name="ship" value="'+s.id+'" '+(shipId===s.id?"checked":"")+'><span><b>'+esc(s.name)+'</b><br><span class="shop-muted">'+money(s.price)+'</span></span></label>'}).join("")+'</div>'
 +'<div class="shop-card"><h3 style="margin-top:0;color:#f0d9a8">طريقة الدفع</h3>'
 +'<label class="shop-radio"><input type="radio" name="pay" value="cod" checked><span><b>الدفع عند الاستلام</b><br><span class="shop-muted">ادفع كاش أو بالشبكة عند وصول الطلب</span></span></label>'
 +'</div>'
 +totalsHtml()+'<button class="shop-btn" type="submit">تأكيد الطلب</button>'
 +'<div class="shop-mbar"><span class="mbar-tot">'+money(totals().total)+'</span><button class="shop-btn" id="mbarConfirm" type="button">تأكيد الطلب</button></div></form>';
 body.querySelectorAll('input[name=ship]').forEach(function(r){r.onchange=function(){shipId=r.value;var y=body.scrollTop;requestQuote();render();body.scrollTop=y}});
 body.querySelector("#coForm").onsubmit=function(e){e.preventDefault();placeOrder(new FormData(e.target))};
 var mc=body.querySelector("#mbarConfirm");if(mc)mc.onclick=function(){var f=body.querySelector("#coForm");if(f&&f.requestSubmit)f.requestSubmit();else if(f)f.onsubmit({preventDefault:function(){},target:f})};
}
function placeOrder(f){
 var t=totals(),num="ANT-"+Date.now().toString(36).toUpperCase().slice(-6)+Math.floor(Math.random()*90+10);
 var order={number:num,date:new Date().toISOString(),status:"جديد",items:JSON.parse(JSON.stringify(cart)),totals:t,shipping:t.shipName,
  customer:{name:f.get("name"),phone:f.get("phone"),email:f.get("email"),city:f.get("city"),address:f.get("address"),notes:f.get("notes")},
  payment:{cod:"الدفع عند الاستلام",transfer:"تحويل بنكي",whatsapp:"واتساب"}[f.get("pay")]||f.get("pay")};
 cart.forEach(function(i){stockOv[i.name]=Math.max(0,prod(i.name).stock-i.qty)});save(LS.stock,stockOv);
 orders.unshift(order);save(LS.orders,orders);lastOrder=order;cart=[];discount=0;save(LS.cart,cart);view="done";render();
 if(f.get("pay")==="whatsapp"){var msg="طلب جديد "+num+"\n"+order.items.map(function(i){return "- "+i.name+" ×"+i.qty}).join("\n")+"\nالإجمالي: "+money(t.total)+"\nالاسم: "+order.customer.name+"\nالجوال: "+order.customer.phone;window.open("https://wa.me/"+(C.whatsapp||"")+"?text="+encodeURIComponent(msg),"_blank")}
}
function invoiceHtml(o){return '<div class="shop-card"><div class="shop-row"><b>فاتورة / تأكيد طلب</b><span class="badge">'+esc(o.status)+'</span></div><p class="shop-muted">رقم الطلب: <b style="color:#fff">'+esc(o.number)+'</b><br>التاريخ: '+new Date(o.date).toLocaleString("ar-EG-u-nu-latn")+'<br>العميل: '+esc(o.customer.name)+' · '+esc(o.customer.phone)+'<br>العنوان: '+esc(o.customer.city)+'، '+esc(o.customer.address)+'<br>التوصيل: '+esc(o.shipping)+' · الدفع: '+esc(o.payment)+'</p><table class="shop-t"><tr><th>المنتج</th><th>الكمية</th><th>السعر</th></tr>'+o.items.map(function(i){return '<tr><td>'+esc(i.name)+(i.size?" ("+esc(i.size)+")":"")+'</td><td>'+i.qty+'</td><td>'+money(i.price*i.qty)+'</td></tr>'}).join("")+'</table><div class="tot"><div><span>المجموع الفرعي</span><span>'+money(o.totals.sub)+'</span></div>'+(o.totals.disc?'<div><span>الخصم</span><span>-'+money(o.totals.disc)+'</span></div>':"")+'<div><span>الشحن</span><span>'+money(o.totals.shipping)+'</span></div><div><span>الضريبة</span><span>'+money(o.totals.tax)+'</span></div><div class="grand"><span>الإجمالي</span><span>'+money(o.totals.total)+'</span></div></div></div>'}
function vDone(){if(!lastOrder){body.innerHTML='<div class="shop-card">لا يوجد طلب حديث.</div>';return}
 body.innerHTML='<div style="text-align:center;padding:10px"><div class="shop-ringbig">✓</div><h3 style="color:#f0d9a8">تم استلام طلبك بنجاح</h3><p class="shop-muted">احتفظ برقم الطلب للتتبع</p></div>'+invoiceHtml(lastOrder)
 +'<button class="shop-btn" onclick="window.print()">طباعة الفاتورة</button><button class="shop-btn alt" id="doneTrack">تتبع الطلب</button><button class="shop-btn alt" id="doneShop">متابعة التسوق</button>';
 body.querySelector("#doneTrack").onclick=function(){view="track";render()};body.querySelector("#doneShop").onclick=close;}
function vTrack(){
 if(window.__d5MyOrders){window.__d5MyOrders(body);return}
 body.innerHTML='<div class="shop-card shop-muted">طلباتي مش متاحة دلوقتي.</div>'}
function vPolicies(){}
function vAdmin(){}
/* ---- ربط بطاقة فحص المنتج ---- */
var qty=1;
function colorName(hex){var map={"#141414":"أسود","#e8dcc8":"كريمي","#7a1f1f":"عنابي","#a31621":"أحمر","#8a5a33":"بني فاتح","#f2c6d8":"وردي","#5a3a28":"بني","#c9a86a":"ذهبي","#b3202c":"أحمر","#f2f2f2":"أبيض","#1f3a5f":"كحلي","#6b7280":"رمادي","#1f4e79":"أزرق","#6b4226":"بني","#3a3f44":"رمادي غامق","#9aa0a6":"فضي","#e86a1f":"برتقالي"};return map[(hex||"").toLowerCase()]||hex}
function currentName(){var t=document.getElementById("inspectCardTitle");return t?t.textContent.trim():""}
function syncInspect(){
 var name=currentName(),p=prod(name);if(!name||!(C.products||{})[name])return;
 var card0=document.getElementById("inspectCard");if(card0&&card0.dataset.shopName===name&&document.getElementById("inspectQty"))return;if(card0)card0.dataset.shopName=name;
 var price=document.getElementById("inspectCardPrice");
 if(price)price.innerHTML=money(p.price)+(p.oldPrice?' <s style="color:#9c8c6d;font-size:13px">'+money(p.oldPrice)+'</s>':"");
 var card=document.getElementById("inspectCard");if(!card)return;
 var desc=document.getElementById("inspectDesc");
 if(!desc){desc=document.createElement("div");desc.id="inspectDesc";price.parentNode.insertBefore(desc,price.nextSibling)}
 desc.textContent=p.desc+" · رمز المنتج: "+p.sku;
 var st=document.getElementById("inspectStock");
 if(!st){st=document.createElement("div");st.id="inspectStock";desc.parentNode.insertBefore(st,desc.nextSibling)}
 st.textContent=p.stock>0?("متوفر · باقي "+p.stock+" قطعة"):"غير متوفر حاليًا";st.style.color=p.stock>0?"#b9e2b0":"#ff9d8a";
 var q=document.getElementById("inspectQty");
 if(!q){q=document.createElement("div");q.id="inspectQty";q.innerHTML='<span>الكمية</span><span class="qty"><button type="button" id="qDec">−</button><b id="qVal">1</b><button type="button" id="qInc">+</button></span>';
  var add=document.getElementById("inspectAddBtn");add.parentNode.insertBefore(q,add);
  q.querySelector("#qDec").onclick=function(){qty=Math.max(1,qty-1);q.querySelector("#qVal").textContent=qty};
  q.querySelector("#qInc").onclick=function(){qty=Math.min(prod(currentName()).stock||1,qty+1);q.querySelector("#qVal").textContent=qty};}
 qty=1;var qv=document.getElementById("qVal");if(qv)qv.textContent="1";
 var addBtn=document.getElementById("inspectAddBtn");if(addBtn)addBtn.disabled=p.stock<1;
}
new MutationObserver(function(){syncInspect()}).observe(document.body,{childList:true,subtree:true,characterData:true});
document.addEventListener("click",function(e){
 var add=document.getElementById("inspectAddBtn");
 if(!add||e.target!==add)return;
 var name=currentName(),p=prod(name);if(!(C.products||{})[name])return;
 if(p.stock<1){add.textContent="غير متوفر";return}
 var sizeEl=document.querySelector("#inspectSizeBtns .selected");
 var sw=document.querySelector("#inspectSwatches .swatch.active");
 var size=sizeEl?sizeEl.textContent.trim():"قياس موحد";
 var color=sw?colorName(sw.style.backgroundColor||""):"";
 /* تحويل rgb إلى اسم تقريبي */
 if(sw){var m=/rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(sw.style.backgroundColor||"");if(m){var hex="#"+m.slice(1).map(function(x){return(+x).toString(16).padStart(2,"0")}).join("");color=colorName(hex)}}
 var key=name+"|"+size+"|"+color;
 var ex=cart.find(function(i){return i.key===key});
 if(ex)ex.qty=Math.min(p.stock,ex.qty+qty);else cart.push({key:key,name:name,sku:p.sku,price:p.price,qty:qty,size:size,colorName:color});
 save(LS.cart,cart);paintBtn();
 add.textContent="✓ أُضيف للسلة ("+count()+")";add.classList.add("added");
 setTimeout(function(){add.textContent="أضف للسلة";add.classList.remove("added")},650);
},true);
paintBtn();syncInspect();
try{var q=new URLSearchParams(location.search);
 if(q.get("demo")==="1"&&!cart.length){cart=[{key:"demo1",name:"حذاء أبيض جلد",sku:"SH-SN-WHT",price:499,qty:1,size:"42",colorName:"أبيض"},{key:"demo2",name:"شنطة جلد سوداء",sku:"BG-HB-BLK",price:899,qty:1,size:"قياس موحد",colorName:"أسود"}];save(LS.cart,cart);paintBtn()}
 if(q.get("shop"))setTimeout(function(){open(q.get("shop"))},600);
}catch(e){}
document.addEventListener("d5:ready",function(){srvTotals=null;if(ov.classList.contains("open")){requestQuote();render()}});
window.__commerce={open:open,get cart(){return cart},get orders(){return orders}};
})();
