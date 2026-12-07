# Cahier des charges - Duel Quiz V1 (MVP)

*Nom provisoire : QUIZCLASH (à vérifier sur l'App Store avant d'acheter un domaine). Version 1.0 - 7 décembre 2026.*

## 1. Vision

**Promesse :** « Défie tes amis en culture générale... et choisis l'épreuve qui les piégera. »

Un duel asynchrone de culture générale, qui se joue en 2 minutes par manche, où l'on a toujours un adversaire.

**Trois différenciateurs face aux Duel Quiz existants :**

1. **Le duel contre fantôme** : tu affrontes l'enregistrement d'un vrai joueur qui a joué les mêmes questions. Tu n'es jamais seul, même au jour 1.
2. **L'épreuve imposée** : à la manche 3, une épreuve différente (Juste Prix ou Vrai/Faux rafale) choisie stratégiquement. Le perdant choisit l'épreuve de la revanche.
3. **Zéro friction** : un ami joue ton duel depuis un lien, dans le navigateur, sans installer l'app ni créer de compte.

**Objectif de la V1 :** prouver que les joueurs lancent spontanément une revanche et reviennent le lendemain. Aucune monétisation, aucune publicité.

## 2. Périmètre

| Inclus dans la V1 | Exclu de la V1 |
| --- | --- |
| Mode Duel ami par lien | Pictionary et Bluff (V1.2 et V2) |
| Mode Duel fantôme (instantané) | Jokers tactiques |
| Défi du jour + partage du résultat | Matchmaking en direct contre des inconnus |
| Mode Solo (entraînement) | Chat, avatars, boutique, abonnement, publicités |
| 3 formats : QCM, Juste Prix, Vrai/Faux rafale | Classement mondial |
| 10 catégories, 3 niveaux de difficulté | Android (V1.1) |
| Statistiques perso, historique, revanche en 1 tap | Tout contenu créé librement par les joueurs |
| Notifications push | Autres langues que le français |
| Web (PWA) + iOS via Capacitor |  |

## 3. Règles du jeu

### 3.1 Structure d'un duel (5 manches, environ 4 à 5 minutes par joueur)

| Manche | Contenu | Points max |
| --- | --- | --- |
| 1 | 3 QCM, catégorie A | 450 |
| 2 | 3 QCM, catégorie B | 450 |
| 3 | **Épreuve imposée** : Juste Prix (3 estimations) ou Vrai/Faux rafale (30 s) | 300 |
| 4 | 3 QCM, difficulté supérieure | 450 |
| 5 | **Finale** : 3 QCM, points doublés | 900 |

Total maximum : 2 550 points. La finale permet de renverser un résultat serré.

Les deux joueurs reçoivent **exactement les mêmes questions** dans le même ordre.

### 3.2 Barème

- **QCM** : bonne réponse = 100 points + bonus de rapidité de 0 à 50 (linéaire sur un chrono de 15 s). Mauvaise réponse ou temps écoulé = 0.
- **Juste Prix** : par question, score = 100 x max(0, 1 - écart / tolérance). La tolérance est définie par question (ex. 50 % de la valeur, ou plus ou moins 50 ans pour une date). 3 questions = 300 max.
- **Vrai/Faux rafale** : 30 secondes, affirmations enchaînées (15 max). +20 par bonne réponse, -10 par erreur, total jamais inférieur à 0. Plafond 300.
- **Finale** : mêmes règles que le QCM, résultat multiplié par 2.
- **Vainqueur** : le total le plus élevé. Égalité = match nul, revanche proposée.

### 3.3 Types de duel

**Duel ami (par lien)**

1. Le créateur choisit la catégorie de la manche 1 parmi 3 tirées au hasard, puis **l'épreuve de la manche 3 pour les deux joueurs** (Juste Prix ou Vrai/Faux).
2. Il joue ses manches, puis partage un lien ou un QR code.
3. L'ami ouvre le lien (web ou app), joue sans compte, et le résultat s'affiche pour les deux.
4. Expiration : un lien non ouvert expire après 7 jours. Si l'ami a commencé sans finir, il a 72 h avant forfait.

**Duel fantôme**

