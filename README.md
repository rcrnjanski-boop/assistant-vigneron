# Outils de chai

Outils gratuits pour vignerons bio et biodynamie du Beaujolais : sulfitage, cahier de traitements par parcelle, cuverie (brouillon : contenants, opérations, cuvées), assemblage, croix de Saint-André, moût, collage, limites par label (Bio UE, Demeter, Biodyvin).

Adresse : https://chai-bio.netsui.fr

Site statique, sans serveur ni compte ni outil de construction. Les données saisies restent dans le navigateur de l'utilisateur (synchro Google Drive facultative).

Les limites affichées portent leur source et leur date de vérification. L'outil aide à calculer et à vérifier, il ne recommande aucun traitement.

## Organisation du code

| Fichier | Contenu |
|---|---|
| `index.html` | Structure de la page (onglets, formulaires) |
| `css/style.css` | Mise en forme |
| `js/calc.js` | Fonctions de calcul pures, sans accès à la page : moût, SO2, cuivre, registre, CSV, xlsx, cuverie, fusion de synchro |
| `js/commun.js` | Sources, onglets, utilitaires, stockage local, navigation, label |
| `js/outils.js` | Outils de calcul (sulfitage, acidification, assemblage, croix, moût, collage) |
| `js/limites.js` | Onglet Limites et sources |
| `js/traitements.js` | Onglet Traitements (parcelles, saisie, e-Phy, bouillie, exports, registre) |
| `js/cuverie.js` | Onglet Cuverie |
| `js/sync-drive.js` | Synchronisation Google Drive, sauvegarde et restauration |
| `js/init.js` | Démarrage, chargé en dernier |
| `data/ephy-vigne.json` | Extrait e-Phy vigne, mis à jour chaque lundi par `.github/workflows/maj-donnees.yml` |
| `tests/calc.test.js` | Tests de `js/calc.js`, lancés à chaque push par `.github/workflows/tests.yml` |

Les scripts sont des scripts classiques (pas de modules), chargés dans l'ordre avec `defer` : leurs fonctions et variables sont globales et partagées. Toute nouvelle fonction de calcul va dans `js/calc.js` avec son test.

À chaque nouvelle version : changer le numéro dans le pied de page **et** le paramètre `?v=` des balises `<link>` et `<script>` de `index.html`, pour que les navigateurs ne gardent pas d'anciens fichiers en cache.

Tests en local (Node.js 20 ou plus) : `node --test` à la racine du dépôt.
