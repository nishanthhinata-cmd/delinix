/* ===== DELINIX.ORG – shop logic ===== */
/* ---- SETTINGS (inge maathalaam) ---- */
const SHOP = {name:"Vellakoil", lat:11.0786, lng:77.7186}; // exact shop location: Google Maps la right-click panni coordinates eduthu podunga
const MAX_KM = 20;                      // 20 km varai delivery
// Delivery charge (order value-ku yetha mathiri): [order amount mela, charge]
const SLABS = [[750,60],[500,50],[250,40],[100,30],[50,20],[0,10]];
const slab = amt => SLABS.find(x => amt > x[0])[1];
const BEER_ENABLED = false, BEER_RATE = 15;  // Beer delivery: KM-ku ₹15 (thani charge)
const MEMBER = {
  premium:{name:"DELINIX Plus", price:49, days:30},
  beer:{name:"Beer Club", price:99, days:30}
};
const LOCK = {"Beauty":"premium","Sports":"premium","Home & Kitchen":"premium","Stationery":"premium","Beer":"beer"};

let P = [];
const byId = id => P.find(p => String(p.id) === String(id));
const okImg = u => typeof u === "string" && (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(u) || /^https:\/\/image\.pollinations\.ai\/prompt\/[A-Za-z0-9%._~!*'()\-?=&]+$/.test(u));
const photo = p => okImg(p.img) ? `<img class="photo" src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy">` : `<div class="photo ph" aria-hidden="true">${esc((p.name||"?").charAt(0).toUpperCase())}</div>`;
const thumb = p => okImg(p.img) ? `<img class="thumb" src="${esc(p.img)}" alt="">` : `<span class="thumb ph">${esc((p.name||"?").charAt(0).toUpperCase())}</span>`;

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const phone = localStorage.getItem("loggedInPhone");
const load = (n,d) => { try { return JSON.parse(localStorage.getItem(n+"_"+phone)) || d; } catch(e){ return d; } };
const save = (n,v) => localStorage.setItem(n+"_"+phone, JSON.stringify(v));

let cart = load("cart",{}), orders = load("orders",[]), profile = load("profile",{name:"",address:""});
let mem = load("mem",{}), loc = load("loc",null), category = "All", query = "";

const visible = p => !p.off && (BEER_ENABLED || p.cat !== "Beer");
const active = k => (mem[k]||0) > Date.now();
const access = p => !LOCK[p.cat] || active(LOCK[p.cat]);
const fmt = t => new Date(t).toLocaleDateString();
function toast(t){ const el=$("toast"); el.textContent=t; el.classList.add("show"); clearTimeout(toast.t); toast.t=setTimeout(()=>el.classList.remove("show"),2200); }

/* ----- distance ----- */
const rad = x => x*Math.PI/180;
function km(){
  if (!loc) return null;
  const a = Math.sin(rad(loc.lat-SHOP.lat)/2)**2 + Math.cos(rad(SHOP.lat))*Math.cos(rad(loc.lat))*Math.sin(rad(loc.lng-SHOP.lng)/2)**2;
  return Math.round(12742*Math.asin(Math.sqrt(a))*10)/10;
}
function locate(){
  if (!navigator.geolocation) return toast("Location not supported in this browser");
  toast("Finding your location...");
  navigator.geolocation.getCurrentPosition(
    p => { loc = {lat:p.coords.latitude, lng:p.coords.longitude}; save("loc",loc); renderCart(); toast("Location updated"); },
    () => toast("Please allow location access"), {enableHighAccuracy:true, timeout:15000});
}

/* ----- tabs ----- */
function show(tab){
  document.querySelectorAll(".tab").forEach(s => s.classList.toggle("on", s.id === "tab-"+tab));
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  $("search").style.visibility = tab === "menu" ? "visible" : "hidden";
  if (tab === "member") renderMember();
  window.scrollTo(0,0);
}

/* ----- menu ----- */
function renderCategories(){
  const cats = ["All",...new Set(P.filter(visible).map(p=>p.cat))];
  $("categories").innerHTML = cats.map(c =>
    `<button class="${c===category?'on':''}" data-cat="${c}">${c}${LOCK[c]&&!active(LOCK[c])?" 🔒":""}</button>`).join("");
}
function renderProducts(){
  const list = P.filter(p => visible(p) && (category==="All"||p.cat===category) && p.name.toLowerCase().includes(query));
  $("products").innerHTML = list.length ? list.map(p => `
    <div class="card">${photo(p)}
      <div class="cat">${p.cat}</div><h3>${p.name}</h3><div class="unit">${p.unit}</div><div class="price">₹${p.price}</div>
      ${!access(p) ? `<button class="add lock" data-tab="member">🔒 Members only</button>`
        : cart[p.id] ? `<div class="stepper"><button data-dec="${p.id}" aria-label="Remove one">−</button><b>${cart[p.id]}</b><button data-add="${p.id}" aria-label="Add one">+</button></div>`
        : `<button class="add" data-add="${p.id}">Add</button>`}
    </div>`).join("") : `<p class="empty">No items found. Try another name.</p>`;
}

/* ----- membership ----- */
function renderMember(){
  const M = MEMBER;
  let html = `<div class="mcard plus"><h3>⭐ ${M.premium.name} – ₹${M.premium.price} / ${M.premium.days} days</h3>
    <ul><li>Unlocks Beauty, Sports, Home &amp; Kitchen and Stationery products</li><li>More categories coming soon</li></ul>
    ${active("premium") ? `<p class="ok">✅ Active till ${fmt(mem.premium)}</p>` : `<button class="primary" data-buy="premium">Pay ₹${M.premium.price} and join (demo)</button>`}</div>`;
  if (BEER_ENABLED) html += `<div class="mcard beer"><h3>🍺 ${M.beer.name} – ₹${M.beer.price} / ${M.beer.days} days</h3>
    <ul><li>Unlocks Beer products (21+ only)</li><li>Separate delivery charge: ₹${BEER_RATE} per km</li><li>Valid age proof needed at delivery</li></ul>
    ${active("beer") ? `<p class="ok">✅ Active till ${fmt(mem.beer)}</p>`
      : `<label class="age"><input type="checkbox" id="ageOk"> I am 21 years or older</label><button class="primary" data-buy="beer">Pay ₹${M.beer.price} and join (demo)</button>`}</div>`;
  $("memberBox").innerHTML = html + `<p class="fine">Payment is a demo for now. Real online payment can be added later.</p>`;
}
function buy(k){
  if (k === "beer" && !$("ageOk").checked) return toast("Please confirm you are 21+");
  mem[k] = Date.now() + MEMBER[k].days*864e5; save("mem",mem);
  toast(MEMBER[k].name + " activated!"); renderMember(); renderCategories(); renderProducts();
}

/* ----- cart ----- */
function bill(){
  let sub=0, count=0, normal=0, beer=0;
  Object.keys(cart).forEach(id => { const p=byId(id), a=p.price*cart[id]; sub+=a; count+=cart[id]; p.cat==="Beer" ? beer+=a : normal+=a; });
  const d = km();
  const feeN = normal ? slab(normal) : 0, feeB = beer && d!=null ? Math.round(d*BEER_RATE) : 0;
  return {sub, count, normal, beer, d, feeN, feeB, total: sub+feeN+feeB};
}
function renderCart(){
  const ids = Object.keys(cart), b = bill(), d = b.d;
  $("cartItems").innerHTML = ids.length ? ids.map(id => { const p=byId(id), q=cart[id];
    return `<div class="item"><span class="nm">${thumb(p)} ${p.name}<br><small class="unit">₹${p.price} × ${q}</small></span>
      <button data-dec="${id}">−</button><b>${q}</b><button data-add="${id}">+</button><b>₹${p.price*q}</b></div>`;
  }).join("") : `<p class="empty">Your cart is empty. Go to Menu and add items.</p>`;
  $("locBox").innerHTML = d == null
    ? `<p>📍 We deliver within ${MAX_KM} km of ${SHOP.name}. Set your location to see delivery charge.</p><button class="primary" data-act="locate">Use my current location</button>`
    : d <= MAX_KM ? `<p class="good">✅ You are ${d} km from ${SHOP.name}. Delivery available.</p><button class="link" data-act="locate">Update location</button>`
                  : `<p class="bad">❌ You are ${d} km away. We deliver only within ${MAX_KM} km of ${SHOP.name}.</p><button class="link" data-act="locate">Update location</button>`;
  let rows = `<div><span>Items total</span><span>₹${b.sub}</span></div>`;
  if (b.normal) rows += `<div><span>Delivery charge</span><span>₹${b.feeN}</span></div>`;
  if (b.beer) rows += `<div><span>Beer delivery (₹${BEER_RATE}/km${d!=null?" × "+d+" km":""})</span><span>${d!=null?"₹"+b.feeB:"–"}</span></div>`;
  $("billRows").innerHTML = rows + `<div class="grand"><span>To pay</span><span>₹${b.total}</span></div>`;
  $("count").textContent = b.count;
  save("cart", cart); renderProducts();
}

/* ----- profile + orders ----- */
function renderProfile(){ $("pPhone").value = "+91 "+phone; $("pName").value = profile.name; $("pAddr").value = profile.address; }
function renderOrders(){
  $("orders").innerHTML = orders.length ? orders.map(o => `
    <div class="order"><b>${o.id}</b> · ${esc(o.date)} · ₹${o.total}<br>
      <small class="unit">${o.items.map(i=>esc(i.name)+" × "+i.q).join(", ")}</small><br>
      <small class="unit">Delivery: ₹${o.fee} (${o.km} km) · ${esc(o.address)}</small></div>`).join("")
    : `<p class="empty">No orders yet.</p>`;
}

/* ----- events ----- */
document.addEventListener("click", e => {
  const t = e.target;
  if (t.dataset.add){
    if (!access(byId(t.dataset.add))){ toast("Membership needed"); return show("member"); }
    const first=!cart[t.dataset.add]; cart[t.dataset.add]=(cart[t.dataset.add]||0)+1; renderCart(); if(first) toast("Added to cart");
  }
  if (t.dataset.dec){ if(--cart[t.dataset.dec] <= 0) delete cart[t.dataset.dec]; renderCart(); }
  if (t.dataset.cat){ category=t.dataset.cat; renderCategories(); renderProducts(); }
  if (t.dataset.tab) show(t.dataset.tab);
  if (t.dataset.buy) buy(t.dataset.buy);
  if (t.dataset.act === "locate") locate();
});
$("search").addEventListener("input", e => { query = e.target.value.toLowerCase().trim(); renderProducts(); });

$("saveProfile").onclick = () => {
  profile = {name:$("pName").value.trim(), address:$("pAddr").value.trim()};
  save("profile", profile); toast("Profile saved");
};

$("checkout").onclick = async () => {
  const ids = Object.keys(cart);
  if (!ids.length) return toast("Your cart is empty");
  if (ids.some(id => !access(byId(id)))){ toast("Some items need an active membership"); return show("member"); }
  const b = bill();
  if (b.d == null) return toast("Please set your delivery location");
  if (b.d > MAX_KM) return toast("Sorry, we deliver only within " + MAX_KM + " km");
  if (!profile.name || !profile.address){ toast("Please add your name and delivery address"); return show("profile"); }
  const o = { id:"DLX"+Date.now().toString().slice(-6), createdAt:Date.now(), date:new Date().toLocaleString(), status:"New",
    phone, name:profile.name, address:profile.address, lat:loc.lat, lng:loc.lng, km:b.d,
    items: ids.map(id => { const p=byId(id); return {id:p.id, name:p.name, q:cart[id], price:p.price}; }),
    total:b.total, fee:b.feeN+b.feeB };
  $("checkout").disabled = true;
  try { await DB.placeOrder(o); orders.unshift(o); cart = {}; renderCart(); renderOrders(); toast("Order placed successfully!"); show("profile"); }
  catch(e){ console.error(e); toast("Could not place order. Please try again."); }
  $("checkout").disabled = false;
};

$("logout").onclick = () => { localStorage.removeItem("loggedInPhone"); location.replace("login.html"); };

(async () => {
  try { P = await DB.getProducts(); } catch(e){ console.error(e); }
  if (!P.length) P = DEFAULT_PRODUCTS;
  Object.keys(cart).forEach(id => { const p = byId(id); if (!p || p.off) delete cart[id]; });
  try { orders = (await DB.myOrders(phone)).sort((x,y)=>y.createdAt-x.createdAt); } catch(e){ console.error(e); }
  if (phone === ADMIN_PHONE){ // admin link only owner ku create aagum
    const a = document.createElement("a"); a.className = "btnlink"; a.href = "admin.html"; a.textContent = "⚙️ Open Admin Panel";
    $("logout").before(a, document.createElement("br"));
  }
  renderCategories(); renderCart(); renderProfile(); renderOrders(); show("menu");
})();