1. Un bouton « Jouer maintenant » lance un duel en moins de 3 secondes.
2. L'adversaire est un fantôme : l'enregistrement complet (réponses, temps) d'un joueur réel ayant déjà joué cette série de questions, ou un bot.
3. Le fantôme est choisi à un niveau proche du joueur (score moyen à plus ou moins 20 %).
4. L'épreuve de la manche 3 est celle du duel d'origine (pas de choix dans ce mode).
5. Les fantômes de joueurs réels sont anonymisés (pseudo généré). Une option dans les réglages permet de ne pas figurer dans les fantômes.
6. Les bots initiaux sont clairement étiquetés « Bot » dans l'interface.

**Revanche** : nouveau duel avec le même adversaire, nouvelles questions, le perdant choisit l'épreuve de la manche 3.

**Solo** : série de 10 QCM de difficulté croissante, record personnel sauvegardé.

### 3.4 Défi du jour

- 10 questions identiques pour tous, renouvelées à minuit (heure de Paris).
- Une seule tentative par jour. Une série (streak) compte les jours consécutifs.
- Résultat partageable en un tap : texte avec grille d'emojis (vert / rouge par question) + lien vers le jeu.
- Comparaison « tu as battu X % des joueurs » affichée seulement à partir de 50 participants.

## 4. Écrans

| Écran | Contenu |
| --- | --- |
| Accueil | Jouer maintenant (fantôme), Défier un ami, Défi du jour, Solo. Aucun menu compliqué. |
| Création de duel | Choix de la catégorie (3 propositions) et de l'épreuve de la manche 3. |
| Manche QCM | Question, 4 réponses, chrono, indicateur de progression. |
| Manche Juste Prix | Saisie numérique ou curseur, unité affichée, validation. |
| Manche Vrai/Faux | Affirmation plein écran, 2 gros boutons, chrono global, score en direct. |
| Résultat de manche | Points gagnés, bonne réponse, courte explication, score comparé. |
| Résultat du duel | Scores des deux joueurs, manche par manche, bouton Revanche, bouton Partager. |
| Mes duels | En cours (à toi / à lui), terminés, historique par adversaire. |
| Défi du jour | Questions, résultat, streak, partage. |
| Profil | Parties jouées, taux de réussite par catégorie, record solo, streak. |
| Réglages | Notifications, option fantôme, supprimer mes données, mentions légales. |

Onboarding : 3 écrans maximum, et un premier duel fantôme proposé immédiatement.

## 5. Architecture technique

