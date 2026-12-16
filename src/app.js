if (!window.__northlineInitialized) {
window.__northlineInitialized=true;
'use strict';
const $=s=>document.querySelector(s);
const svg=path=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
const heart=svg('<path d="M20.8 8.8c0 4-8.8 10-8.8 10S3.2 12.8 3.2 8.8c0-5.1 6.8-6.2 8.8-1.5 2-4.7 8.8-3.6 8.8 1.5Z"/>');
const bag=svg('<path d="M4 8h16l1 13H3L4 8Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/>');
let catalog=[
{id:1,name:'Studio Wireless Headphones',category:'Technology',type:'Audio',desc:'Over-ear · Matte black',price:14990,old:18990,new:false,img:'headphones',detail:'A refined over-ear headphone design with soft cushioned ear cups, a flexible padded headband and a timeless matte black finish.'},
{id:2,name:'Core Stainless Smartwatch',category:'Technology',type:'Wearables',desc:'Silver stainless steel',price:12990,new:true,img:'watch',detail:'A streamlined watch design featuring a polished stainless steel bracelet and an understated black display.'},
{id:3,name:'Everyday Court Sneaker',category:'Fashion',type:'Footwear',desc:'White · Low-top silhouette',price:7490,old:8990,img:'sneaker',detail:'A classic low-top silhouette designed to pair effortlessly with your everyday wardrobe.'},
{id:4,name:'The Avenue Shoulder Bag',category:'Fashion',type:'Accessories',desc:'Structured · Taupe',price:8990,new:true,img:'handbag',detail:'A structured shoulder bag with a minimal profile, elegantly finished in a warm neutral taupe.'},
{id:5,name:'Arc Table Lamp',category:'Home & living',type:'Lighting',desc:'Ceramic · Soft ivory',price:5990,new:true,img:'lamp',detail:'A sculptural ceramic table lamp with a soft ivory finish and a gently rounded shade.'},
{id:6,name:'Transit Daypack',category:'Travel',type:'Bags & luggage',desc:'Forest green · Compact',price:6990,img:'backpack',detail:'A versatile compact daypack with considered storage and a clean, practical silhouette.'},
{id:7,name:'Pulse Portable Speaker',category:'Technology',type:'Audio',desc:'Wireless · Charcoal',price:5490,old:6990,img:'speaker',detail:'A compact, understated portable speaker with a durable-looking charcoal finish.'},
{id:8,name:'Daily Hydration Serum',category:'Beauty',type:'Skin care',desc:'Glass bottle · 30 ml',price:2490,img:'serum',detail:'A sample beauty product concept in a minimalist glass bottle. Formal ingredients and usage instructions will be provided with the real product.'},
{id:9,name:'Slim Aluminium Notebook',category:'Technology',type:'Computing',desc:'Silver · Slim profile',price:129990,img:'laptop',detail:'A sleek aluminium notebook computer concept with a thin profile and minimalist silver finish.'}
];
let categories=[['Technology','headphones'],['Fashion','handbag'],['Home & living','lamp'],['Travel','backpack'],['Beauty','serum']];
let filters=['All','Technology','Fashion','Home & living','Travel','Beauty','New arrivals','Offers'];
const money=n=>'Rs. '+Number(n).toLocaleString('en-PK');
const assetMap=Object.fromEntries(Array.from(document.querySelectorAll('img[data-asset]')).map(img=>[img.dataset.asset,img.getAttribute('src')]));
const asset=name=>/^upload\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(name)?'/media/'+name.slice(7):assetMap[name]||('/assets/'+name+'.jpg');
const image=p=>asset(p.img);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(key,fallback){try{return JSON.parse(localStorage.getItem('northline-'+key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem('northline-'+key,JSON.stringify(value))}catch{}}
function cleanIds(v,max=100){return Array.isArray(v)?[...new Set(v.map(Number).filter(id=>catalog.some(p=>p.id===id)))].slice(0,max):[]}
function cleanCart(v){return Object.fromEntries(Object.entries(v&&typeof v==='object'?v:{}).filter(([id,n])=>catalog.some(p=>p.id===Number(id))&&Number.isInteger(n)&&n>0).map(([id,n])=>[id,Math.min(n,99)]))}
let cart=read('cart',{});if(!cart||typeof cart!=='object')cart={};let wishes=Array.isArray(read('wishes',[]))?read('wishes',[]):[],orders=[];
let serverReady=false,initialized=false,live=false,promoEnabled=false,isAdmin=false,signedIn=false,checkoutKey=typeof read('checkoutKey','')==='string'?read('checkoutKey',''):'',submitting=false,firstLoad=true;
let compare=Array.isArray(read('compare',[]))?read('compare',[]):[],recent=Array.isArray(read('recent',[]))?read('recent',[]):[],contact={},promo=read('promo','')==='NORTH10'?'NORTH10':'';
if(!contact||typeof contact!=='object')contact={};
let category='All',query='',sort='featured',priceRange='all',drawerMode='',toastTimer;
const get=id=>catalog.find(p=>p.id===Number(id));
const qty=()=>Object.entries(cart).reduce((a,[id,n])=>a+(get(id)&&Number.isInteger(n)&&n>0?n:0),0);
const subtotal=()=>Object.entries(cart).reduce((a,[id,n])=>a+(get(id)?.price||0)*n,0);
const delivery=()=>subtotal()===0||subtotal()>=15000?0:250;
const discount=()=>promoEnabled&&promo==='NORTH10'?Math.round(subtotal()*.10):0;
const total=()=>subtotal()-discount()+delivery();
function toast(message){clearTimeout(toastTimer);if($('#modal').open){$('#toast').hidden=true;$('#modal-status').textContent=message;toastTimer=setTimeout(()=>$('#modal-status').textContent='',2600)}else{$('#toast').textContent=message;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,2600)}}
function sync(){if(serverReady&&!qty())promo='';save('cart',cart);save('checkoutKey',checkoutKey);save('wishes',wishes);save('promo',promo);save('compare',compare);save('recent',recent);$('#compare-count').textContent=compare.length;$('#bag-count').textContent=qty();$('#wish-count').textContent=wishes.length;$('#wish-count').hidden=!wishes.length}
function productCard(p){const saved=wishes.includes(p.id),compared=compare.includes(p.id);return '<article class="product-card"><div class="product-image-wrap"><button class="product-media" data-product="'+p.id+'" aria-label="View '+esc(p.name)+'"><img src="'+image(p)+'" data-asset="'+p.img+'" alt="'+esc(p.name)+'"><span class="product-flags">'+(p.old?'<span class="flag sale">-'+Math.round((p.old-p.price)/p.old*100)+'%</span>':p.new?'<span class="flag">NEW</span>':'')+'</span></button><button class="wish '+(saved?'saved':'')+'" data-wish="'+p.id+'" aria-label="'+(saved?'Remove from':'Add to')+' wishlist" aria-pressed="'+saved+'">'+heart+'</button></div><div class="product-info"><p class="product-type">'+esc(p.type)+'</p><button class="product-name" data-product="'+p.id+'">'+esc(p.name)+'</button><p class="product-desc">'+esc(p.desc)+'</p><div class="price-row"><span class="price">'+money(p.price)+'</span>'+(p.old?'<span class="price-old">'+money(p.old)+'</span>':'')+'</div><button class="add-to-bag" data-add="'+p.id+'" '+(p.stock===0?'disabled':'')+'>'+bag+' '+(p.stock===0?'Out of stock':'Add to bag')+'</button><button class="compare-toggle '+(compared?'selected':'')+'" data-compare="'+p.id+'" aria-pressed="'+compared+'">'+(compared?'✓ Added to comparison':'+ Compare product')+'</button></div></article>'}
function render(){
let list=catalog.filter(p=>(category==='All'||category==='New arrivals'&&p.new||category==='Offers'&&p.old||p.category===category)&&(!query||(p.name+' '+p.category+' '+p.type+' '+p.desc).toLowerCase().includes(query.toLowerCase()))&&(priceRange==='all'||p.price<Number(priceRange)));
if(sort==='low') list.sort((a,b)=>a.price-b.price);if(sort==='high')list.sort((a,b)=>b.price-a.price);if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));if(sort==='new')list.sort((a,b)=>Number(!!b.new)-Number(!!a.new));
$('#product-grid').innerHTML=list.map(productCard).join('');$('#empty').hidden=!!list.length;$('#results').textContent=list.length+' product'+(list.length===1?'':'s');
$('#product-title').textContent=query?'Search results':category==='All'?'Discover our collection':category;
$('#product-subtitle').textContent=query?'Showing results for “'+query+'”':category==='All'?'Selected essentials, designed for everyday life.':'Explore the '+category.toLowerCase()+' collection.';
$('#filters').innerHTML=filters.map(c=>'<button data-category="'+esc(c)+'" class="'+(category===c?'active':'')+'">'+(c==='All'?'All products':esc(c))+'</button>').join('');
document.querySelectorAll('#main-nav [data-category]').forEach(b=>b.classList.toggle('active',b.dataset.category===category));
$('#clear-search').hidden=!query;sync();renderRecent();
}
function chooseCategory(c){category=c;query='';priceRange='all';$('#price-range').value='all';$('#search').value='';render();$('#products').scrollIntoView({behavior:'smooth'})}
function add(id,n=1){id=Number(id);if(!get(id))return;const available=get(id).stock;if(available===0){toast('Out of stock');return}if(Number.isInteger(available)&&(cart[id]||0)+n>available){toast('Only '+available+' available');return}cart[id]=Math.min(99,(Number(cart[id])||0)+n);checkoutKey='';sync();if(drawerMode==='bag')renderDrawer();toast(get(id).name+' added to your bag')}
function toggleWish(id){id=Number(id);if(!get(id))return;if(wishes.includes(id)){wishes=wishes.filter(x=>x!==id);toast('Removed from wishlist')}else{wishes.push(id);toast('Saved to wishlist')}render();if(drawerMode==='wishlist')renderDrawer()}
function drawerOpen(mode){drawerMode=mode;$('#drawer').setAttribute?.('aria-label',mode==='bag'?'Shopping bag':'Wishlist');$('#overlay').hidden=false;$('#drawer').hidden=false;document.body.style.overflow='hidden';renderDrawer();$('#drawer-close').focus()}
function drawerClose(){drawerMode='';$('#drawer').hidden=true;$('#overlay').hidden=true;document.body.style.overflow=''}
function lineItem(p,n,mode){return '<article class="line-item"><img src="'+image(p)+'" alt="'+esc(p.name)+'"><div><h3>'+esc(p.name)+'</h3><p>'+money(p.price)+'</p>'+(mode==='bag'?'<div class="quantity"><button data-adjust="'+p.id+'" data-delta="-1" aria-label="Decrease quantity">−</button><span>'+n+'</span><button data-adjust="'+p.id+'" data-delta="1" aria-label="Increase quantity">+</button></div>':'<button class="add-to-bag" data-add="'+p.id+'" '+(p.stock===0?'disabled':'')+'>'+bag+' Add to bag</button>')+'</div><button class="remove" '+(mode==='bag'?'data-remove':'data-wish')+'="'+p.id+'">Remove</button></article>'}
function renderDrawer(){const content=$('#drawer-content'),foot=$('#drawer-footer');foot.innerHTML='';if(drawerMode==='bag'){
$('#drawer-title').textContent='Shopping bag ('+qty()+')';
if(!qty()){content.innerHTML='<div class="drawer-empty">'+bag+'<h3>Your bag is empty</h3><p>Discover something you love.</p><button class="primary" data-close-drawer>Continue shopping</button></div>';return}
content.innerHTML=Object.entries(cart).filter(([id])=>get(id)).map(([id,n])=>lineItem(get(id),n,'bag')).join('');
foot.innerHTML='<form id="coupon-form" class="coupon-form"><label for="coupon">Promo code <span>'+(promoEnabled?'NORTH10 available':'Promotions disabled')+'</span></label><div><input id="coupon" name="coupon" value="'+esc(promo)+'" placeholder="Enter code" maxlength="20" autocomplete="off"><button class="outline" type="submit">Apply</button></div>'+(promo?'<button class="text-button" type="button" data-remove-promo>Remove discount</button>':'')+'</form><div class="summary-row"><span>Subtotal</span><strong>'+money(subtotal())+'</strong></div>'+(discount()?'<div class="summary-row discount-row"><span>NORTH10 (10%)</span><span>−'+money(discount())+'</span></div>':'')+'<div class="summary-row"><span>Estimated delivery</span><span>'+(delivery()?money(delivery()):'Free')+'</span></div><div class="summary-row total"><span>Estimated total</span><span>'+money(total())+'</span></div><button class="primary" id="checkout-button">Proceed to checkout</button><button class="outline whatsapp-outline" data-share-cart>Share bag via WhatsApp</button><button class="outline" data-close-drawer>Continue shopping</button>';
$('#coupon-form').addEventListener('submit',e=>{e.preventDefault();const code=$('#coupon').value.trim().toUpperCase();if(!promoEnabled||code!=='NORTH10'){toast('Promo code is not valid');return}promo=code;sync();renderDrawer();toast('Discount applied')});
}else{
$('#drawer-title').textContent='Wishlist ('+wishes.length+')';content.innerHTML=wishes.length?wishes.map(id=>get(id)).filter(Boolean).map(p=>lineItem(p,1,'wishlist')).join(''):'<div class="drawer-empty">'+heart+'<h3>Your wishlist is empty</h3><p>Save your favourites as you browse.</p><button class="primary" data-close-drawer>Explore collection</button></div>';
}}
function modal(title,content){$('#modal-status').textContent='';$('#modal-title').textContent=title;$('#modal-content').innerHTML=content;const d=$('#modal');if(!d.open)d.showModal()}
function productDetail(id){const p=get(id);if(!p)return;recent=[p.id,...recent.filter(x=>x!==p.id)].slice(0,5);sync();renderRecent();modal('Product details','<div class="detail"><img src="'+image(p)+'" alt="'+esc(p.name)+'"><div><span class="product-type">'+esc(p.category)+' / '+esc(p.type)+'</span><h2>'+esc(p.name)+'</h2><p>'+esc(p.desc)+'</p><div class="price-row"><span class="price">'+money(p.price)+'</span>'+(p.old?'<span class="price-old">'+money(p.old)+'</span>':'')+'</div><p>'+esc(p.detail)+'</p><div class="notice">'+(serverReady&&initialized?(p.stock===0?'Out of stock':esc(p.stock)+' available · SKU '+esc(p.sku||'')):'Preview product · inventory is not initialized')+'</div><button class="primary" data-add="'+p.id+'" '+(p.stock===0?'disabled':'')+'>'+(p.stock===0?'Out of stock':'Add to bag')+'</button><button class="outline" style="width:100%;margin-top:10px" data-detail-wish="'+p.id+'">'+(wishes.includes(p.id)?'Remove from wishlist':'Save to wishlist')+'</button><div class="detail-actions"><button class="outline" data-compare-detail="'+p.id+'">'+(compare.includes(p.id)?'Remove from comparison':'Compare product')+'</button><button class="outline" data-share-product="'+p.id+'">Share product</button></div></div></div>')}
async function api(path,options={}){
  const r=await fetch(path,{credentials:'same-origin',...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})}});
  let data;try{data=await r.json()}catch{throw new Error('Store service unavailable. Try again.')}
  if(!r.ok)throw new Error(data.error||'Request failed.');return data
}
async function loadServer(){
  try{
    const d=await api('/api/catalog');serverReady=true;initialized=d.initialized;live=d.live;promoEnabled=d.promoEnabled;isAdmin=d.isAdmin;signedIn=d.signedIn;contact=d.contact||{};
    if(initialized){catalog=d.products;categories=[...new Set(catalog.map(p=>p.category))].map(c=>[c,catalog.find(p=>p.category===c).img]);filters=['All',...categories.map(c=>c[0]),'New arrivals','Offers'];cart=cleanCart(cart);wishes=cleanIds(wishes);compare=cleanIds(compare,3);recent=cleanIds(recent,5);for(const id in cart){const max=get(id)?.stock||0;if(cart[id]>max)cart[id]=max;if(!cart[id])delete cart[id]}}
    if(!promoEnabled)promo='';
    $('#admin-link').hidden=!isAdmin;$('#store-mode').textContent=live?'Pakistan · Northline store':'Pakistan · Test mode';
    $('#store-notice').hidden=initialized&&live;$('#store-notice').innerHTML=initialized?(live?'':'Test mode: orders are saved centrally, but no real payment or fulfillment should be arranged.'):'Inventory has not been initialized. '+(isAdmin?'<a href="/admin">Open Admin Panel to add inventory.</a>':'Please check back later.');
    renderCategories();render();
    if(firstLoad&&window.location){firstLoad=false;const id=new URLSearchParams(window.location.search).get('product');if(id&&get(id))productDetail(id)}
  }catch(e){$('#store-mode').textContent='Pakistan · Store preview';$('#store-notice').hidden=false;$('#store-notice').textContent='The central catalog is temporarily unavailable. Checkout is disabled until the service reconnects.'}
}
function newCheckoutKey(){return typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'checkout-'+Date.now()+'-'+Math.random().toString(36).slice(2)}
function checkout(){
  if(!qty())return;
  drawerClose();
  if(!serverReady||!initialized){modal('Checkout unavailable','<div class="info-content"><p>Initialize the central catalog or retry after the service connects.</p>'+(isAdmin?'<a class="primary link-button" href="/admin">Open Admin Panel</a>':'')+'</div>');return}
  if(!signedIn){modal('Sign in to checkout','<div class="info-content"><p>Sign in to keep your orders private and accessible across devices.</p><a class="primary link-button" href="/signin-with-chatgpt?return_to=%2F" target="_top">Sign in with ChatGPT</a></div>');return}
  if(!checkoutKey){checkoutKey=newCheckoutKey();save('checkoutKey',checkoutKey)}
  modal('Checkout','<form class="checkout" id="checkout-form"><div class="form-fields"><div class="notice">'+(live?'Order request will be saved centrally. Bank Alfalah card payment link will appear after the merchant attaches it. No card details are collected here.':'Test mode: use sample details. This order is saved centrally, but no real payment or fulfillment should take place.')+'</div><label>Full name<input name="name" required minlength="2" maxlength="120" autocomplete="name" placeholder="Customer name"></label><label>Phone number<input name="phone" required type="tel" maxlength="35" autocomplete="tel" placeholder="+92 300 0000000"></label><label>City<input name="city" required maxlength="100" autocomplete="address-level2" placeholder="Lahore"></label><label>Delivery address<textarea name="address" required rows="3" maxlength="500" autocomplete="street-address" placeholder="Delivery address"></textarea></label><label>Payment method<input value="Bank Alfalah · Card payment link" readonly></label>'+(!live?'<label class="check-label"><input type="checkbox" name="test_ack" required> I understand this is a test order.</label>':'')+'<p id="checkout-error" class="form-error" role="alert"></p></div><aside class="checkout-summary"><h3>Order summary</h3>'+Object.entries(cart).filter(([id])=>get(id)).map(([id,n])=>'<div class="summary-row"><span>'+esc(get(id).name)+' × '+n+'</span><span>'+money(get(id).price*n)+'</span></div>').join('')+(discount()?'<div class="summary-row discount-row"><span>Promo discount</span><span>−'+money(discount())+'</span></div>':'')+'<div class="summary-row"><span>Delivery</span><span>'+(delivery()?money(delivery()):'Free')+'</span></div><div class="summary-row total"><span>Estimated total</span><span>'+money(total())+'</span></div><button type="submit" class="primary" id="submit-order">'+(live?'Request order & payment link':'Create test order')+'</button><p class="product-type">Total and stock are validated by the server.</p></aside></form>');
  $('#checkout-form').addEventListener('submit',async e=>{
    e.preventDefault();if(submitting)return;submitting=true;const btn=$('#submit-order');btn.disabled=true;btn.textContent='Saving order…';const form=new FormData(e.currentTarget);
    try{const d=await api('/api/orders',{method:'POST',body:JSON.stringify({items:Object.entries(cart).map(([id,qty])=>({id:Number(id),qty})),promo,checkout_key:checkoutKey,name:form.get('name'),phone:form.get('phone'),city:form.get('city'),address:form.get('address'),test_ack:form.get('test_ack')==='on'})});cart={};promo='';checkoutKey='';sync();displayOrder(d.order);loadServer()}
    catch(e){$('#checkout-error').textContent=e.message;btn.disabled=false;btn.textContent=live?'Request order & payment link':'Create test order'}finally{submitting=false}
  })
}
function orderSummary(o){
  const status={pending_payment:'Pending payment',confirmed:'Confirmed',processing:'Processing',shipped:'Shipped',delivered:'Delivered',cancelled:'Cancelled'};
  const ps={awaiting_link:'Awaiting merchant payment link',awaiting_payment:'Awaiting bank payment',paid:'Payment verified by merchant'};
  const safeLink=o.payment_url&&/^https:\/\/([a-z0-9-]+\.)*bankalfalah\.com(?:\/|$)/i.test(o.payment_url);
  return '<article class="tracking-card"><h3>'+esc(o.id)+'</h3><p>'+(o.is_test?'Test order · ':'')+esc(status[o.status]||o.status)+' · '+esc(ps[o.payment_status]||o.payment_status)+'</p><div class="order-lines">'+(o.items||[]).map(i=>'<div class="summary-row"><span>'+esc(i.name)+' × '+i.quantity+'</span><strong>'+money(i.unit_price*i.quantity)+'</strong></div>').join('')+'</div><div class="summary-row"><span>Delivery</span><span>'+money(o.shipping)+'</span></div><div class="summary-row"><span>Discount</span><span>−'+money(o.discount)+'</span></div><div class="summary-row total"><span>Total</span><strong>'+money(o.total)+'</strong></div>'+(o.tracking_number?'<p>Courier: '+esc(o.tracking_carrier)+' · Tracking: '+esc(o.tracking_number)+'</p>':'')+(o.status==='pending_payment'&&o.payment_status==='awaiting_payment'&&safeLink?'<a class="primary link-button" href="'+esc(o.payment_url)+'" target="_blank" rel="noopener noreferrer">'+(o.is_test?'Open Bank Alfalah sandbox':'Pay securely at Bank Alfalah')+'</a><p>Payment is confirmed only after the merchant verifies the transaction.</p>':o.status==='pending_payment'?'<div class="notice">Bank payment link is not attached yet. Check this order later.</div>':'')+'</article>'
}
function displayOrder(o){modal('Order '+(o.is_test?'(test)':'received'),'<div class="info-content"><p>Your order request is stored in the central database.</p>'+orderSummary(o)+'<button class="outline" data-info="Order history">My orders</button></div>')}
const standaloneAuth=false;
async function showInfo(title){
  if(title==='Your account'||title==='Order history'){
    if(standaloneAuth&&!signedIn){modal(title,'<div class="info-content"><p>Sign in to view your private orders and account.</p><a class="primary link-button" href="/auth/login?return_to=%2F">Sign in with Google</a></div>');return}
    modal(title,'<div class="info-content"><p>Loading your orders…</p></div>');
    try{const d=await api('/api/orders');orders=d.orders;modal(title,'<div class="info-content"><p>Your orders are private to your signed-in account and stored centrally.</p><div class="order-history">'+(orders.length?orders.map(o=>'<article><h3>'+esc(o.id)+'</h3><p>'+(o.is_test?'Test order · ':'')+esc(o.status.replaceAll('_',' '))+' · '+money(o.total)+'</p><div class="history-actions"><button class="outline" data-track-id="'+esc(o.id)+'">View order</button><button class="outline" data-share-order="'+esc(o.id)+'">Share summary</button></div></article>').join(''):'<p>No orders yet.</p>')+'</div>'+(standaloneAuth?'<a class="outline link-button" href="/auth/account">Account settings &amp; sign out</a>':'')+'<button class="outline" data-dismiss>Continue shopping</button></div>')}catch(e){modal(title,'<div class="info-content"><p>'+esc(e.message)+'</p></div>')}return
  }
  if(title==='Delivery information')modal(title,'<div class="info-content"><h3>Delivery options</h3><p>Rs. 250 delivery, free for orders of Rs. 15,000 or more before discounts. Actual courier and tracking are managed by the store administrator.</p></div>');
  else if(title==='Returns information')modal(title,'<div class="info-content"><h3>Returns and exchanges</h3><p>The store will publish its final return and refund policy before accepting live orders. Contact customer support about any order.</p></div>');
  else modal(title,'<div class="info-content"><h3>How can we help?</h3><p>Review your orders, payment link and tracking status, or contact the store.</p><div class="share-grid"><button class="outline" data-info="Order history">Order history</button><button class="outline" data-info="Delivery information">Delivery</button><button class="outline" data-info="Returns information">Returns</button><button class="outline" data-social="whatsapp">WhatsApp</button><button class="outline" data-faq>FAQ</button></div></div>')
}
const SITE_URL=window.location?.origin?window.location.origin+'/':'https://northline-commerce-aslam.muhammad-asl-3816.chatgpt.site/';
const SOCIALS=[
  ['whatsapp','WhatsApp','Business number with country code','+92 300 0000000'],
  ['facebook','Facebook','Facebook page URL','https://www.facebook.com/your-page'],
  ['instagram','Instagram','Instagram profile URL','https://www.instagram.com/your-profile'],
  ['tiktok','TikTok','TikTok profile URL','https://www.tiktok.com/@your-profile'],
  ['youtube','YouTube','YouTube channel URL','https://www.youtube.com/@your-channel'],
  ['x','X','X profile URL','https://x.com/your-profile']
];
const HOSTS={facebook:['facebook.com','fb.com'],instagram:['instagram.com'],tiktok:['tiktok.com'],youtube:['youtube.com','youtu.be'],x:['x.com','twitter.com']};
function validContact(key,value){
  value=String(value??'').trim();
  if(!value)return '';
  if(key==='whatsapp'){
    const digits=value.replace(/[\s()+-]/g,'');
    return /^[1-9]\d{6,14}$/.test(digits)?digits:null;
  }
  try{
    const u=new URL(value);
    if(u.protocol!=='https:'||u.username||u.password||u.port||!HOSTS[key]?.some(h=>u.hostname===h||u.hostname.endsWith('.'+h))||u.pathname==='/'||!u.pathname)return null;
    return u.href;
  }catch{return null}
}
function configured(key){return validContact(key,contact[key])||''}
function openExternal(url){window.open(url,'_blank','noopener,noreferrer')}
function whatsapp(text,recipient=''){const n=validContact('whatsapp',recipient)||'';openExternal('https://wa.me/'+n+'?text='+encodeURIComponent(text))}
function shareLink(id){return id?SITE_URL+'?product='+encodeURIComponent(id):SITE_URL}
function shareMessage(id){const p=get(id);return p?'Check out '+p.name+' — '+money(p.price)+' at Northline. '+shareLink(p.id):'Explore the Northline store: '+SITE_URL}
function sharePanel(id){const p=get(id);modal(p?'Share '+p.name:'Share Northline','<div class="info-content"><p>Share '+(p?'this product':'the store')+' with someone you choose. The link is private until store access is enabled for customers.</p><div class="share-grid"><button class="share-option whatsapp-outline" data-share-platform="whatsapp" data-share-id="'+(p?p.id:'')+'">WhatsApp</button><button class="share-option" data-share-platform="facebook" data-share-id="'+(p?p.id:'')+'">Facebook</button><button class="share-option" data-share-platform="x" data-share-id="'+(p?p.id:'')+'">X</button><button class="share-option" data-copy-share="'+(p?p.id:'')+'">Copy link</button></div><div class="share-url"><label for="share-url">Shareable link</label><input id="share-url" readonly value="'+esc(shareLink(p?.id))+'"></div></div>')}
function sharePlatform(platform,id){const url=shareLink(id),message=shareMessage(id);if(platform==='whatsapp')whatsapp(message);if(platform==='facebook')openExternal('https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(url));if(platform==='x')openExternal('https://twitter.com/intent/tweet?text='+encodeURIComponent(message))}
async function copyText(value){
  try{if(typeof navigator!=='undefined'&&navigator.clipboard){await navigator.clipboard.writeText(value);toast('Copied to clipboard');return}}catch{}
  const field=$('#share-url');if(field){field.select?.();toast('Select and copy the displayed link')}
}
function cartMessage(){return 'Northline — shopping bag\n'+Object.entries(cart).map(([id,n])=>get(id).name+' × '+n+' — '+money(get(id).price*n)).join('\n')+'\nSubtotal: '+money(subtotal())+(discount()?'\nDiscount: −'+money(discount()):'')+'\nDelivery: '+(delivery()?money(delivery()):'Free')+'\nEstimated total: '+money(total())+'\n'+SITE_URL}
function orderMessage(o){return 'Northline — '+(o.is_test?'test ':'')+'order '+o.id+'\n'+(o.items||[]).map(i=>i.name+' × '+i.quantity).join('\n')+'\nTotal: '+money(o.total)+'\n'+SITE_URL}
function showSocial(key){
  if(key==='whatsapp'){
    const number=configured(key);
    modal('WhatsApp support','<div class="info-content"><div class="contact-feature"><span class="contact-icon">WA</span><div><h3>Chat with Northline</h3><p>'+ (number?'Your business WhatsApp is configured for this store.':'Business WhatsApp is not configured yet. You can still share products and your bag with a recipient you choose.')+'</p></div></div><div class="share-grid">'+(number?'<button class="primary whatsapp-primary" data-wa-chat>Open WhatsApp chat</button>':'<button class="outline" data-settings>Set up business WhatsApp</button>')+'<button class="outline" data-share-store>Share store</button>'+(qty()?'<button class="outline" data-share-cart>Share bag summary</button>':'')+'<button class="outline" data-info="Help centre">Help centre</button></div><div class="notice">WhatsApp opens in a separate tab. Messages are not sent automatically.</div></div>');return
  }
  const item=SOCIALS.find(x=>x[0]===key);if(!item)return;
  const url=configured(key);
  modal(item[1],'<div class="info-content"><h3>'+item[1]+' business profile</h3><p>'+(url?'The profile is configured for this store.':'No business page is configured yet. The administrator can add it in setup.')+'</p><div class="share-grid">'+(url?'<button class="primary" data-open-profile="'+key+'">Visit business profile</button>':'<button class="primary" data-settings>Set up '+item[1]+'</button>')+((key==='facebook'||key==='x')?'<button class="outline" data-share-platform="'+key+'" data-share-id="">Share Northline</button>':'<button class="outline" data-share-store>Share or copy store link</button>')+'</div></div>')
}
function settings(){
  modal('Business contact setup','<div class="info-content"><p>Social media and WhatsApp are managed centrally, so every customer sees the same information.</p>'+(isAdmin?'<a class="primary link-button" href="/admin#settings">Open Admin Settings</a>':'<p>Only the store administrator can change contact details.</p>')+'</div>')
}
function toggleCompare(id){id=Number(id);if(!get(id))return;if(compare.includes(id))compare=compare.filter(x=>x!==id);else if(compare.length<3)compare.push(id);else{toast('Compare up to 3 products at a time');return}render();toast(compare.includes(id)?'Added to comparison':'Removed from comparison')}
function comparePanel(){
  const list=compare.map(get).filter(Boolean);
  if(!list.length){modal('Compare products','<div class="info-content"><h3>Choose products to compare</h3><p>Select “Compare product” on any product card. Compare up to 3 products side by side.</p><button class="primary" data-dismiss>Browse products</button></div>');return}
  modal('Compare products ('+list.length+'/3)','<div class="info-content"><p>Compare product details and prices side by side. Specifications are illustrative.</p><div class="compare-scroll"><table class="comparison-table"><thead><tr><th>Product</th>'+list.map(p=>'<th><img src="'+image(p)+'" alt="'+esc(p.name)+'"><button class="text-button" data-product="'+p.id+'">'+esc(p.name)+'</button><button class="remove" data-compare-remove="'+p.id+'">Remove</button></th>').join('')+'</tr></thead><tbody><tr><th>Price</th>'+list.map(p=>'<td><strong>'+money(p.price)+'</strong></td>').join('')+'</tr><tr><th>Category</th>'+list.map(p=>'<td>'+esc(p.category)+'</td>').join('')+'</tr><tr><th>Type</th>'+list.map(p=>'<td>'+esc(p.type)+'</td>').join('')+'</tr><tr><th>Finish / style</th>'+list.map(p=>'<td>'+esc(p.desc)+'</td>').join('')+'</tr><tr><th></th>'+list.map(p=>'<td><button class="primary" data-add="'+p.id+'" '+(p.stock===0?'disabled':'')+'>'+(p.stock===0?'Out of stock':'Add to bag')+'</button></td>').join('')+'</tr></tbody></table></div><button class="outline" data-clear-compare>Clear comparison</button></div>')
}
function renderRecent(){
  $('#recent-section').hidden=!recent.length;
  $('#recent-grid').innerHTML=recent.map(get).filter(Boolean).map(p=>'<button class="recent-card" data-product="'+p.id+'"><img src="'+image(p)+'" alt=""><div><strong>'+esc(p.name)+'</strong><span>'+money(p.price)+'</span></div></button>').join('')
}
function orderLookup(id=''){
  const lookup=String(id).trim().toUpperCase();
  modal('Track your order','<div class="info-content"><p>Enter your order reference. Access is limited to your own signed-in account.</p><form id="track-form" class="track-form"><label for="order-reference">Order reference</label><div><input id="order-reference" value="'+esc(lookup)+'" placeholder="NL-..." required maxlength="60"><button class="primary" type="submit">Find order</button></div></form><div id="track-result"></div><button class="text-button" data-info="Order history">View order history</button></div>');
  const search=async(ref)=>{const el=$('#track-result');el.textContent='Loading…';try{const d=await api('/api/orders/'+encodeURIComponent(ref.trim().toUpperCase()));el.innerHTML=orderSummary(d.order)}catch(e){el.textContent=e.message}};
  $('#track-form').addEventListener('submit',e=>{e.preventDefault();search($('#order-reference').value)});if(lookup)search(lookup)
}
function faq(){
  modal('Frequently asked questions','<div class="faq-list"><details open><summary>How can I place an order?</summary><p>Add products to your bag, submit an order request, and review the bank payment link once attached by the store.</p></details><details><summary>How much is delivery?</summary><p>This preview estimates delivery at Rs. 250, with free delivery for sample baskets of Rs. 15,000 or more before promo discounts. Actual rates will be set before launch.</p></details><details><summary>How can I pay?</summary><p>Bank Alfalah card payments use the bank-hosted payment link. Your merchant must attach the link and confirm the transaction.</p></details><details><summary>How can I contact support?</summary><p>Use the WhatsApp options to share the store or configure your own business number. Customer support will be available when your actual details are connected.</p></details><details><summary>What about product returns?</summary><p>The real business return policy must be confirmed before launch.</p></details></div>')
}

function renderCategories(){$('#category-grid').innerHTML=categories.map(([c,i])=>'<button class="category-card" data-category="'+esc(c)+'"><img src="'+asset(i)+'" data-asset="'+i+'" alt=""><strong>'+esc(c)+'</strong></button>').join('');}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(d.social!==undefined)showSocial(d.social);else if(d.settings!==undefined)settings();else if(d.shareStore!==undefined)sharePanel();else if(d.shareProduct!==undefined)sharePanel(d.shareProduct);else if(d.sharePlatform!==undefined)sharePlatform(d.sharePlatform,d.shareId);else if(d.copyShare!==undefined)copyText(shareLink(d.copyShare));else if(d.waChat!==undefined&&configured('whatsapp'))whatsapp('Hello Northline, I would like some assistance.',configured('whatsapp'));else if(d.openProfile!==undefined&&configured(d.openProfile))openExternal(configured(d.openProfile));else if(d.shareCart!==undefined&&qty())whatsapp(cartMessage());else if(d.shareOrder!==undefined){const o=orders.find(x=>x.id===d.shareOrder);if(o)whatsapp(orderMessage(o))}else if(d.compare!==undefined)toggleCompare(d.compare);else if(d.compareDetail!==undefined){toggleCompare(d.compareDetail);productDetail(d.compareDetail)}else if(d.compareRemove!==undefined){toggleCompare(d.compareRemove);comparePanel()}else if(d.clearCompare!==undefined){compare=[];render();comparePanel()}else if(d.removePromo!==undefined){promo='';sync();renderDrawer();toast('Discount removed')}else if(d.track!==undefined)orderLookup();else if(d.trackId!==undefined)orderLookup(d.trackId);else if(d.faq!==undefined)faq();else if(d.category!==undefined)chooseCategory(d.category);else if(d.product!==undefined)productDetail(d.product);else if(d.add!==undefined)add(d.add);else if(d.wish!==undefined)toggleWish(d.wish);else if(d.detailWish!==undefined){toggleWish(d.detailWish);productDetail(d.detailWish)}else if(d.adjust!==undefined){const id=Number(d.adjust);const cap=Number.isInteger(get(id)?.stock)?Math.min(99,get(id).stock):99;cart[id]=Math.min(cap,(cart[id]||0)+Number(d.delta));if(cart[id]<=0)delete cart[id];checkoutKey='';sync();renderDrawer()}else if(d.remove!==undefined){delete cart[d.remove];checkoutKey='';sync();renderDrawer()}else if(d.closeDrawer!==undefined)drawerClose();else if(d.dismiss!==undefined)$('#modal').close();else if(d.info!==undefined)showInfo(d.info);else if(b.id==='checkout-button')checkout();});
$('#search').addEventListener('input',e=>{query=e.target.value.trim();category='All';render()});$('#search').addEventListener('keydown',e=>{if(e.key==='Enter')$('#products').scrollIntoView({behavior:'smooth'})});$('#sort').addEventListener('change',e=>{sort=e.target.value;render()});$('#price-range').addEventListener('change',e=>{priceRange=e.target.value;render()});$('#compare-button').addEventListener('click',comparePanel);$('#clear-recent').addEventListener('click',()=>{recent=[];sync();renderRecent();toast('Recently viewed history cleared')});$('#clear-search').addEventListener('click',()=>{query='';$('#search').value='';render()});$('#reset-filter').addEventListener('click',()=>chooseCategory('All'));$('#shop-hero').addEventListener('click',()=>chooseCategory('All'));$('#bag-button').addEventListener('click',()=>drawerOpen('bag'));$('#wishlist-button').addEventListener('click',()=>drawerOpen('wishlist'));$('#footer-wishlist').addEventListener('click',()=>drawerOpen('wishlist'));$('#footer-bag').addEventListener('click',()=>drawerOpen('bag'));$('#drawer-close').addEventListener('click',drawerClose);$('#overlay').addEventListener('click',drawerClose);$('#modal-close').addEventListener('click',()=>{if(!submitting)$('#modal').close()});$('#modal').addEventListener('cancel',e=>{if(submitting)e.preventDefault()});$('#modal').addEventListener('click',e=>{if(!submitting&&e.target===$('#modal'))$('#modal').close()});$('#mobile-menu').addEventListener('click',()=>$('#main-nav').scrollIntoView({behavior:'smooth'}));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&drawerMode)drawerClose()});
function setupMotion(){
  const clips=Array.from(document.querySelectorAll('video.product-motion'));
  if(!clips.length)return;
  const reduced=typeof window.matchMedia==='function'?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
  const autoAllowed=()=>!reduced?.matches&&!(typeof navigator!=='undefined'&&navigator.connection?.saveData);
  const entries=clips.map(video=>{
    const button=document.querySelector('[data-motion-toggle="'+video.id+'"]');
    return {video,button,visible:false,userPaused:false,manual:false,failed:false};
  });
  const update=(e)=>{
    if(!e.button)return;
    const playing=!e.video.paused&&!e.video.ended&&!e.failed;
    const label=e.button.querySelector('.motion-control-label'),icon=e.button.querySelector('.motion-control-icon');
    label.textContent=e.failed?'Motion unavailable':playing?'Pause motion':'Play motion';
    icon.textContent=e.failed?'–':playing?'Ⅱ':'▶';
    e.button.setAttribute('aria-label',(e.failed?'Motion unavailable for ':playing?'Pause ':'Play ')+e.video.getAttribute('aria-label'));
    e.button.setAttribute('aria-pressed',String(playing));
    e.button.disabled=e.failed;
  };
  const pause=e=>{if(!e.video.paused)e.video.pause();update(e)};
  const play=async(e)=>{
    if(e.failed||document.hidden||!e.visible||e.userPaused||(!autoAllowed()&&!e.manual))return;
    if(!e.video.getAttribute('src')){e.video.src=e.video.dataset.src;e.video.muted=true;e.video.defaultMuted=true;}
    try{await e.video.play()}catch{}update(e)
  };
  entries.forEach(e=>{
    if(!e.button)return;
    e.video.addEventListener('playing',()=>{e.video.classList.add('motion-active');update(e)});
    e.video.addEventListener('pause',()=>update(e));
    e.video.addEventListener('error',()=>{e.failed=true;e.video.classList.remove('motion-active');update(e)});
    e.button.addEventListener('click',()=>{
      if(!e.video.paused){e.userPaused=true;e.manual=false;pause(e)}
      else{e.userPaused=false;e.manual=true;e.visible=true;play(e)}
    });
    update(e);
  });
  if(typeof IntersectionObserver==='function'){
    const observer=new IntersectionObserver(records=>records.forEach(r=>{
      const e=entries.find(x=>x.video===r.target);if(!e)return;
      e.visible=r.isIntersecting&&r.intersectionRatio>=.18;
      if(e.visible)play(e);else pause(e)
    }),{threshold:[0,.18,.5]});
    entries.forEach(e=>observer.observe(e.video))
  }else{entries.forEach(e=>{e.visible=true;play(e)})}
  document.addEventListener('visibilitychange',()=>entries.forEach(e=>{if(document.hidden)pause(e);else if(e.visible)play(e)}));
  reduced?.addEventListener?.('change',()=>entries.forEach(e=>{if(reduced.matches&&!e.manual)pause(e);else if(e.visible)play(e)}));
}
renderCategories();render();setupMotion();
if(typeof fetch==='function'&&window.location)loadServer();

}
