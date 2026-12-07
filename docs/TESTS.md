# Vérifications

| Commande                   | Périmètre                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`             | Analyse des sources et scripts                                                                                      |
| `npm run typecheck`        | Compilation de types en mode strict                                                                                 |
| `npm run test`             | Barèmes des trois épreuves sur le SQL de production, exécuté dans un PostgreSQL embarqué, et validation de l’import |
| `npm run test:integration` | Auth anonyme, RPC PostgREST et sécurité SQL sur la stack locale                                                     |
| `npm run test:e2e`         | Parcours Solo dans Chromium sur un viewport de téléphone                                                            |
| `npm run build`            | Vérification TypeScript et build de production Vite                                                                 |

Démarrer `npm run backend:start` avant les tests d’intégration et Playwright. Le lanceur récupère automatiquement la configuration de l’instance locale et refuse une URL distante. Playwright utilise Chromium installé via `npx playwright install chromium`. On peut indiquer un exécutable déjà installé avec `QUIZCLASH_CHROMIUM=/chemin/vers/chromium npm run test:e2e`.

Si l’environnement Cloud monte le dossier personnel en lecture seule, exécuter au préalable `export SUPABASE_HOME=/tmp/quizclash-supabase` et `export npm_config_cache=/tmp/quizclash-npm`. Ces répertoires sont propres à la session.

Dans le Cloud utilisé pour cette validation, le proxy Docker renvoyait une erreur 403 à la sonde interne de GoTrue, alors que GoTrue répondait directement. Si le CLI arrête les conteneurs avec `HealthCheckTimeoutError` sur Auth, la séquence suivante remplace cette sonde par une vérification directe via la passerelle locale, suivie du test fonctionnel Auth et PostgreSQL.

```sh
npm run backend:start -- --ignore-health-check
curl -fsS http://127.0.0.1:54321/auth/v1/health
npm run test:integration
```