| Composant | Choix |
| --- | --- |
| Application | React + Vite, Tailwind CSS |
| Mobile | Capacitor (iOS d'abord, Android en V1.1) |
| Base de données | Supabase PostgreSQL (région UE) avec Row Level Security sur toutes les tables |
| Authentification | Supabase Auth en mode anonyme (aucun compte à créer) |
| Logique serveur | Supabase Edge Functions |
| Déploiement web | Cloudflare Pages |
| Notifications | Capacitor Push Notifications + APNs, envoi par Edge Function |
| Liens de partage | Universal Links iOS + page web de repli |

### 5.1 Principe clé : le serveur fait autorité

Sans cela, les scores seront truqués.

1. Le client demande une manche (`start_round`). Le serveur renvoie les questions **sans la bonne réponse** et horodate l'envoi.
2. Le client envoie ses réponses (`submit_round`). Le serveur vérifie, calcule le temps de réponse à partir de ses propres horodatages (avec une marge de latence plafonnée) et le score.
3. La bonne réponse n'est révélée qu'après soumission.
4. La table des questions n'est jamais lisible directement par le client, uniquement via les fonctions.

### 5.2 Authentification et données personnelles

- Connexion anonyme au premier lancement, pseudo généré automatiquement (type « Renard-Malin-42 »).
- Récupération de compte par e-mail ou Sign in with Apple : plus tard. Attention, Apple impose Sign in with Apple dès que tu proposes une autre connexion tierce.
- Dès qu'un compte existe, Apple exige une suppression de compte dans l'app : le bouton « Supprimer mes données » est donc obligatoire dès la V1.

### 5.3 Modèle de données (tables principales)

| Table | Rôle |
| --- | --- |
| players | id, pseudo, date de création, jeton push, option fantôme |
| questions | id, format, catégorie, difficulté, énoncé, choix, bonne réponse, valeur numérique et tolérance (Juste Prix), explication, source, statut |
| duels | id, créateur, adversaire, statut, format de la manche 3, graine des questions, expiration, indicateur fantôme, référence au fantôme |
| duel\_rounds | duel, numéro de manche, questions utilisées |
| runs | duel, joueur, manche, réponses (JSON), temps, score, horodatages |
| daily\_challenges | date, liste des 10 questions |
| daily\_results | joueur, date, score, détail |
| seen\_questions | joueur, question (évite les répétitions) |
| question\_reports | question, joueur, motif |
| events | événements d'usage first-party pour les métriques |

### 5.4 Fonctions serveur

`create_duel`, `accept_duel` (par jeton de lien), `start_round`, `submit_round`, `get_duel`, `list_duels`, `create_ghost_duel`, `get_daily`, `submit_daily`, `register_push_token`, `report_question`, `delete_account`.

### 5.5 Notifications

- Événements : « ton adversaire a joué », « ton duel expire dans 24 h », « le défi du jour est disponible ».
- Plafond de 2 notifications par jour et par joueur, désactivables dans les réglages.
- La permission est demandée après le premier duel terminé, jamais au lancement.

## 6. Contenu : la banque de questions

C'est le chantier le plus lourd, plus que le code.

**Volume cible au lancement : environ 1 000 questions vérifiées**

| Format | Nombre |
| --- | --- |
| QCM | 600 (60 par catégorie) |
| Vrai/Faux | 300 |
| Juste Prix | 100 |

**Catégories :** histoire, géographie, sciences, sport, cinéma et séries, musique, nature, jeux vidéo, gastronomie, culture générale. **Difficultés :** facile, moyen, difficile.

**Règles de qualité :**

- Une seule réponse possible, sans ambiguïté.
- Pas de question qui devient fausse avec le temps (« le président actuel de... »).
- Une source (URL) obligatoire pour chaque question.
- Pas de citations de paroles, de textes ou d'images protégés.
- Mauvaises réponses plausibles, de même nature que la bonne.

**Chaîne de production :**

1. Génération par lots de 50 questions par catégorie et par format, avec source.
2. Dédoublonnage automatique.
3. Relecture humaine : 100 % des questions difficiles, 20 % d'échantillon sur les autres. Une question non vérifiée reste en statut brouillon et n'est jamais servie.
4. Bouton « Signaler une erreur » dans l'app : une question est retirée automatiquement après 3 signalements, puis revue.

Avec 600 QCM et 12 QCM par duel, un joueur peut enchaîner environ 50 duels avant de voir des répétitions. C'est suffisant pour valider l'intérêt, puis la banque grandit.

## 7. Conformité App Store et légal

- **Règle 4.3 (similarité)** : dans les notes de revue, décrire explicitement les trois différenciateurs (fantôme, épreuve imposée, jeu par lien sans compte).
- **Contenu utilisateur** : la V1 n'en contient quasiment pas (pseudos générés, pas de chat, pas de dessins). Si tu autorises un pseudo modifiable plus tard, ajoute filtre et signalement.
- **Confidentialité** : URL de politique de confidentialité, déclaration « App Privacy » cohérente avec les données réellement collectées, aucun SDK publicitaire ni de pistage tiers (donc pas de fenêtre ATT).
- **RGPD** : données minimales (identifiant anonyme, pseudo, résultats, jeton push), hébergement UE, suppression sur demande.
- **Classification d'âge** : contenu tout public.
- Avant soumission, repasser l'audit de conformité App Store que tu utilises déjà.

## 8. Planning (3 à 4 semaines, environ 8 h par jour)

| Semaine | Objectifs | Livrable |
| --- | --- | --- |
| 1 | Projet et schéma, import de 200 questions, moteur QCM, scoring serveur, Juste Prix, Vrai/Faux, mode Solo | Solo jouable sur le web |
| 2 | Auth anonyme, duel ami par lien, 5 manches, historique, revanche, fantômes et bots, défi du jour et partage | Duels complets sur le web |
| 3 | Banque portée à 1 000 questions, finitions UX et sons, notifications, Capacitor iOS, Universal Links, TestFlight, tests avec 10 à 20 proches | Build iOS testable |
| 4 | Corrections, visuels App Store, description et mots-clés, audit de conformité, soumission, landing page web | App soumise |

## 9. Métriques et critères de décision

Les seuils ci-dessous sont des hypothèses de départ, pas des références de marché.

| Indicateur | Cible indicative |
| --- | --- |
| Revanche lancée après un premier duel | 25 % ou plus |
| Retour à J1 | 30 % ou plus |
| Retour à J7 | 10 % ou plus |
| Duels par joueur actif et par semaine | 3 ou plus |
| Défis du jour partagés | 10 % ou plus des participants |
| Liens de duel ouverts par lien envoyé | 50 % ou plus |

Instrumentation : événements first-party stockés dans Supabase (aucun SDK tiers), consultés par requêtes SQL.

**Décision** après environ 500 installations ou 4 semaines : si la revanche et J7 sont atteints, on ajoute le Bluff puis le Pictionary. Sinon, on pivote sur ce qui retient (le défi du jour, par exemple) ou on arrête.

## 10. Acquisition sans réseaux sociaux

- **ASO** : nom, sous-titre et mots-clés autour de « quiz culture générale duel », captures d'écran montrant le fantôme et le duel.
- **Boucle virale par messagerie** : lien de duel et résultat du défi du jour, partagés dans les conversations privées.
- **Version web jouable et indexable** : pages « quiz culture générale en ligne » ; le lien de duel s'ouvre sans installation, avec invitation à installer après la première partie.
- **Rétention** : streak du défi du jour, notifications, historique de rivalité.
- **Test payant optionnel** : petit budget Apple Search Ads pour mesurer le coût par installation avant d'investir davantage.

## 11. Backlog ordonné avec critères d'acceptation

| N° | Tâche | Critère d'acceptation |
| --- | --- | --- |
| 1 | Initialiser React/Vite/Tailwind/Capacitor, Supabase, déploiement | Écran d'accueil en ligne sur Cloudflare Pages |
| 2 | Banque de questions et import CSV | 200 questions importées, filtrables ; le client ne lit jamais la bonne réponse |
| 3 | Moteur QCM et scoring serveur | Une manche de 3 questions jouable, score recalculé côté serveur |
| 4 | Juste Prix | Barème correct sur 5 cas de test |
| 5 | Vrai/Faux rafale | 30 s, total jamais négatif, plafond 300 |
| 6 | Mode Solo | 10 questions, record sauvegardé |
| 7 | Auth anonyme et pseudo généré | Joueur créé sans saisie, conservé après rechargement |
| 8 | Duel ami par lien | Créateur joue, ami joue sans installer, résultats des deux affichés |
| 9 | Duel 5 manches avec choix de l'épreuve 3 | Flux complet jusqu'au résultat |
| 10 | Historique et revanche | Revanche en 1 tap, le perdant choisit l'épreuve |
| 11 | Fantômes et bots | Duel lancé en moins de 3 s, niveau cohérent |
| 12 | Défi du jour et partage | Mêmes questions pour tous, 1 tentative, texte copiable |
| 13 | Notifications push | 3 événements, plafond 2 par jour, désactivables |
| 14 | Universal Links et PWA | Le lien ouvre l'app si installée, sinon le web |
| 15 | Signalement de question et suppression des données | Bouton fonctionnel, données effacées |
| 16 | Analytics first-party | Événements clés enregistrés, requêtes SQL prêtes |
| 17 | Build iOS et TestFlight | Testeurs invités, aucun crash au parcours principal |
| 18 | Visuels App Store, audit et soumission | Dossier complet envoyé à Apple |

## 12. Risques

| Risque | Mesure |
| --- | --- |
| Démarrage à froid (personne à affronter) | Fantômes et bots dès le premier lancement |
| Refus Apple (règle 4.3) | Différenciateurs visibles dans l'app et décrits dans les notes de revue |
| Erreurs dans les questions | Source obligatoire, relecture, bouton de signalement |
| Triche sur les scores | Calcul et chronométrage côté serveur |
| Rétention faible | Streak, notifications, revanche en 1 tap |
| Charge de production du contenu | Génération par IA et relecture par lots, marge d'une semaine |

## 13. Après la V1 (conditionnel aux métriques)

- **V1.1** : Android, classement entre amis, badges.
- **V1.2** : manche Bluff avec fausses réponses prévalidées.
- **V2** : Pictionary asynchrone, avec signalement et modération.
- **Plus tard** : version premium sans publicité, packs thématiques, matchmaking.

## 14. Décisions à prendre avant de coder

1. Nom définitif (disponibilité App Store et domaine).
2. Identité visuelle : couleurs, mascotte éventuelle, sons.
3. Barèmes : à ajuster après les premiers tests avec des proches.
4. Taille réelle de la banque au lancement, selon le temps de relecture disponible.
