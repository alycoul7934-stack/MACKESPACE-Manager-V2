# MACKESPACE Manager V2 — première interface

Application React + Vite connectée au projet Supabase `MackeSpace Manager V2`.

## Inclus dans cette première version

- Connexion par e-mail et mot de passe via Supabase Auth.
- Vérification du profil `owner` avant l'accès au tableau de bord.
- Tableau de bord avec indicateurs de produits, stocks, chiffre d'affaires et dépenses récentes.
- Ajout et consultation des produits.
- Ajout et consultation des fournisseurs.
- Saisie et consultation des dépenses.
- Interface responsive pour écran mobile et ordinateur.
- Les données sont enregistrées dans les tables Supabase existantes, avec les politiques RLS.

## Configuration

1. Installer Node.js 20 ou plus récent.
2. Dans ce dossier, copier `.env.example` vers `.env.local`.
3. Dans `.env.local`, renseigner l'URL et la clé **Publishable** du projet Supabase :

```env
VITE_SUPABASE_URL=https://ovzajjmnpiwkojcpyuhh.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...votre_cle...
```

4. Installer les dépendances et lancer le serveur :

```bash
npm install
npm run dev
```

5. Ouvrir l'adresse locale affichée par Vite et se connecter avec le compte Auth Owner créé dans Supabase.

Pour produire la version optimisée :

```bash
npm run build
```

## Sécurité

- Seule la clé Publishable doit être utilisée dans le navigateur.
- Ne jamais mettre une clé `service_role` ou `sb_secret_...` dans `.env.local` côté client.
- Les accès aux données sont contrôlés par les politiques RLS de Supabase.
- Le compte doit posséder un profil `owner` dans `public.profiles`.

## État des modules

| Module | État |
|---|---|
| Authentification Owner | Implémentée |
| Tableau de bord | Indicateurs et ventes récentes |
| Produits / stocks | Consultation et ajout |
| Fournisseurs | Consultation et ajout |
| Dépenses | Consultation et saisie |
| Ventes | Interface à développer |
| Achats et lignes d'achat | Interface à développer |
| Paiements / caisse | Interface à développer |
| Rapports et exports PDF/Excel | À développer |
| Mode hors ligne et synchronisation | À développer |
| Application installable Android / Windows | À préparer après validation de la version web |

Cette livraison est le **squelette fonctionnel initial**, pas encore la version finale complète. Les formulaires de ventes et d'achats devront être construits avec des transactions atomiques côté base de données afin de maintenir correctement les stocks et les paiements.
