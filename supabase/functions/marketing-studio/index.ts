import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const OWNER_ID = "8c3e3255-3dd7-44a4-8141-54352e559645";

function outputText(data: any): string {
  if (typeof data.output_text === "string") return data.output_text;
  const parts = (data.output || []).flatMap((item: any) => item.content || []);
  return parts.filter((p: any) => p.type === "output_text").map((p: any) => p.text).join("\n");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Méthode non autorisée." }, 405);
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return reply({ error: "Connexion administrateur requise." }, 401);
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return reply({ error: "La clé IA OpenAI n’est pas encore configurée dans Supabase." }, 503);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  try {
    const { data: authData, error: authError } = await db.auth.getUser(jwt);
    if (authError || authData.user?.id !== OWNER_ID) return reply({ error: "Accès réservé à l’administrateur MackeSpace." }, 403);
    const { data: profile } = await db.from("profiles").select("role").eq("id", OWNER_ID).single();
    if (profile?.role !== "owner") return reply({ error: "Rôle administrateur non autorisé." }, 403);
    const body = await req.json();
    const productId = String(body.product_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(productId)) return reply({ error: "Produit invalide." }, 400);
    const { data: product, error: productError } = await db.from("products")
      .select("id,name,brand,category,description,sale_price,stock_quantity,image_url,is_active")
      .eq("id", productId).single();
    if (productError || !product || product.is_active === false) return reply({ error: "Produit introuvable ou inactif." }, 404);
    if (!product.image_url || new URL(product.image_url).protocol !== "https:") return reply({ error: "Ajoutez une photo publique HTTPS à ce produit." }, 400);
    const price = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Number(product.sale_price || 0)) + " FCFA";
    const productFacts = [
      "Nom: " + product.name, product.brand ? "Marque: " + product.brand : "",
      product.category ? "Catégorie: " + product.category : "",
      product.description ? "Description enregistrée: " + product.description : "",
      "Prix enregistré: " + price,
      product.stock_quantity != null ? "Stock enregistré: " + product.stock_quantity : "",
    ].filter(Boolean).join("\n");
    const textPrompt = `Tu es le rédacteur commercial de MackeSpace, boutique électronique au Mali. Écris une publication prête à copier pour ${String(body.platform || "Facebook et WhatsApp").slice(0,80)}. Ton: ${String(body.tone || "Dynamique et professionnel").slice(0,100)}.
Faits exacts du catalogue:
${productFacts}
Précisions du commerçant: ${String(body.extra || "Aucune").slice(0,500)}
N'invente aucune caractéristique, remise, garantie, disponibilité, livraison, numéro de téléphone ni condition de paiement. Conserve le prix exactement. Fais un titre accrocheur, un court texte clair, un appel à l'action sans numéro inventé et quelques hashtags pertinents. Réponds uniquement en français avec la publication finale.`;
    const textResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-5.5", input: textPrompt }),
    });
    const textData = await textResponse.json();
    if (!textResponse.ok) { console.error("OpenAI text error", textData); return reply({ error: "La génération du texte a échoué. Vérifiez l’accès API OpenAI et le crédit du compte." }, 502); }
    const caption = outputText(textData).trim();
    if (!caption) return reply({ error: "L’IA n’a pas retourné de texte publicitaire." }, 502);
    const imagePrompt = "Create a premium vertical retail advertising visual background for MackeSpace, a modern electronics and phone accessories shop in Mali. Use the supplied product photo as the exact hero product reference. Preserve the real product identity, silhouette, color, buttons, ports, packaging and visible brand marks as faithfully as possible; do not replace it with a different product. Place it prominently with polished studio lighting, realistic shadows and a clean premium retail composition. Brand palette: deep navy blue, royal blue, pale electric blue, with restrained warm-gold accents. Add subtle modern geometric light accents suggesting technology. Leave the lower 28 percent clean and dark enough for readable typography to be overlaid later. Generate absolutely no text, letters, numbers, logos, labels, watermark, badges, or fake product specifications. The exact product price and words will be added separately by the shop software. No people, no extra products, no clutter.";
    const imageResponse = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST", headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-image-2.6-flare", images: [{ image_url: product.image_url }], prompt: imagePrompt, size: "1024x1536", quality: "medium", output_format: "png" }),
    });
    const imageData = await imageResponse.json();
    if (!imageResponse.ok || !imageData.data?.[0]?.b64_json) { console.error("OpenAI image error", imageData); return reply({ error: "Le texte est prêt, mais la création de l’affiche a échoué. Vérifiez l’activation de la génération d’images sur votre compte OpenAI." }, 502); }
    return reply({ caption, headline: String(product.name), image_base64: imageData.data[0].b64_json, product: { id: product.id, name: product.name, sale_price: product.sale_price } });
  } catch (error) {
    console.error("marketing-studio:", error);
    return reply({ error: error instanceof Error ? error.message : "Erreur du studio publicitaire." }, 500);
  }
});
