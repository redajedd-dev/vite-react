# Salon Ritaj POS

Application de caisse et de fidélité pour salon (React + Vite + Tailwind CSS), prête à être lancée en local.

## Prérequis

- Node.js 18 ou supérieur (Node.js 26 LTS a été installé sur ce poste).
- PowerShell : si `npm` est bloqué par la stratégie d'exécution, la stratégie `CurrentUser` a été passée à `RemoteSigned`.

## Démarrage

```bash
npm install
npm run dev
```

Puis ouvrir : **http://localhost:5173**

## Connexion

L'accès se fait par code PIN à 4 chiffres (profil Admin ou membre de l'équipe).

Les PIN ne sont **pas documentés dans ce dépôt**. Ils sont stockés dans la base
(`settings.admin_pin` et `workers.pin`) et se modifient depuis l'onglet **Équipe**
pour l'administrateur.

> 🔒 Changez les codes PIN par défaut après la première connexion et ne les
> communiquez jamais dans le dépôt, un ticket ou une capture d'écran.

> Le serveur écoute sur le réseau local (`host: true`). Depuis un téléphone connecté au même Wi-Fi :
> `http://IP-DE-VOTRE-PC:5173` (l'IP est aussi affichée par Vite au démarrage).

## Configuration Supabase

Le fichier `.env` contient déjà les variables du projet, séparées en deux blocs.

**Frontend (exposé au navigateur)** — uniquement la clé publishable :

```env
VITE_SUPABASE_URL=https://VOTRE-PROJET.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

Les variables `VITE_*` sont intégrées au bundle par Vite : ne jamais y mettre la clé secret.
Après modification de `.env`, redémarrez `npm run dev`.

**Backend (jamais exposé au navigateur)** :

```env
SUPABASE_URL=https://VOTRE-PROJET.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
SUPABASE_JWKS_URL=https://VOTRE-PROJET.supabase.co/auth/v1/.well-known/jwks.json
```

> ⚠️ `SUPABASE_SECRET_KEY` contourne les Row Level Security. Elle doit rester côté serveur,
> ne jamais être préfixée par `VITE_` et ne jamais être commitée. `.env` est ignoré par Git.

### Backend : `@supabase/server`

Le paquet `@supabase/server` est installé. Il sert à créer des handlers serveur qui vérifient
les appelants (JWT utilisateur, clé publishable ou clé secret) et fournissent des clients
Supabase prêts à l'emploi.

```js
import { withSupabase } from '@supabase/server';

export default {
  fetch: withSupabase({ auth: 'user' }, async (_req, ctx) => {
    const { data } = await ctx.supabase.from('clients').select();
    return Response.json(data);
  })
};
```

Les variables `SUPABASE_*` sont lues automatiquement depuis `process.env`.
Avec Node.js, lancer le serveur avec `node --env-file=.env votre-serveur.js`.

Le skill d'aide au développement est installé dans
`.opencode/skills/supabase-server/SKILL.md` (chargé par OpenCode).

### Tables

Le script `supabase/schema.sql` crée les tables `settings`, `workers`, `services`, `clients` et `sales`
avec des données de départ et des politiques RLS de démonstration. Il a été exécuté sur le projet :
les tables et les données de départ (`settings`, `workers`, `services`) sont bien présentes.

### Synchronisation des données

L'application est maintenant branchée sur Supabase via `src/supabaseSync.js` :

- chargement initial de toutes les tables au démarrage ;
- sauvegarde automatique (délai de 500 ms) après chaque modification ;
- `upsert` des lignes modifiées/ajoutées, suppression des lignes retirées ;
- les ventes sont écrites après les clientes pour respecter la clé étrangère `sales.client_id` ;
- une copie reste dans `localStorage` comme secours si Supabase est indisponible.

Pour remplir `clients` et `sales` avec les données de démonstration : connectez-vous en Admin,
puis **Équipe → Réinitialiser les données de démo**. Cette action écrit aussi dans Supabase.

> ⚠️ Les politiques RLS fournies sont des politiques de **démonstration** : la clé publishable
> permet de lire et d'écrire sans authentification Supabase. Pour une mise en production,
> ajoutez Supabase Auth et remplacez ces politiques par des règles restrictives.

## Sécurité

- Les codes PIN ne sont jamais affichés dans l'interface (saisie masquée uniquement).
- **Verrouillage anti-force brute :** après 3 codes PIN erronés, le profil est bloqué
  pendant 1 heure. Le compte à rebours s'affiche et le pavé numérique est désactivé.
  Le verrouillage est conservé après un rechargement de la page (stockage local du navigateur).
- Modifiez le PIN Admin et les PIN de l'équipe après l'installation.
- `.env` n'est pas versionné : ne commitez jamais `SUPABASE_SECRET_KEY` ni de code PIN.
- Le script `supabase/schema.sql` contient des valeurs de démonstration : remplacez-les
  avant d'utiliser l'application en production.

## Commandes utiles

```bash
npm run dev      # serveur de développement
npm run build    # build de production dans dist/
npm run preview  # prévisualiser le build
```

## Structure

```
salon-ritaj-pos/
├── .env
├── .env.example
├── .opencode/
│   └── skills/
│       └── supabase-server/
│           └── SKILL.md
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
├── supabase/
│   └── schema.sql
└── src/
    ├── App.jsx
    ├── index.css
    ├── main.jsx
    ├── supabaseClient.js
    └── supabaseSync.js
```
