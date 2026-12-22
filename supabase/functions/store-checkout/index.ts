import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const OWNER_ID = "8c3e3255-3dd7-44a4-8141-54352e559645";

async function cinetpayToken(base: string, apiKey: string, apiPassword: string) {
  const response = await fetch(`${base}/v1/oauth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: apiKey, api_password: apiPassword }),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("Authentification CinetPay impossible.");
  return data.access_token as string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Méthode non autorisée." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const apiKey = Deno.env.get("CINETPAY_API_KEY");
  const apiPassword = Deno.env.get("CINETPAY_API_PASSWORD");
  const apiBase = apiKey?.startsWith("sk_test_") ? "https://api.cinetpay.net" : "https://api.cinetpay.co";
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  try {
    const rawBody = await req.text();
    const contentType = req.headers.get("content-type") || "";
    const body = contentType.includes("application/json")
      ? JSON.parse(rawBody || "{}")
      : Object.fromEntries(new URLSearchParams(rawBody));

    // CinetPay calls this endpoint asynchronously. Never trust the notification itself:
    // fetch the transaction status directly from CinetPay before updating the order.
    if (new URL(req.url).searchParams.get("webhook") === "1" || body.action === "webhook") {
      if (!apiKey || !apiPassword) return reply({ error: "Configuration CinetPay manquante." }, 503);
      const transactionId = String(body.merchant_transaction_id || body.cpm_trans_id || body.transaction_id || "");
      if (!transactionId) return reply({ received: true, ignored: true });
      const token = await cinetpayToken(apiBase, apiKey, apiPassword);
      const check = await fetch(`${apiBase}/v1/payment/${encodeURIComponent(transactionId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const verified = await check.json();
      if (!check.ok) return reply({ error: "Vérification CinetPay indisponible." }, 502);
      const status = String(verified.status || verified.data?.status || "").toUpperCase();
      const { data: payment } = await db.from("store_payments").select("id,order_id,amount,status").eq("transaction_id", transactionId).maybeSingle();
      if (!payment) return reply({ received: true, ignored: true });
      if (status === "SUCCESS" && payment.status !== "succeeded") {
        await db.from("store_payments").update({ provider_payload: verified, updated_at: new Date().toISOString() }).eq("id", payment.id);
        const { error: finalizeError } = await db.rpc("mark_store_order_paid", { p_transaction_id: transactionId });
        if (finalizeError) return reply({ error: "Paiement vérifié, mais finalisation de la commande à réconcilier." }, 500);
      } else if (["FAILED", "EXPIRED"].includes(status)) {
        await db.from("store_payments").update({ status: "failed", provider_payload: verified, updated_at: new Date().toISOString() }).eq("id", payment.id);
        await db.from("store_orders").update({ payment_status: "failed", status: "payment_failed", updated_at: new Date().toISOString() }).eq("id", payment.order_id);
      }
      return reply({ received: true, verified_status: status || "PENDING" });
    }

    if (!apiKey || !apiPassword) {
      return reply({ error: "Le compte marchand CinetPay n'est pas encore configuré sur le serveur." }, 503);
    }
    const customer = body.customer || {};
    const items = Array.isArray(body.items) ? body.items : [];
    if (!customer.name || !customer.phone || !customer.address || !(customer.email || Deno.env.get("CINETPAY_CUSTOMER_EMAIL")) || items.length === 0 || items.length > 30) {
      return reply({ error: "Renseignez votre nom, téléphone, adresse et au moins un article." }, 400);
    }
    const ids = [...new Set(items.map((x: any) => String(x.product_id || "")))];
    if (ids.some((id) => !/^[0-9a-f-]{36}$/i.test(id))) return reply({ error: "Article invalide." }, 400);
    const { data: products, error: productError } = await db.from("products")
      .select("id,name,sale_price,stock_quantity,is_active").in("id", ids);
    if (productError || !products || products.length !== ids.length) return reply({ error: "Un ou plusieurs produits ne sont plus disponibles." }, 400);
    let subtotal = 0;
    const lines = [];
    for (const item of items) {
      const product = products.find((p: any) => p.id === item.product_id);
      const quantity = Number(item.quantity);
      if (!product || !product.is_active || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        return reply({ error: "Quantité ou produit invalide." }, 400);
      }
      if (Number(product.stock_quantity) < quantity) return reply({ error: `Stock insuffisant pour ${product.name}.` }, 409);
      const unit = Math.round(Number(product.sale_price));
      subtotal += unit * quantity;
      lines.push({ product_id: product.id, product_name: product.name, quantity, unit_price: unit, line_total: unit * quantity });
    }
    if (!Number.isSafeInteger(subtotal) || subtotal < 100 || subtotal > 2500000) {
      return reply({ error: "Le total doit être compris entre 100 et 2 500 000 FCFA pour le paiement CinetPay." }, 400);
    }

    const reference = `MS-${Date.now().toString(36).toUpperCase()}`;
    const fullName = String(customer.name).trim().split(/\s+/);
    const firstName = fullName.shift() || "Client";
    const lastName = fullName.join(" ") || "MackeSpace";
    const { data: order, error: orderError } = await db.from("store_orders").insert({
      owner_id: OWNER_ID, reference, customer_name: String(customer.name).trim(),
      customer_phone: String(customer.phone).trim(), customer_email: customer.email || null,
      delivery_address: String(customer.address).trim(),
      delivery_latitude: customer.latitude != null && Number.isFinite(Number(customer.latitude)) ? Number(customer.latitude) : null,
      delivery_longitude: customer.longitude != null && Number.isFinite(Number(customer.longitude)) ? Number(customer.longitude) : null,
      delivery_instructions: customer.instructions || null, subtotal, delivery_fee: 0,
      total_amount: subtotal, currency: "XOF", status: "pending_payment", payment_status: "pending",
    }).select("id,reference,total_amount").single();
    if (orderError || !order) throw new Error("Impossible d'enregistrer la commande.");
    const { error: linesError } = await db.from("store_order_items").insert(lines.map((line) => ({ ...line, order_id: order.id })));
    if (linesError) throw new Error("Impossible d'enregistrer les articles de la commande.");

    const origin = Deno.env.get("STORE_PUBLIC_URL") || req.headers.get("origin") || "https://example.com";
    const transactionId = order.reference;
    const token = await cinetpayToken(apiBase, apiKey, apiPassword);
    const init = await fetch(`${apiBase}/v1/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        currency: "XOF", merchant_transaction_id: transactionId, amount: subtotal,
        lang: "fr", designation: `Commande MackeSpace ${order.reference}`,
        client_email: customer.email || Deno.env.get("CINETPAY_CUSTOMER_EMAIL"),
        client_first_name: firstName, client_last_name: lastName,
        client_phone_number: String(customer.phone),
        success_url: `${origin}/boutique?payment=return&order=${order.reference}`,
        failed_url: `${origin}/boutique?payment=failed&order=${order.reference}`,
        notify_url: `${supabaseUrl}/functions/v1/store-checkout?webhook=1`,
        channel: "PUSH",
      }),
    });
    const paymentData = await init.json();
    if (!init.ok || !paymentData.payment_token) {
      await db.from("store_orders").update({ status: "payment_failed" }).eq("id", order.id);
      return reply({ error: paymentData.message || "CinetPay n'a pas pu initialiser le paiement." }, 502);
    }
    const checkoutHost = apiBase.includes(".net") ? "https://secure.cinetpay.net" : "https://secure.cinetpay.co";
    const paymentUrl = paymentData.payment_url || `${checkoutHost}/checkout/${paymentData.payment_token}`;
    const { error: paymentError } = await db.from("store_payments").insert({
      order_id: order.id, provider: "cinetpay", transaction_id: transactionId,
      provider_reference: paymentData.payment_token, amount: subtotal, currency: "XOF",
      status: "pending", payment_url: paymentUrl, provider_payload: paymentData,
    });
    if (paymentError) throw new Error("Impossible d'enregistrer le paiement.");
    return reply({ order_reference: order.reference, payment_url: paymentUrl });
  } catch (error) {
    console.error("store-checkout:", error);
    return reply({ error: error instanceof Error ? error.message : "Erreur serveur." }, 500);
  }
});
