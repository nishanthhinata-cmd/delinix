/* ===== DELINIX data layer: DEMO = browser storage, LIVE = Firebase Firestore ===== */
const DEFAULT_PRODUCTS = [ // [name, unit, price, category, emoji]
["Tomato","1 kg",40,"Vegetables","🍅"],["Onion","1 kg",35,"Vegetables","🧅"],["Potato","1 kg",30,"Vegetables","🥔"],
["Carrot","500 g",28,"Vegetables","🥕"],["Brinjal","500 g",32,"Vegetables","🍆"],["Green Chilli","100 g",15,"Vegetables","🌶️"],
["Cabbage","1 pc",30,"Vegetables","🥬"],["Sweet Corn","2 pcs",30,"Vegetables","🌽"],
["Banana","1 dozen",60,"Fruits","🍌"],["Apple","1 kg",180,"Fruits","🍎"],["Mango","1 kg",120,"Fruits","🥭"],
["Grapes","500 g",70,"Fruits","🍇"],["Orange","1 kg",90,"Fruits","🍊"],["Watermelon","1 pc",80,"Fruits","🍉"],
["Milk","1 litre",56,"Dairy","🥛"],["Eggs","12 pcs",84,"Dairy","🥚"],["Cheese","200 g",110,"Dairy","🧀"],
["Butter","100 g",58,"Dairy","🧈"],["Curd","400 g",40,"Dairy","🥣"],
["Rice","5 kg",350,"Staples","🍚"],["Wheat Atta","5 kg",260,"Staples","🌾"],["Toor Dal","1 kg",150,"Staples","🫘"],
["Cooking Oil","1 litre",140,"Staples","🫒"],["Sugar","1 kg",48,"Staples","🍬"],["Bread","1 loaf",45,"Staples","🍞"],
["Potato Chips","1 pack",52,"Snacks","🍟"],["Biscuits","1 pack",30,"Snacks","🍪"],["Chocolate","1 bar",50,"Snacks","🍫"],["Popcorn","1 pack",40,"Snacks","🍿"],
["Tea Powder","250 g",120,"Beverages","🍵"],["Coffee","200 g",180,"Beverages","☕"],["Fruit Juice","1 litre",95,"Beverages","🧃"],["Cold Drink","2 litre",90,"Beverages","🥤"],
["Face Wash","100 ml",120,"Beauty","🧴"],["Shampoo","340 ml",180,"Beauty","🧴"],["Bath Soap","1 pc",40,"Beauty","🧼"],
["Moisturiser","200 ml",250,"Beauty","🧴"],["Lipstick","1 pc",199,"Beauty","💄"],
["Cricket Bat","1 pc",650,"Sports","🏏"],["Football","1 pc",399,"Sports","⚽"],["Badminton Racket","1 pc",450,"Sports","🏸"],
["Dumbbell Set","2 kg",799,"Sports","🏋️"],["Yoga Mat","1 pc",499,"Sports","🧘"],
["Dish Wash Gel","500 ml",85,"Home & Kitchen","🧽"],["Detergent Powder","1 kg",180,"Home & Kitchen","🧺"],
["Floor Cleaner","1 litre",120,"Home & Kitchen","🧹"],["Tissue Rolls","4 pcs",60,"Home & Kitchen","🧻"],
["Notebook","1 pc",60,"Stationery","📓"],["Pen Pack","10 pcs",50,"Stationery","🖊️"],["Geometry Box","1 pc",90,"Stationery","📐"],
["Lager Beer","650 ml",160,"Beer","🍺"],["Strong Beer","650 ml",170,"Beer","🍺"],["Light Beer","500 ml",130,"Beer","🍺"],["Beer Pack of 3","3 × 500 ml",380,"Beer","🍻"]
].map((a,i)=>({id:String(i+1),name:a[0],unit:a[1],price:a[2],cat:a[3],emoji:a[4]}));

const DB = (() => {
  const ls = (k,d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch(e){ return d; } };
  const put = (k,v) => localStorage.setItem(k, JSON.stringify(v));
  const fs = () => firebase.firestore();
  const authReady = () => new Promise(r => { const off = firebase.auth().onAuthStateChanged(u => { off(); r(u); }); });
  return {
    async getProducts(){
      if (DEMO) return ls("demo_products", []);
      return (await fs().collection("products").get()).docs.map(d => d.data());
    },
    async saveProduct(p){
      if (DEMO){ const a = ls("demo_products", []); const i = a.findIndex(x => x.id === p.id); i < 0 ? a.push(p) : a[i] = p; return put("demo_products", a); }
      await authReady(); await fs().collection("products").doc(p.id).set(p);
    },
    async deleteProduct(id){
      if (DEMO) return put("demo_products", ls("demo_products", []).filter(x => x.id !== id));
      await authReady(); await fs().collection("products").doc(id).delete();
    },
    async placeOrder(o){
      if (DEMO){ const a = ls("demo_orders", []); a.unshift(o); return put("demo_orders", a); }
      const u = await authReady(); if (!u) throw new Error("not logged in");
      o.uid = u.uid; await fs().collection("orders").doc(o.id).set(o);
    },
    async myOrders(phone){
      if (DEMO) return ls("demo_orders", []).filter(o => o.phone === phone);
      const u = await authReady(); if (!u) return [];
      return (await fs().collection("orders").where("uid","==",u.uid).get()).docs.map(d => d.data());
    },
    async getOrders(){
      if (DEMO) return ls("demo_orders", []);
      await authReady();
      return (await fs().collection("orders").orderBy("createdAt","desc").get()).docs.map(d => d.data());
    },
    async setStatus(id, status){
      if (DEMO){ const a = ls("demo_orders", []); const o = a.find(x => x.id === id); if (o) o.status = status; return put("demo_orders", a); }
      await authReady(); await fs().collection("orders").doc(id).update({status});
    }
  };
})();
