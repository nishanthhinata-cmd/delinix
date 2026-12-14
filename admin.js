/* ===== DELINIX Admin ===== */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const me = localStorage.getItem("loggedInPhone");
if (!me) location.replace("login.html");
else if (me !== ADMIN_PHONE){ location.replace("index.html"); throw new Error("stop"); }
else document.body.style.display = "";

const STATUS = ["New","Packed","Out for delivery","Delivered","Cancelled"];
let products = [], editId = null;
function toast(t){ const el=$("toast"); el.textContent=t; el.classList.add("show"); clearTimeout(toast.t); toast.t=setTimeout(()=>el.classList.remove("show"),2000); }

/* ----- orders ----- */
async function loadOrders(){
  try {
    const list = await DB.getOrders();
    $("newCount").textContent = list.filter(o => o.status === "New").length;
    $("ordersList").innerHTML = list.length ? list.map(o => `
      <div class="order"><b>${esc(o.id)}</b> · ${esc(o.date)} · <b>₹${Number(o.total)}</b><br>
        👤 ${esc(o.name || "-")} · 📞 <a href="tel:+91${esc(o.phone)}">+91 ${esc(o.phone)}</a><br>
        🏠 ${esc(o.address)}<br>
        📍 ${Number(o.km)} km · <a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${Number(o.lat)},${Number(o.lng)}">Open location in Google Maps</a><br>
        <small class="unit">${o.items.map(i => esc(i.name)+" × "+Number(i.q)).join(", ")} · Delivery ₹${Number(o.fee)}</small><br>
        <select data-st="${esc(o.id)}">${STATUS.map(s => `<option ${s===o.status?"selected":""}>${s}</option>`).join("")}</select>
      </div>`).join("") : `<p class="empty">No orders yet.</p>`;
  } catch(e){ console.error(e); $("ordersList").innerHTML = `<p class="empty">Could not load orders. Check Firebase setup and admin number.</p>`; }
}

/* ----- products ----- */
async function loadProducts(){
  products = await DB.getProducts();
  products.sort((a,b) => (a.cat||"").localeCompare(b.cat||"") || a.name.localeCompare(b.name));
  $("seed").hidden = products.length > 0;
  fillCats();
  $("plist").innerHTML = products.length ? products.map(p => `
    <div class="item"><span class="nm">${thumbA(p)} <b>${esc(p.name)}</b> <small class="unit">${esc(p.unit)} · ${esc(p.cat)}${p.off?" · HIDDEN":""}</small></span>
      ₹<input class="pi" type="number" min="0" value="${Number(p.price)}" data-price="${esc(p.id)}">
      <button data-ai="${esc(p.id)}">✨ AI photo</button>
      <button data-imgbtn="${esc(p.id)}">📷 ${p.img?"Change":"Add"} photo</button>
      <button data-edit="${esc(p.id)}">Edit</button>
      <button data-hide="${esc(p.id)}">${p.off?"Show":"Hide"}</button>
      <button data-del="${esc(p.id)}">Delete</button></div>`).join("")
    : `<p class="empty">No products saved yet. Tap "Load default products" or add your own.</p>`;
}
/* ----- product photo (resize -> small JPEG -> saved with product) ----- */
let formImg = "", imgTarget = null;
function loadImg(file){
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image(), t = setTimeout(() => rej(new Error("timeout")), 10000);
    im.onload = () => { clearTimeout(t); URL.revokeObjectURL(u); res(im); };
    im.onerror = () => { clearTimeout(t); rej(new Error("decode")); };
    im.src = u;
  });
}
async function toDataUrl(file, max = 360){
  if (!file) throw new Error("no file");
  let src; try { src = await createImageBitmap(file); } catch(e){ src = await loadImg(file); }
  const k = Math.min(1, max / Math.max(src.width, src.height)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(src.width*k)); c.height = Math.max(1, Math.round(src.height*k));
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(src,0,0,c.width,c.height);
  const out = c.toDataURL("image/jpeg", 0.75);
  if (!out.startsWith("data:image/jpeg")) throw new Error("encode");
  return out;
}
/* ----- AI photo (free Pollinations image service) ----- */
function aiUrl(p){
  let h = 0; for (const ch of String(p.id)) h = (h*31 + ch.charCodeAt(0)) % 100000;   // same product = same seed = same image
  const prompt = "professional grocery product photo of " + p.name + " " + (p.unit || "") + ", fresh, centered, plain white background, soft studio light, no text";
  return "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt) + "?width=512&height=512&nologo=true&seed=" + h;
}
async function aiPhoto(p){
  const url = aiUrl(p), ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 90000);
  try {
    const r = await fetch(url, {signal: ctl.signal}); if (!r.ok) throw new Error("http " + r.status);
    return await toDataUrl(await r.blob());                       // small JPEG saved with the product
  } catch(e){
    await new Promise((res, rej) => { const im = new Image(); im.onload = res; im.onerror = () => rej(new Error("load")); im.src = url; setTimeout(() => rej(new Error("timeout")), 60000); });
    return url;                                                   // browser blocked download, but link works
  } finally { clearTimeout(t); }
}
const AI_FAIL = "AI photo varala. Konjam neram kazhichu try pannunga.";

function prev(){ $("fPrev").hidden = !formImg; $("rmImg").hidden = !formImg; if (formImg) $("fPrev").src = formImg; }
const thumbA = p => p.img ? `<img class="athumb" src="${esc(p.img)}" alt="">` : `<span class="athumb ph">${esc((p.name||"?").charAt(0).toUpperCase())}</span>`;

