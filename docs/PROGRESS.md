# Avancement

## Phase 0 · Socle vérifié

- Projet React, TypeScript strict, Vite et Tailwind initialisé dans le dépôt QuizClash.
- Accueil responsive et navigation vers le Solo, le profil et les réglages. Les modes de jeu à venir sont indiqués comme indisponibles sur l’accueil.
- Scripts npm, ESLint, Prettier, Vitest et Playwright opérationnels. Le build et l’installation depuis le verrou npm ont été vérifiés.
- Configuration Capacitor préparée. Les gabarits iOS s’extraient sous Linux. La compilation et la signature seront vérifiées sous macOS.

## Phase 1 · Solo vérifié

- Supabase local exécute les deux migrations et le seed. Une session anonyme peut jouer dix QCM à difficulté croissante en Histoire, Géographie ou Sciences, reprendre la partie, consulter la correction, puis retrouver score, record par catégorie et historique.
- Le serveur sélectionne et fige les questions, date les ouvertures et les réponses, enregistre une réponse par question et protège les corrections des questions à venir. L’historique est propre à l’identité de session.
- L’import CSV couvre les trois formats, vérifie les champs et dédoublonne les entrées. Le lot local comprend 30 QCM, trois estimations et trois affirmations. Les futurs contenus de production passent par la validation éditoriale décrite dans le [guide de la banque](../supabase/seed/README.md).

## Résultats de validation

| Vérification                                                   | Résultat                                                                                                                            |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build` | Réussis                                                                                                                             |
| `npm run test`                                                 | 29 tests réussis, barèmes SQL et import CSV                                                                                         |
| `npm run test:integration`                                     | 5 tests réussis sur GoTrue, PostgREST et PostgreSQL 17                                                                              |
| `npm run test:e2e`                                             | 2 tests réussis dans Chromium en viewport mobile, dont une reprise après actualisation et une soumission retentée après une coupure |
| Import CSV sur PostgreSQL 17                                   | 3 entrées de test insérées, 0 à la relance, collision refusée                                                                       |
| `npm audit --audit-level=high`                                 | 0 vulnérabilité signalée au moment de la vérification                                                                               |

Le cahier des charges du dépôt était absent, donc la spécification fournie dans la demande a servi de référence. Voir [Décisions](DECISIONS.md) et [Tests](TESTS.md) pour les choix, commandes et prérequis.

## Suite

La phase 2 introduira le duel entre amis. Prioriser la réserve immuable des cinq manches, les jetons d’invitation, l’acceptation atomique par une autre identité, puis la comparaison des résultats et la revanche. Juste Prix et Vrai/Faux disposent de barèmes SQL testés. Leurs interfaces jouables seront intégrées avec les duels.

La publication exige un projet Supabase, une banque de production relue et les accès et paramètres propres à l’hébergement Web ou à la signature iOS.
