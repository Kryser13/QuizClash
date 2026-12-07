# QuizClash

QuizClash est un jeu de culture générale en français. La première version de développement permet de jouer en Solo, sans compte à créer. Chaque tentative propose dix QCM de difficulté croissante et un record par catégorie conservé côté serveur.

## Démarrer en local

Prérequis ‒ Node.js 24 LTS (ou Node.js 22 à partir de 22.15), npm et un moteur Docker démarré. Au premier lancement, le registre Supabase doit être accessible pour télécharger les images.

```sh
npm ci
npm run backend:start
npm run backend:env
npm run dev
```

Ouvrir l’adresse annoncée par Vite, généralement `http://localhost:5173`, puis choisir **Jouer solo**. Le démarrage local applique les migrations et charge le jeu de questions de `supabase/seed/local-questions.sql`. `npm run backend:env` crée `.env.local` avec l’URL locale et la clé publiable. Un fichier existant est conservé. Pour un autre environnement, utiliser [.env.example](.env.example) et renseigner les valeurs publiques du projet.

`npm run backend:stop` arrête les conteneurs. `npm run backend:reset` réinitialise la base **locale** et efface les tentatives locales avant de rejouer migrations et seed.

## Vérifier

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:integration
npx playwright install chromium
npm run test:e2e
```

Les deux dernières suites de tests nécessitent la stack locale démarrée. Voir [Tests](docs/TESTS.md) pour les vérifications couvertes et la configuration en environnement Cloud.

## Environnements de publication

Appliquer les migrations au projet Supabase cible, activer les connexions anonymes et charger une banque validée par l’équipe éditoriale. Fournir `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` à Vite au moment du build. Réserver `DATABASE_URL` aux outils d’administration et au shell qui exécute l’import. Le seed local sert aux vérifications de développement.

Pour préparer Cloudflare Pages, utiliser `npm run build` et publier le répertoire `dist`. La règle de routage de `public/_redirects` transfère les routes React vers l’application. Pour iOS, sur macOS avec Xcode, construire avec une URL HTTPS accessible à l’appareil, lancer `npx cap add ios` une première fois, puis `npx cap sync ios` et `npx cap open ios`. L’identifiant Capacitor `com.quizclash.game` est provisoire.

Voir [Architecture](docs/ARCHITECTURE.md), [Décisions](docs/DECISIONS.md), [Sécurité](docs/SECURITY.md), [Feuille de route](docs/ROADMAP.md) et [Avancement](docs/PROGRESS.md).
