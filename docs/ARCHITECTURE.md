# Architecture de QuizClash

La première tranche couvre l’accueil et un parcours Solo complet. React, TypeScript, Vite et Tailwind servent l’interface. React Router gère les routes et TanStack Query les lectures et mutations distantes. Zod valide le contrat JSON reçu par l’interface.

Le navigateur utilise une clé Supabase publiable et une session Auth anonyme. Supabase PostgreSQL contient les questions, les tentatives et les réponses. Les fonctions RPC autorisées vérifient l’identité à partir de la session, puis contrôlent la progression et calculent les scores en transaction. Cette frontière évite un appel Edge supplémentaire pour chaque réponse. Les Edge Functions seront utiles pour les futures intégrations externes, dont la livraison push.

Au démarrage, le serveur choisit dix QCM de la catégorie et crée un instantané des énoncés, options et corrections. Une question est ouverte côté serveur, une réponse unique est enregistrée, et seuls sa correction et les points attribués sont rendus au joueur. Le serveur conserve la progression après rechargement. Le record est le meilleur score des tentatives Solo terminées dans cette catégorie.

Le déploiement Web visé est Cloudflare Pages. La couche Capacitor utilisera le même build pour iOS. Le jeu dépend d’une connexion au backend pour ouvrir une question, soumettre une réponse et obtenir un résultat.
