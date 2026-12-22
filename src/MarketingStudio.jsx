import { useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import { WandSparkles, Download, Copy, ImagePlus, LoaderCircle, Sparkles } from 'lucide-react';

const money = value => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(value || 0)) + ' FCFA';

export default function MarketingStudio({ products = [] }) {
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [tone, setTone] = useState('Dynamique et professionnel');
  const [platform, setPlatform] = useState('Facebook et WhatsApp');
  const [extra, setExtra] = useState('');
  const [copyText, setCopyText] = useState('');
  const [headline, setHeadline] = useState('');
  const [imageData, setImageData] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canvasRef = useRef(null);
  const selected = useMemo(() => products.find(p => p.id === productId), [products, productId]);

  async function generate() {
    if (!selected) { setError('Ajoutez d’abord un produit au catalogue.'); return; }
    if (!selected.image_url) { setError('Ajoutez une photo au produit avant de créer son affiche.'); return; }
    setBusy(true); setError(''); setCopyText(''); setImageData('');
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('marketing-studio', {
        body: { product_id: selected.id, tone, platform, extra }
      });
      if (invokeError) throw invokeError;
      if (!data?.image_base64 || !data?.caption) throw new Error(data?.error || 'La création publicitaire n’a pas abouti.');
      setCopyText(data.caption);
      setHeadline(data.headline || selected.name);
      setImageData('data:image/png;base64,' + data.image_base64);
    } catch (e) {
      setError(e.message || 'Impossible de contacter le studio IA.');
    } finally { setBusy(false); }
  }

  async function downloadPoster() {
    if (!imageData || !selected) return;
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1080; canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
      const w = image.width * scale, h = image.height * scale;
      ctx.drawImage(image, (canvas.width-w)/2, (canvas.height-h)/2, w, h);
      ctx.fillStyle = 'rgba(9, 29, 68, .84)';
      ctx.fillRect(0, 930, 1080, 420);
      ctx.fillStyle = '#a9c9ff'; ctx.font = 'bold 30px Arial'; ctx.fillText('MACKESPACE • BOUTIQUE ÉLECTRONIQUE', 64, 1000);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 58px Arial';
      const title = headline || selected.name;
      const words = title.split(/\s+/); let line = '', y = 1080;
      for (const word of words) { const test = line ? line + ' ' + word : word; if (ctx.measureText(test).width > 950 && line) { ctx.fillText(line,64,y); line=word; y+=66; } else line=test; }
      if (line) ctx.fillText(line,64,y);
      ctx.fillStyle = '#ffd66b'; ctx.font = 'bold 54px Arial'; ctx.fillText(money(selected.sale_price),64,1288);
      ctx.fillStyle = '#ffffff'; ctx.font = '26px Arial'; ctx.fillText('Commandez maintenant • Contactez MackeSpace',64,1330);
      canvas.toBlob(blob => { if (!blob) return; const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='mackespace-affiche-'+selected.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.png'; a.click(); URL.revokeObjectURL(url); }, 'image/png');
    };
    image.src = imageData;
  }

  async function copyCaption() {
    if (!copyText) return;
    await navigator.clipboard.writeText(copyText);
  }

  return <section className="panel" style={{padding:24}}>
    <div className="panel-head"><div><p className="eyebrow">MACKESPACE • INTELLIGENCE ARTIFICIELLE</p><h2>Studio publicitaire IA</h2><p className="muted">Créez une annonce et une affiche à partir d’un produit de votre catalogue.</p></div><span className="live-pill"><Sparkles size={15}/> Création assistée</span></div>
    {!products.length ? <div className="empty-state"><b>Votre catalogue est vide</b><p>Ajoutez d’abord des produits et leurs photos dans « Produits & stocks ».</p></div> : <div style={{display:'grid',gridTemplateColumns:'minmax(250px, .85fr) minmax(280px,1.15fr)',gap:24}}>
      <div style={{display:'grid',gap:14,alignContent:'start'}}>
        <label className="field-label">Produit à promouvoir<select value={productId} onChange={e=>setProductId(e.target.value)} style={inputStyle}>{products.map(p=><option key={p.id} value={p.id}>{p.name} — {money(p.sale_price)}</option>)}</select></label>
        {selected && <div style={{display:'flex',gap:12,alignItems:'center',padding:12,background:'#f4f7fc',borderRadius:12}}>
          {selected.image_url ? <img src={selected.image_url} alt="" style={{width:76,height:76,objectFit:'cover',borderRadius:10}}/> : <ImagePlus/>}
          <div><b>{selected.name}</b><div className="muted">{money(selected.sale_price)}</div><small className="muted">Stock : {selected.stock_quantity ?? 'Non renseigné'}</small></div>
        </div>}
        <label className="field-label">Style de rédaction<select value={tone} onChange={e=>setTone(e.target.value)} style={inputStyle}><option>Dynamique et professionnel</option><option>Élégant et haut de gamme</option><option>Simple et direct</option><option>Promotionnel et urgent</option><option>Chaleureux et local</option></select></label>
        <label className="field-label">Réseaux ciblés<select value={platform} onChange={e=>setPlatform(e.target.value)} style={inputStyle}><option>Facebook et WhatsApp</option><option>Instagram</option><option>WhatsApp uniquement</option><option>Facebook uniquement</option></select></label>
        <label className="field-label">Précisions facultatives<textarea value={extra} onChange={e=>setExtra(e.target.value)} placeholder="Ex. livraison payante, offre limitée, contact WhatsApp…" rows={3} style={{...inputStyle,resize:'vertical'}}/></label>
        <button className="primary" onClick={generate} disabled={busy || !selected}><WandSparkles size={17}/>{busy ? 'Création en cours…' : 'Créer le texte et l’affiche'}</button>
        <small className="muted">L’IA utilise le nom et le prix enregistrés. Vérifiez toujours l’affiche avant publication.</small>
        {error && <div className="alert error">{error}</div>}
      </div>
      <div style={{display:'grid',gap:14,alignContent:'start'}}>
        {busy && <div className="empty-state"><LoaderCircle className="spin" size={26}/><b>L’IA prépare votre publicité…</b><p>La création de l’affiche peut prendre quelques instants.</p></div>}
        {!busy && !imageData && <div className="empty-state" style={{minHeight:300,display:'grid',placeContent:'center'}}><WandSparkles size={34}/><b>Votre affiche apparaîtra ici</b><p>Sélectionnez un produit puis lancez la création.</p></div>}
        {imageData && <><div style={{background:'#edf2fa',borderRadius:14,overflow:'hidden'}}><img src={imageData} alt="Fond publicitaire généré par IA" style={{display:'block',width:'100%',maxHeight:440,objectFit:'contain'}}/></div><div style={{display:'flex',gap:10,flexWrap:'wrap'}}><button className="primary" onClick={downloadPoster}><Download size={16}/> Télécharger l’affiche PNG</button><button className="secondary" onClick={copyCaption}><Copy size={16}/> Copier le texte</button></div><div className="panel" style={{padding:16,background:'#f8faff'}}><div style={{fontWeight:800,marginBottom:8}}>Texte publicitaire</div><pre style={{whiteSpace:'pre-wrap',fontFamily:'inherit',fontSize:14,lineHeight:1.6,margin:0}}>{copyText}</pre></div></>}
      </div>
    </div>}
    <style>{`.field-label{display:grid;gap:7px;font-size:13px;font-weight:700;color:#34445d}.spin{animation:spin 1.2s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}@media(max-width:760px){.panel>div[style*=grid-template-columns]{grid-template-columns:1fr!important}}`}</style>
  </section>;
}

const inputStyle = {width:'100%',boxSizing:'border-box',padding:'11px 12px',border:'1px solid #dce4ef',borderRadius:10,background:'#fff',font:'inherit',color:'#24334d'};
