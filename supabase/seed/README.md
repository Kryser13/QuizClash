# Banque de questions

## Données locales

Le seed [local-questions.sql](local-questions.sql) active 30 QCM, trois estimations et trois affirmations dans la base Supabase locale. Les QCM couvrent Histoire, Géographie et Sciences, avec trois questions faciles, quatre intermédiaires et trois difficiles par catégorie. Chaque question a une correction, une explication et une source.

Le seed [local-duel-questions.sql](local-duel-questions.sql) complète le premier avec douze affirmations. Les deux fichiers fournissent ensemble les quinze affirmations de la manche Vrai/Faux rafale et les trois estimations de la manche Juste Prix.

Ces seeds servent aux tests et aux parties locales. Pour appliquer les migrations en production, lancez `supabase db push` sans l’option `--include-seed`. Réservez les scripts et les identifiants `local-*` aux bases de développement. La banque de production suit le processus de revue ci-dessous.

## Importer un CSV

Utilisez le fichier [questions.example.csv](questions.example.csv) comme modèle. Conservez les en-têtes en anglais et encodez le fichier en UTF-8. Utilisez des virgules entre les colonnes et des guillemets autour des cellules qui contiennent une virgule. Un guillemet dans une cellule citée s’écrit `""`.

| Champ | Valeurs |
|---|---|
| `id` | Identifiant stable de 1 à 100 caractères, en minuscules ASCII, chiffres, tirets ou underscores. |
| `category` | `histoire`, `geographie`, `sciences`, `sport`, `cinema-series`, `musique`, `nature`, `jeux-video`, `gastronomie`, `culture-generale`. |
| `difficulty` | `easy`, `medium`, `hard`. |
| `format` | `mcq`, `estimate` ou `rapid`. |
| `prompt`, `explanation`, `source_url` | Énoncé, correction expliquée et URL HTTPS publique. |
| `editorial_status` | `draft`, `review` ou vide pour un brouillon. |
| Options et correction | Pour `mcq`, remplir `option_0` à `option_3` et `correct_option` de 0 à 3. Pour `estimate`, remplir `correct_value` et `tolerance` avec des nombres au format décimal à point, dont une tolérance strictement positive. Pour `rapid`, renseigner `correct_boolean` avec `true` ou `false`. Laisser les autres champs de correction vides. |

Validez le fichier sans connexion à une base.

```sh
npm run questions:import -- supabase/seed/questions.example.csv
```

Pour effectuer l’import, fournissez `DATABASE_URL` au processus depuis la configuration sécurisée de votre environnement. Cette variable désigne une connexion PostgreSQL avec droits éditoriaux. Gardez cette valeur côté serveur, hors du dépôt et des variables `VITE_*`.

```sh
npm run questions:import -- chemin/questions.csv --apply
```

L’import vérifie tout le fichier avant de démarrer la transaction. Un identifiant réutilisé avec un contenu modifié ou un énoncé déjà présent sous un autre identifiant bloque le lot. La comparaison des énoncés ignore la casse, les accents et la ponctuation. Un lot relancé à l’identique conserve les décisions éditoriales déjà enregistrées.

## Revue et publication

1. L’éditeur relit l’énoncé, la catégorie, la difficulté et chaque option. Pour une estimation, il vérifie aussi l’unité et la tolérance.
2. Il ouvre la source et vérifie que la correction correspond à une seule réponse objectivement défendable. Un doute ou une source indisponible maintient la question en `draft` ou `review`.
3. Après revue, un administrateur connecté directement à PostgreSQL publie la question par son identifiant.

```sql
update public.questions
set editorial_status = 'validated'
where id = 'identifiant-revu'
  and editorial_status in ('draft', 'review')
returning id, editorial_status;
```

Vérifiez que la requête renvoie l’identifiant attendu. Le statut `retired` exclut la question du tirage des prochaines parties.
