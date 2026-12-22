# Studio publicitaire IA MackeSpace

## Fonctionnement
- Le menu **Studio publicitaire IA** est réservé au compte Owner dans MackeSpace Manager.
- L'administrateur choisit un produit du catalogue, son style de rédaction et le réseau cible.
- La fonction Supabase `marketing-studio` relit les informations du produit depuis la base, génère une publication en français et transforme la photo du produit en fond publicitaire.
- Le logiciel superpose ensuite le nom exact du produit et son prix enregistré sur l'affiche. Le téléchargement se fait en PNG.
- L'administrateur relit et valide le texte et l'affiche avant toute publication. Rien n'est publié automatiquement.

## Configuration requise
Dans Supabase Dashboard > Project Settings > Edge Functions > Secrets, ajouter :
- `OPENAI_API_KEY` : clé API OpenAI du commerçant.

Ne jamais mettre cette clé dans le code du navigateur, dans Vercel comme variable `VITE_*`, ni dans GitHub. Elle est utilisée uniquement par la fonction serveur Supabase.

Le compte API OpenAI doit disposer de crédits et de l'accès à la génération d'images GPT Image. Une vérification de l'organisation peut être requise par OpenAI. La génération d'images entraîne des coûts d'API selon le modèle et la qualité.

## Conditions
- Le produit doit être actif.
- Une URL HTTPS publique de photo doit être renseignée dans `products.image_url`.
- Les prix et informations affichés proviennent du catalogue. L'IA ne doit pas inventer de caractéristiques, de promotions, de livraison ou de contacts.
- Le visuel généré est un brouillon publicitaire : vérifier le respect de la photo produit avant diffusion.