const NEW = "__new__";
function toggleNew(){ $("fNewCat").hidden = $("fCat").value !== NEW; }
function fillCats(){
  const cur = $("fCat").value, cats = [...new Set(products.map(p => p.cat))].filter(Boolean).sort();
  $("fCat").innerHTML = cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("") + `<option value="${NEW}">➕ New category</option>`;
  if ([...$("fCat").options].some(o => o.value === cur)) $("fCat").value = cur;
  toggleNew();
}
function clearForm(){ formImg = ""; $("fImg").value = ""; prev(); editId = null; ["fName","fUnit","fPrice","fNewCat"].forEach(i => $(i).value = ""); $("fCat").selectedIndex = 0; toggleNew(); }

/* ----- events ----- */
document.addEventListener("click", async e => {
  const t = e.target, d = t.dataset;
  if (d.atab){
    document.querySelectorAll(".tab").forEach(s => s.classList.toggle("on", s.id === "a-"+d.atab));
    document.querySelectorAll("[data-atab]").forEach(b => b.classList.toggle("on", b === t));
  }
  const p = products.find(x => x.id === (d.edit || d.hide || d.del || d.ai));
  if (d.edit && p){ editId = p.id; $("fName").value=p.name; $("fUnit").value=p.unit; $("fPrice").value=p.price; $("fCat").value=p.cat; toggleNew(); formImg=p.img||""; prev(); window.scrollTo(0,0); }
  if (d.imgbtn){ imgTarget = d.imgbtn; $("rowImg").value = ""; $("rowImg").click(); }
  if (d.ai && p){
    toast("AI photo uruvaaguthu... (10-30 sec)");
    try { p.img = await aiPhoto(p); await DB.saveProduct(p); toast("AI photo saved ✅"); loadProducts(); } catch(err){ console.error(err); toast(AI_FAIL); }
  }
  if (d.hide && p){ p.off = !p.off; await DB.saveProduct(p); loadProducts(); }
  if (d.del && p && confirm("Delete " + p.name + "?")){ await DB.deleteProduct(p.id); loadProducts(); toast("Deleted"); }
});
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.dataset.st){ await DB.setStatus(t.dataset.st, t.value); toast("Status updated"); loadOrders(); }
  if (t.dataset.price){ const p = products.find(x => x.id === t.dataset.price); p.price = Number(t.value); await DB.saveProduct(p); toast("Price updated"); }
});
$("saveP").onclick = async () => {
  const name = $("fName").value.trim(), price = Number($("fPrice").value), cat = ($("fCat").value === NEW ? $("fNewCat").value : $("fCat").value).trim();
  if (!name || !(price >= 0) || $("fPrice").value === "" || !cat) return toast("Name, price and category are required");
  const old = products.find(x => x.id === editId);
  try {
    await DB.saveProduct({ id: editId || "p" + Date.now(), name, unit: $("fUnit").value.trim(), price, cat, img: formImg, off: old ? !!old.off : false });
    clearForm(); toast("Product saved"); loadProducts();
  } catch(e){ console.error(e); toast("Could not save (storage full?). Try a smaller photo."); }
};
$("clearP").onclick = clearForm;
$("aiBtn").onclick = async () => {
  const name = $("fName").value.trim(); if (!name) return toast("Mudhalla product name podunga");
  toast("AI photo uruvaaguthu... (10-30 sec)");
  try { formImg = await aiPhoto({id: editId || name, name, unit: $("fUnit").value.trim()}); prev(); toast("AI photo ready ✅"); } catch(err){ console.error(err); toast(AI_FAIL); }
};
$("aiAll").onclick = async () => {
  const todo = products.filter(p => !p.img); if (!todo.length) return toast("Ella products-kum photo irukku");
  $("aiAll").disabled = true; let ok = 0;
  for (let i = 0; i < todo.length; i++){
    toast("AI photo " + (i+1) + "/" + todo.length + ": " + todo[i].name);
    try { todo[i].img = await aiPhoto(todo[i]); await DB.saveProduct(todo[i]); ok++; } catch(err){ console.error(err); }
  }
  $("aiAll").disabled = false; toast("Mudinjadhu ✅ " + ok + "/" + todo.length); loadProducts();
};
$("fImg").onchange = async e => {
  toast("Photo edukkuren...");
  try { formImg = await toDataUrl(e.target.files[0]); prev(); toast("Photo ready ✅ (" + Math.round(formImg.length/1024) + " KB)"); }
  catch(err){ console.error(err); toast("Intha photo padikka mudiyala. JPG / PNG photo try pannunga."); }
};
$("rmImg").onclick = () => { formImg = ""; $("fImg").value = ""; prev(); };
$("rowImg").onchange = async e => {
  const p = products.find(x => x.id === imgTarget), f = e.target.files[0]; if (!p || !f) return;
  toast("Photo edukkuren...");
  try {
    p.img = await toDataUrl(f); await DB.saveProduct(p);
    const back = (await DB.getProducts()).find(x => x.id === p.id);
    if (!back || !back.img) throw new Error("not stored");
    toast("Photo saved ✅ (" + Math.round(p.img.length/1024) + " KB)"); loadProducts();
  } catch(err){ console.error(err); toast("Photo save aagala. JPG / PNG photo try pannunga."); }
};
$("fCat").onchange = toggleNew;
$("seed").onclick = async () => { for (const p of DEFAULT_PRODUCTS) await DB.saveProduct(p); toast("Default products loaded"); loadProducts(); };
$("refresh").onclick = loadOrders;
$("goShop").onclick = () => location.href = "index.html";

loadOrders(); loadProducts(); setInterval(loadOrders, 20000);
