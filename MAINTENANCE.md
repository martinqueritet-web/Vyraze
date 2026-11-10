# Maintenance automatique de Vyraze (anciennement Asphalte)

Ce fichier est la consigne de la tâche planifiée qui met le jeu à jour chaque semaine. Il sert aussi à toute personne qui reprend le projet.

## Publication

- Le dépôt GitHub `martinqueritet-web/asphalte` est relié à Netlify. Chaque envoi (push) sur la branche `main` reconstruit et publie le site.
- Netlify lance la commande de `netlify.toml` : `python3 build.py site`. Le dossier `site/` est publié, et `index.html` est la page du jeu.
- Il n'y a ni clé ni jeton dans le dépôt : Netlify lit GitHub directement.

## Déroulé d'une mise à jour (une par semaine)

1. Cloner le dépôt, puis `npm install` (three r128 pour les tests).
2. `python3 build.py` construit `game.js`.
3. `bash tools/run_tests.sh` lance la suite et écrit `test-results.log`.
4. **Corriger** d'abord ce qui échoue, sauf les tests connus comme instables (liste dans `tools/run_tests.sh`) : relancer ceux-là une fois avant de conclure.
5. **Une petite nouveauté** au plus par semaine : la première case non cochée de `ROADMAP.md`. On ne prend que les lignes validées par Martin, marquées `[ ]`. On ne touche pas aux idées « à valider ».
   - Écrire le code dans un nouveau module `src/07z?_*.js`, ou faire une modification ciblée d'un module existant.
   - Ajouter un test dans `tests/` et l'inclure dans `tools/run_tests.sh`.
   - Cocher la ligne (`[x]`) en notant la version.
6. Relancer toute la suite. Si un test qui passait avant échoue maintenant, **annuler la nouveauté** et ne publier que les corrections.
7. Mettre à jour `LISEZMOI.md` (section « Version N ») et la liste « Nouveautés vN » de `template.html`.
8. Commit avec un message en français (`vN : …`), puis push sur `main`. Netlify publie.
9. Écrire un court compte rendu en français : ce qui a changé, les tests, et les limites.

## Règles à ne jamais enfreindre

- **Ne jamais perdre une sauvegarde.**
  - Tout nouveau champ de carrière passe par une migration de `SaveSchema` (`src/07z_life.js`) : on ajoute des champs sans en supprimer, la migration est idempotente et testée.
  - La copie de sécurité et le rollback existants restent en place.
- Ne jamais reconstruire le jeu de zéro, ni supprimer une fonction qui marche.
- Aucune marque réelle (voitures, armes, logos). La marque fictive est « Vyraze Motors ».
- Ressources externes : CC0, MIT ou CC-BY uniquement, avec les crédits dans `LISEZMOI.md`.
- Jamais de clé `service_role` Supabase, ni de secret dans le dépôt. La clé publique anon seulement, dans `cloud.config.json` (ignoré par git).
- L'adresse e-mail du joueur n'est jamais affichée ni envoyée ailleurs que dans la sauvegarde par e-mail.
- Rester performant sur iPad et téléphone : pas de lumière dynamique supplémentaire, géométrie fusionnée, et pas plus de 16 Mo par fichier publié.
- Textes du jeu et du dépôt en français.
- Pas de fausse fonctionnalité : ce qui est annoncé doit marcher et être testé.
