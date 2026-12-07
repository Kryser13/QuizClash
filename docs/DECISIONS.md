# Décisions et hypothèses

- Le fichier `docs/CAHIER_DES_CHARGES.md` était absent au démarrage. Le cahier des charges joint à la demande définit donc le périmètre et les règles de cette tranche.
- La difficulté Solo progresse par blocs de trois questions faciles, quatre intermédiaires et trois difficiles. Une catégorie est proposée au jeu lorsqu’elle dispose de suffisamment de QCM validés à chaque niveau.
- Le serveur fige les questions d’une tentative et calcule tous les points en base. Le compte à rebours affiché suit l’échéance fournie par le serveur.
- Les scores des trois épreuves sont testés dès cette tranche. Les interfaces Juste Prix et Vrai/Faux entrent avec les duels, tandis que le Solo utilise uniquement des QCM.
- Le premier lancement mène à l’accueil. La session anonyme est créée quand le parcours en a besoin, sans formulaire.
- Le prototype d’identité visuelle est original et le nom QuizClash reste provisoire.
- La reprise conserve au maximum une partie active par joueur et par catégorie. La sélection privilégie les questions jamais vues, puis les moins récentes, avec un tirage au sort à ancienneté égale.
- La fenêtre de réception est de 15 secondes avec 200 ms de tolérance. Le bonus décroît linéairement et s’arrondit au point le plus proche. Cette tolérance n’ajoute aucun point au bonus.
- Le dépôt fournit 36 entrées dédiées à Supabase local, dont 30 QCM répartis entre Histoire, Géographie et Sciences. La banque de publication suit un contrôle éditorial humain indépendant.
- L’outillage iOS s’arrête à la configuration Capacitor et aux instructions macOS. Le projet natif et la signature seront traités en phase 6. La dépendance transitive `tar` de la CLI est fixée sur la branche 8 corrigée. L’extraction des deux gabarits iOS fournis par Capacitor a été vérifiée.

## Règles à préciser pour les duels et le défi du jour

- Le cahier des charges demande une revanche en cas d’égalité sans désigner qui choisit l’épreuve. Une règle de choix déterministe sera documentée avant de développer cette transition.
- Aucune limite par estimation n’est fournie pour Juste Prix. Le calcul du score n’impose donc pas de durée. Le chronométrage jouable de cette manche reste à décider au moment de son intégration.
- Le renouvellement quotidien et le volume de la banque posent une limite à la non-répétition sur la durée. La sélection du défi devra préciser quand une question redevient éligible.
