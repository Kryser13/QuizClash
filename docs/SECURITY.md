# Sécurité du Solo

- Le rôle `authenticated` inclut les identités anonymes. Les tables de jeu et de contenu sont protégées par RLS. Le navigateur utilise uniquement les RPC publiques nécessaires et les opérations sur les tentatives sont limitées à leur propriétaire.
- La fonction d’ouverture date la question en base. La soumission verrouille la tentative, valide la position et conserve une réponse unique par question. Une nouvelle requête pour la même position retrouve le résultat enregistré.
- Le serveur mesure les 15 secondes à partir de l’ouverture. Une marge de réception de 200 ms sert à absorber un retard réseau limité. Cette marge ne donne aucun bonus de rapidité.
- La sélection conserve un instantané par tentative et la correction reste privée jusqu’à la soumission. Le client reçoit les options et le chronomètre de la question ouverte.
- Les notes, le record et l’historique utilisent les données stockées par le serveur. Le client ne transmet ni score ni durée.
- Seule la clé Supabase publiable, ou l’ancienne clé de rôle `anon`, entre dans le build. Les identifiants PostgreSQL et les clés d’administration sont réservés aux opérateurs.
- L’identité anonyme dépend du stockage de session du navigateur. Le joueur peut obtenir une nouvelle identité en effaçant son stockage. Avant publication, activer les protections d’Auth anonymes adaptées au trafic, auditer les quotas et organiser la rétention des données. La suppression en libre-service sera validée lors de la phase de finitions Web.

Les questions importées passent par la validation éditoriale. Consulter le [guide de la banque](../supabase/seed/README.md) pour l’usage des données locales et l’import.
