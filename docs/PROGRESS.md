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

Les phases 0 et 1 ont suivi la spécification jointe à la demande. La phase 2.1 s’appuie sur le [cahier des charges V1 du dépôt](<../Cahier%20des%20charges%20-%20Duel%20Quiz%20V1%20(MVP).md>). Voir [Décisions](DECISIONS.md) et [Tests](TESTS.md) pour les choix du Solo et ses commandes de validation.

## Phase 2.1 · Moteur du duel entre amis

- Le serveur propose trois catégories éligibles. La catégorie A et le format de la manche spéciale sont choisis par le créateur. Le serveur tire une catégorie B différente, puis réserve les questions et leur ordre pour les deux joueurs dans une même transaction.
- Le déroulement comprend deux manches de QCM par catégorie, une manche de trois estimations ou de quinze affirmations au maximum, une manche de QCM difficiles et une finale à points doublés. Les barèmes SQL du Solo sont réutilisés.
- L’ouverture et la soumission concernent une question à la fois. Les QCM ont un délai de 15 secondes avec une marge de réception de 200 ms. Juste Prix utilise 20 secondes par question et les points attribués sont arrondis au centième. La rafale a un seul chronomètre de 30 secondes.
- Le créateur reçoit le chemin d’invitation une seule fois, lors de la création. Le jeton de 256 bits est dans le fragment de l’URL. Le serveur garde uniquement son empreinte SHA-256. Une autre session Supabase anonyme peut accepter l’invitation une seule fois dans les sept jours, puis la fenêtre de jeu dure 72 heures. L’acceptation est autorisée pendant que le créateur joue.
- Les corrections sont réservées au participant qui a enregistré sa réponse. Le résultat compare les totaux et expose le détail par manche. Si un seul joueur a terminé à l’échéance, il gagne par forfait. Si les deux ont terminé avec le même score, le résultat est un match nul. Si aucun joueur n’a terminé à l’échéance, le duel expire sans vainqueur.
- Les données de test de la rafale complètent la banque locale. En production, la sélection reste limitée aux questions validées pour publication.

### Contrat backend

| Opération                                                 | Rôle                                                               |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| `duel_offer()`                                            | Obtenir les trois catégories proposées et l’identifiant de l’offre |
| `create_duel(p_offer_id, p_category_a, p_special_format)` | Réserver le duel et renvoyer le lien d’invitation au créateur      |
| `accept_duel(p_token)`                                    | Rattacher la seconde identité                                      |
| `get_duel(p_duel_id)` et `list_duels()`                   | Lire la progression et les résultats autorisés                     |
| `start_round(p_duel_id, p_round, p_position)`             | Ouvrir la question courante et fixer son échéance                  |
| `submit_round(p_duel_id, p_round, p_position, p_answer)`  | Soumettre une réponse et obtenir la correction                     |

Les appels utilisent les RPC PostgreSQL de Supabase sous le rôle de la session authentifiée, y compris les sessions anonymes. Le verrouillage et les contrôles d’accès vivent dans la transaction qui enregistre la réponse ou l’acceptation.

Les positions commencent à 1. `p_special_format` vaut `estimate` ou `rapid`. `p_answer` est une valeur JSON : index de 0 à 3 pour un QCM, nombre pour Juste Prix, booléen pour une affirmation, ou `null` pour enregistrer l’expiration de la question. Après l’acceptation, `list_duels` permet au second joueur de retrouver le duel avec sa session si la réponse réseau a été perdue.

Pour mettre à niveau une base Supabase locale déjà utilisée en Solo et conserver son historique, appliquer les migrations sans réinitialiser la base. Pour les tests de rafale, charger ensuite le fichier de questions locales supplémentaire. Ces commandes fonctionnent également dans PowerShell.

```sh
npx supabase migration up --local
docker cp supabase/seed/local-duel-questions.sql supabase_db_quizclash:/tmp/quizclash-duel-seed.sql
docker exec supabase_db_quizclash psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f /tmp/quizclash-duel-seed.sql
npm run test:integration
```

### Validation de la phase 2.1

- Les deux migrations ont été appliquées à la base Supabase locale existante. Les tentatives Solo déjà stockées ont été comparées avant et après la migration et sont restées identiques.
- `npm run test:integration` a validé 13 tests sur GoTrue, PostgREST et PostgreSQL 17, dont 8 pour le duel. Deux identités ont joué les cinq mêmes manches. Les autres contrôles couvrent notamment l’acceptation concurrente, les corrections privées, les soumissions tardives ou répétées, la durée de la rafale, l’égalité et le forfait.
- `npm run test` a validé 29 tests unitaires. Les deux parcours navigateur du Solo, le lint, TypeScript et le build réussissent.

## Suite

La phase suivante raccordera les écrans de création, d’invitation et de jeu à ces RPC. La revanche et les notifications restent dans les phases prévues par la feuille de route.

La publication exige un projet Supabase, une banque de production relue et les accès et paramètres propres à l’hébergement Web ou à la signature iOS.
