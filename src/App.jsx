import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowUpFromLine, Boxes, Building2, ChartNoAxesCombined,
  CircleDollarSign, ClipboardList, CreditCard, LayoutDashboard, LogOut, Menu,
  Package, Plus, Search, Settings, ShoppingBag, Truck, Wallet, X, Zap
} from 'lucide-react';
import { supabase, supabaseConfigured } from './lib/supabase';
import MarketingStudio from './MarketingStudio';

const NAV = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'products', label: 'Produits & stocks', icon: Package },
  { id: 'suppliers', label: 'Fournisseurs', icon: Truck },
  { id: 'sales', label: 'Ventes', icon: ShoppingBag },
  { id: 'weborders', label: 'Commandes en ligne', icon: ClipboardList },
  { id: 'marketing', label: 'Studio publicitaire IA', icon: Zap },
  { id: 'purchases', label: 'Achats', icon: ArrowDownToLine },
  { id: 'expenses', label: 'Dépenses', icon: Wallet },
];

const money = (value) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(value || 0)) + ' F CFA';
const today = () => new Date().toISOString().slice(0, 10);

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (authError) setError(authError.message);
    setBusy(false);
    if (!authError) onLogin();
  }
  return <main className="login-shell">
    <div className="login-art"><div className="brand-mark"><Zap size={28} fill="currentColor" /></div><p className="eyebrow">GESTION COMMERCIALE</p><h1>Votre commerce,<br /><span>en mouvement.</span></h1><p className="muted-light">Stocks, ventes, achats et dépenses réunis dans un seul espace.</p><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /></div>
    <form className="login-card" onSubmit={submit}>
      <div className="brand-line"><span className="brand-mark small"><Zap size={18} fill="currentColor" /></span><strong>MackeSpace</strong></div>
      <p className="eyebrow">ESPACE ADMINISTRATEUR</p><h2>Bon retour.</h2><p className="muted">Connectez-vous avec votre compte Owner.</p>
      <label>Adresse e-mail<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nom@exemple.com" /></label>
      <label>Mot de passe<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Votre mot de passe" /></label>
      {error && <div className="alert error">{error}</div>}
      <button className="primary full" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'} <span>→</span></button>
      <p className="login-foot">Accès sécurisé par Supabase Auth</p>
    </form>
  </main>;
}

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState('dashboard');
  const [mobileNav, setMobileNav] = useState(false);
  const [data, setData] = useState({ products: [], suppliers: [], sales: [], purchases: [], expenses: [], store_orders: [] });
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState('');

  const loadProfile = useCallback(async (user) => {
    if (!user) { setProfile(null); return; }
    const { data: row, error } = await supabase.from('profiles').select('id,display_name,role').eq('id', user.id).single();
    if (error) throw error;
    if (row.role !== 'owner') throw new Error("Ce compte n'a pas le rôle Owner autorisé.");
    setProfile(row);
  }, []);

  const refresh = useCallback(async () => {
    if (!session?.user) return;
    const tables = ['products', 'suppliers', 'sales', 'purchases', 'expenses', 'store_orders'];
    const results = await Promise.all(tables.map(async (table) => {
      const result = await supabase.from(table)
        .select(table === 'store_orders' ? '*,store_order_items(*)' : '*')
        .order(table === 'products' || table === 'suppliers' || table === 'store_orders' ? 'created_at' : table === 'sales' ? 'sale_date' : table === 'purchases' ? 'purchase_date' : 'expense_date', { ascending: false })
        .limit(100);
      return { table, ...result };
    }));
    const successful = results.filter((result) => !result.error);
    setData((previous) => ({
      ...previous,
      ...Object.fromEntries(successful.map((result) => [result.table, result.data || []]))
    }));
    const failed = results.filter((result) => result.error);
    if (failed.length) setNotice('Certaines rubriques n’ont pas pu se charger : ' + failed.map(result => result.table).join(', '));
  }, [session]);

  useEffect(() => {
    if (!supabaseConfigured) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getSession().then(async ({ data: { session: current } }) => {
      if (!alive) return;
      setSession(current);
      try { if (current?.user) await loadProfile(current.user); } catch (e) { setNotice(e.message); }
      if (alive) setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, current) => {
      setSession(current);
      if (!current) setProfile(null);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [loadProfile]);

  useEffect(() => {
    if (session?.user && !profile) loadProfile(session.user).catch(e => setNotice(e.message));
  }, [session, profile, loadProfile]);

  useEffect(() => {
    if (profile) refresh().catch(e => setNotice(e.message));
  }, [profile, refresh]);

  const totals = useMemo(() => ({
    stock: data.products.reduce((n, p) => n + Number(p.stock_quantity || 0), 0),
    sales: data.sales.filter(s => s.status === 'completed').reduce((n, s) => n + Number(s.total_amount || 0), 0),
    expenses: data.expenses.reduce((n, e) => n + Number(e.amount || 0), 0),
    low: data.products.filter(p => Number(p.stock_quantity || 0) <= Number(p.minimum_stock || 0)).length,
  }), [data]);

  async function signOut() { await supabase.auth.signOut(); setSession(null); setProfile(null); setData({ products: [], suppliers: [], sales: [], purchases: [], expenses: [], store_orders: [] }); }
  async function updateOrderStatus(id, status) {
    const { error } = await supabase.from('store_orders').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
    if (error) { setNotice(error.message); return; }
    setNotice('Statut de la commande mis à jour.'); await refresh();
  }

  async function saveRecord(table, values) {
    const { error } = await supabase.from(table).insert(values);
    if (error) throw error;
    setModal(''); setSearch(''); await refresh(); setNotice('Enregistrement effectué.');
  }

  if (!supabaseConfigured) return <div className="setup-screen"><div className="setup-card"><div className="brand-mark"><Zap /></div><h1>Configuration requise</h1><p>Les variables <code>VITE_SUPABASE_URL</code> et <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> doivent être configurées dans Vercel.</p></div></div>;
  if (loading) return <div className="loading-screen"><div className="spinner" /><span>Préparation de votre espace…</span></div>;
  if (!session) return <Login onLogin={() => supabase.auth.getSession().then(({data})=>setSession(data.session))} />;
  if (!profile) return <div className="loading-screen"><div className="spinner" /><span>{notice || 'Vérification du profil Owner…'}</span><button className="ghost" onClick={signOut}>Se déconnecter</button></div>;

  const current = NAV.find(n => n.id === page) || NAV[0];
  const filtered = (rows, fields) => rows.filter(row => fields.some(f => String(row[f] ?? '').toLowerCase().includes(search.toLowerCase())));
  const rows = page === 'products' ? filtered(data.products, ['name','brand','category','sku']) : page === 'suppliers' ? filtered(data.suppliers, ['name','phone','email']) : page === 'sales' ? filtered(data.sales, ['reference','customer_name','customer_phone']) : page === 'purchases' ? filtered(data.purchases, ['reference','status']) : page === 'expenses' ? filtered(data.expenses, ['title','category','reference']) : page === 'weborders' ? filtered(data.store_orders, ['reference','customer_name','customer_phone','status']) : [];

  return <div className="app-shell">
    <aside className={mobileNav ? 'sidebar open' : 'sidebar'}>
      <div className="sidebar-brand"><span className="brand-mark"><Zap size={20} fill="currentColor" /></span><div><strong>MackeSpace</strong><small>MANAGER V2</small></div><button className="icon-btn close-nav" onClick={()=>setMobileNav(false)}><X size={18}/></button></div>
      <div className="nav-caption">MENU PRINCIPAL</div>
      <nav>{NAV.map(item => <button key={item.id} className={page === item.id ? 'nav-item active' : 'nav-item'} onClick={()=>{setPage(item.id);setMobileNav(false);setSearch('');}}><item.icon size={18}/><span>{item.label}</span>{item.id === 'products' && totals.low > 0 && <i>{totals.low}</i>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="secure-note"><Activity size={16}/><span>Base de données sécurisée<br/><b>Connexion active</b></span></div><button className="nav-item" onClick={signOut}><LogOut size={18}/><span>Déconnexion</span></button></div>
    </aside>
    {mobileNav && <button className="nav-scrim" onClick={()=>setMobileNav(false)} aria-label="Fermer le menu"/>}
    <main className="main-area">
      <header className="topbar"><div className="top-left"><button className="icon-btn menu-btn" onClick={()=>setMobileNav(true)}><Menu size={20}/></button><div><p className="breadcrumb">MACKESPACE <span>/</span> {current.label.toUpperCase()}</p><h1>{current.label}</h1></div></div><div className="top-actions"><span className="today">{new Date().toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</span><div className="avatar">{(profile.display_name || 'A').slice(0,1).toUpperCase()}</div><div className="user-label"><b>{profile.display_name || 'Administrateur'}</b><small>Propriétaire</small></div></div></header>
      <div className="page-content">
        {notice && <div className="notice"><span>{notice}</span><button onClick={()=>setNotice('')}>×</button></div>}
        {page === 'dashboard' ? <Dashboard data={data} totals={totals} onNavigate={setPage}/> : page === 'marketing' ? <MarketingStudio products={data.products.filter(p => p.is_active !== false)} /> :
          <section className="panel">
            <div className="panel-head"><div><p className="eyebrow">GESTION</p><h2>{current.label}</h2><p className="muted">{page === 'products' ? 'Catalogue, prix et niveaux de stock.' : page === 'suppliers' ? 'Répertoire de vos partenaires.' : page === 'expenses' ? 'Suivi des sorties de caisse.' : page === 'weborders' ? 'Commandes clients reçues depuis la boutique publique.' : 'Historique des opérations enregistrées.'}</p></div>{['products','suppliers','expenses'].includes(page) && <button className="primary" onClick={()=>setModal(page)}><Plus size={17}/> Ajouter</button>}</div>
            <div className="table-tools"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher…" /></div><span>{rows.length} résultat(s)</span></div>
            {page === 'weborders' ? <OrderTable rows={rows} onStatusChange={updateOrderStatus}/> : <DataTable page={page} rows={rows}/>}
          </section>}
      </div>
    </main>
    {modal && <RecordModal type={modal} products={data.products} onClose={()=>setModal('')} onSave={saveRecord}/>}
  </div>;
}

function Dashboard({ data, totals, onNavigate }) {
  const recent = [...data.sales].slice(0,5);
  return <div className="dashboard">
    <div className="welcome-row"><div><p className="eyebrow">VOTRE ACTIVITÉ</p><h2>Bonjour, bienvenue chez MackeSpace.</h2><p className="muted">Voici un aperçu de votre commerce.</p></div><span className="live-pill"><i/> Système opérationnel</span></div>
    <div className="stats-grid">
      <Stat icon={CircleDollarSign} label="Chiffre d'affaires" value={money(totals.sales)} tone="blue" note="Ventes terminées"/>
      <Stat icon={Boxes} label="Articles en stock" value={money(totals.stock).replace(' F CFA','')} tone="violet" note={data.products.length + ' références produits'}/>
      <Stat icon={Wallet} label="Dépenses enregistrées" value={money(totals.expenses)} tone="orange" note={data.expenses.length + ' opérations'}/>
      <Stat icon={Activity} label="Alertes de stock" value={totals.low} tone="red" note="Au seuil minimum ou en dessous"/>
    </div>
    <div className="dashboard-grid"><section className="panel"><div className="panel-head compact"><div><p className="eyebrow">DERNIÈRES OPÉRATIONS</p><h3>Ventes récentes</h3></div><button className="text-btn" onClick={()=>onNavigate('sales')}>Tout voir →</button></div><DataTable page="sales" rows={recent}/></section>
      <section className="panel shortcuts"><p className="eyebrow">ACCÈS RAPIDE</p><h3>Que souhaitez-vous faire ?</h3>{[{id:'products',icon:Package,label:'Ajouter un produit',desc:'Enrichir votre catalogue'},{id:'suppliers',icon:Truck,label:'Nouveau fournisseur',desc:'Gérer vos partenaires'},{id:'expenses',icon:Wallet,label:'Saisir une dépense',desc:'Suivre une sortie de caisse'}].map(x=><button className="shortcut" key={x.id} onClick={()=>onNavigate(x.id)}><span className="shortcut-icon"><x.icon size={18}/></span><span><b>{x.label}</b><small>{x.desc}</small></span><span className="shortcut-arrow">→</span></button>)}</section></div>
    <div className="bottom-note"><ChartNoAxesCombined size={18}/><span>Les indicateurs sont calculés à partir des données de votre base Supabase.</span></div>
  </div>;
}

function Stat({icon:Icon,label,value,tone,note}) { return <div className="stat-card"><div className={'stat-icon '+tone}><Icon size={20}/></div><p>{label}</p><strong>{value}</strong><small>{note}</small></div>; }

function DataTable({page,rows}) {
  if (!rows.length) return <div className="empty-state"><div className="empty-icon"><ClipboardList size={24}/></div><b>Aucune donnée pour le moment</b><p>Les éléments enregistrés apparaîtront ici.</p></div>;
  const configs = {
    products: [['name','Produit'],['category','Catégorie'],['sale_price','Prix de vente'],['stock_quantity','Stock']],
    suppliers: [['name','Fournisseur'],['phone','Téléphone'],['email','E-mail'],['address','Adresse']],
    sales: [['reference','Référence'],['customer_name','Client'],['sale_date','Date'],['total_amount','Montant']],
    purchases: [['reference','Référence'],['purchase_date','Date'],['status','Statut'],['total_amount','Montant']],
    expenses: [['title','Dépense'],['category','Catégorie'],['expense_date','Date'],['amount','Montant']],
  };
  return <div className="table-wrap"><table><thead><tr>{configs[page].map(([key,label])=><th key={key}>{label}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id}>{configs[page].map(([key])=><td key={key}>{['sale_price','total_amount','amount'].includes(key) ? money(row[key]) : key.endsWith('_date') ? new Date(row[key]).toLocaleDateString('fr-FR') : key === 'stock_quantity' ? <span className={Number(row[key]) <= Number(row.minimum_stock || 0) ? 'stock low' : 'stock'}>{row[key]}</span> : row[key] || '—'}</td>)}</tr>)}</tbody></table></div>;
}


function OrderTable({rows,onStatusChange}) {
  if (!rows.length) return <div className="empty-state"><div className="empty-icon"><ClipboardList size={24}/></div><b>Aucune commande en ligne</b><p>Les commandes validées par les clients apparaîtront ici.</p></div>;
  const labels = {pending_payment:'Paiement en attente',paid:'Payée',confirmed:'Confirmée',preparing:'En préparation',out_for_delivery:'En livraison',delivered:'Livrée',cancelled:'Annulée',payment_failed:'Paiement échoué'};
  const next = ['confirmed','preparing','out_for_delivery','delivered','cancelled'];
  return <div className="table-wrap"><table><thead><tr><th>Commande</th><th>Client</th><th>Articles</th><th>Total</th><th>Paiement</th><th>Livraison</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td><b>{row.reference}</b><small style={{display:'block'}}>{new Date(row.created_at).toLocaleString('fr-FR')}</small></td><td>{row.customer_name}<small style={{display:'block'}}>{row.customer_phone}</small><small style={{display:'block'}}>{row.delivery_address}</small>{row.delivery_latitude && row.delivery_longitude && <a href={`https://www.google.com/maps?q=${row.delivery_latitude},${row.delivery_longitude}`} target="_blank" rel="noreferrer">Voir GPS ↗</a>}</td><td>{(row.store_order_items||[]).map(x=><div key={x.id}>{x.quantity} × {x.product_name}</div>)}</td><td>{money(row.total_amount)}</td><td>{row.payment_status === 'succeeded' ? 'Payé' : row.payment_status === 'failed' ? 'Échec' : 'En attente'}</td><td><select value={row.status} onChange={e=>onStatusChange(row.id,e.target.value)}>{[row.status,...(row.payment_status === 'succeeded' ? next : ['cancelled']).filter(x=>x!==row.status)].map(x=><option key={x} value={x}>{labels[x]||x}</option>)}</select><small style={{display:'block'}}>{labels[row.status]||row.status}</small></td></tr>)}</tbody></table></div>;
}

function RecordModal({type,products=[],onClose,onSave}) {
  const categories = ['Smartphones','Ordinateurs','Accessoires téléphoniques','Accessoires informatiques','Tablettes','Montres connectées','Écouteurs connectés','Téléviseurs','Énergie solaire','Autre'];
  const brandByCategory = {
    Smartphones:['Samsung','Apple','Tecno','Infinix','Xiaomi','Itel','Autre'],
    Ordinateurs:['HP','Lenovo','Dell','Apple','Asus','Acer','Autre'],
    'Accessoires téléphoniques':['Samsung','Apple','Tecno','Infinix','Xiaomi','Autre'],
    'Accessoires informatiques':['HP','Lenovo','Dell','Logitech','Autre'],
    Tablettes:['Samsung','Apple','Lenovo','Tecno','Autre'],
    'Montres connectées':['Samsung','Apple','Huawei','Xiaomi','Autre'],
    'Écouteurs connectés':['Samsung','Apple','Huawei','Anker','Autre'],
    Téléviseurs:['Samsung','LG','TCL','Nova','Autre'],
    'Énergie solaire':['Huawei','Mars','Lunlan','Autre'],
    Autre:['Autre']
  };
  const [busy,setBusy] = useState(false); const [error,setError] = useState('');
  const [form,setForm] = useState(() => type === 'expenses' ? {date:today(),payment_method:'cash'} : {}); const [photo,setPhoto] = useState(null); const [photoPreview,setPhotoPreview] = useState('');
  const fields = {
    products: [{k:'name',l:'Nom du produit',req:true,catalog:true},{k:'category',l:'Catégorie',select:'category'},{k:'brand',l:'Marque',select:'brand'},{k:'sku',l:'Référence / SKU'},{k:'image_url',l:'URL de la photo du produit'},{k:'purchase_price',l:'Prix d’achat',num:true},{k:'sale_price',l:'Prix de vente',num:true},{k:'stock_quantity',l:'Stock initial',num:true},{k:'minimum_stock',l:'Seuil d’alerte',num:true}],
    suppliers: [{k:'name',l:'Nom du fournisseur',req:true},{k:'phone',l:'Téléphone'},{k:'email',l:'E-mail',email:true},{k:'address',l:'Adresse'}],
    expenses: [{k:'title',l:'Libellé de la dépense',req:true},{k:'category',l:'Catégorie'},{k:'amount',l:'Montant (FCFA)',num:true,req:true},{k:'date',l:'Date',date:true},{k:'payment_method',l:'Mode de paiement',select:true}],
  }[type];
  const labels = {products:'Nouveau produit',suppliers:'Nouveau fournisseur',expenses:'Nouvelle dépense'};
  async function submit(e) { e.preventDefault(); setBusy(true);setError(''); const values={...form}; try { if(type==='products'){ if(values.category==='Autre') values.category=values.category_other||''; delete values.category_other; if(values.brand==='Autre') values.brand=values.brand_other||''; delete values.brand_other; } if(type==='products' && photo){ const ext = photo.name.split('.').pop()?.toLowerCase() || 'jpg'; const path = `${crypto.randomUUID()}.${ext}`; const {error:uploadError}=await supabase.storage.from('mackespace-product-images').upload(path,photo,{cacheControl:'3600',upsert:false,contentType:photo.type}); if(uploadError) throw uploadError; const {data:publicData}=supabase.storage.from('mackespace-product-images').getPublicUrl(path); values.image_url=publicData.publicUrl; } if(type==='expenses'){values.expense_date=values.date || today();delete values.date;} Object.keys(values).forEach(k=>{if(values[k]==='' || values[k]===undefined) delete values[k];}); ['purchase_price','sale_price','stock_quantity','minimum_stock','amount'].forEach(k=>{if(values[k]!==undefined) values[k]=Number(values[k]);}); await onSave(type,values); } catch(err){setError(err.message || 'Impossible d’enregistrer.');} finally {setBusy(false);} }
  return <div className="modal-backdrop" onMouseDown={onClose}><form className="modal-card" onSubmit={submit} onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><div><p className="eyebrow">MACKESPACE</p><h2>{labels[type]}</h2></div><button type="button" className="icon-btn" onClick={onClose}><X/></button></div><div className="form-grid">{fields.filter(f=>!(type==='products' && f.k==='image_url')).map(f=><label key={f.k} className={f.k==='address'?'wide':''}>{f.l}{f.select==='category'?<><select value={form.category||''} onChange={e=>setForm({...form,category:e.target.value,brand:'',brand_other:''})}><option value="">Choisir une catégorie</option>{categories.map(x=><option key={x}>{x}</option>)}</select>{form.category==='Autre'&&<input placeholder="Saisir la catégorie" value={form.category_other||''} onChange={e=>setForm({...form,category_other:e.target.value})}/>}</>:f.select==='brand'?<><select value={form.brand||''} onChange={e=>setForm({...form,brand:e.target.value})}><option value="">Choisir une marque</option>{(brandByCategory[form.category]||['Autre']).map(x=><option key={x}>{x}</option>)}</select>{form.brand==='Autre'&&<input placeholder="Saisir la marque" value={form.brand_other||''} onChange={e=>setForm({...form,brand_other:e.target.value})}/>}</>:f.select?<select value={form[f.k]||'cash'} onChange={e=>setForm({...form,[f.k]:e.target.value})}><option value="cash">Espèces</option><option value="orange_money">Orange Money</option><option value="moov_money">Moov Money</option><option value="wave">Wave</option><option value="bank_transfer">Virement bancaire</option></select>:<input list={f.catalog?'product-catalog':undefined} type={f.date?'date':f.num?'number':f.email?'email':'text'} min={f.num?'0':undefined} step={f.num?'0.01':undefined} required={!!f.req} value={form[f.k] ?? (f.k==='date'?today():'')} onChange={e=>setForm({...form,[f.k]:e.target.value})}/>}</label>)}</div>{type==='products'&&<datalist id="product-catalog">{products.map(p=><option key={p.id} value={p.name}>{[p.brand,p.category,p.sku].filter(Boolean).join(' · ')}</option>)}</datalist>}{type==='products'&&<div className="photo-upload"><label htmlFor="product-photo">Photo du produit (facultatif)</label><input id="product-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0]||null; if(file && file.size>5*1024*1024){setError('La photo ne doit pas dépasser 5 Mo.');e.target.value='';return;} setError('');setPhoto(file);setPhotoPreview(file?URL.createObjectURL(file):'');}}/><small>Choisissez une image depuis la galerie de votre téléphone (JPG, PNG ou WEBP, 5 Mo maximum).</small>{photoPreview&&<img src={photoPreview} alt="Aperçu du produit" style={{maxWidth:'100%',maxHeight:180,objectFit:'contain',borderRadius:12,marginTop:10}}/>}</div>}{error&&<div className="alert error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Annuler</button><button className="primary" disabled={busy}>{busy?'Enregistrement…':'Enregistrer'}</button></div></form></div>;
}

export default App;