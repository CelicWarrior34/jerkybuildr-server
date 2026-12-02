// Minimal Stripe Checkout server. Deploy anywhere Node runs (Render, Railway, Fly, Cloud Run).
// Env: STRIPE_SECRET_KEY, SUCCESS_URL, CANCEL_URL, PORT
const http = require("http");
const Stripe = require("stripe");
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
const SIZES = { "3oz": 800, "6oz": 1400, "12oz": 2500 };
const FLAVORS = { original:"Original Smokehouse", teriyaki:"Teriyaki", peppered:"Cracked Pepper", honeybbq:"Honey BBQ", garlic:"Garlic Pepper", jalapeno:"Jalapeño Lime", sweetspicy:"Sweet & Spicy", habanero:"Habanero Inferno" };
const cors = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"Content-Type", "Access-Control-Allow-Methods":"POST,OPTIONS", "Content-Type":"application/json" };
http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  if (req.method !== "POST" || req.url !== "/create-checkout-session") { res.writeHead(404, cors); return res.end("{}"); }
  let body = ""; for await (const c of req) body += c;
  try {
    const { items } = JSON.parse(body);
    if (!Array.isArray(items) || !items.length || items.length > 6) throw new Error("Invalid tray list");
    let sub = 0;
    const line_items = items.map(i => {
      if (!FLAVORS[i.flavor] || !SIZES[i.size]) throw new Error("Invalid item");
      sub += SIZES[i.size];
      return { quantity: 1, price_data: { currency: "usd", unit_amount: SIZES[i.size], product_data: { name: `Tray ${i.tray}: ${FLAVORS[i.flavor]} (${i.size})` } } };
    });
    const session = await stripe.checkout.sessions.create({
      mode: "payment", line_items,
      shipping_address_collection: { allowed_countries: ["US"] },
      shipping_options: [{ shipping_rate_data: { type: "fixed_amount", display_name: sub >= 5000 ? "Free shipping" : "Standard shipping", fixed_amount: { amount: sub >= 5000 ? 0 : 599, currency: "usd" } } }],
      success_url: process.env.SUCCESS_URL, cancel_url: process.env.CANCEL_URL,
    });
    res.writeHead(200, cors); res.end(JSON.stringify({ url: session.url }));
  } catch (e) { res.writeHead(400, cors); res.end(JSON.stringify({ error: e.message })); }
}).listen(process.env.PORT || 8787);
