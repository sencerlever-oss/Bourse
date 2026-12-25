# Embellie, ta bourse en un coup d'œil

## Ouvrir le site

**[sencerlever-oss.github.io/Bourse](https://sencerlever-oss.github.io/Bourse/)**, sur téléphone ou ordinateur, sans rien télécharger. Dans l'onglet Alertes, un bouton l'ajoute à l'écran d'accueil.

Le portefeuille reste dans le navigateur de chaque appareil. Pour reprendre celui de l'application : Réglages, Enregistrer dans l'application, puis Restaurer sur le site. Les notifications et alertes du site marchent tant qu'il est ouvert, même en arrière-plan ; le widget et la notification en direct sur l'écran verrouillé demandent l'application Android.

## Installer l'application Android

**[Télécharger Embellie.apk](https://github.com/sencerlever-oss/Bourse/raw/main/Embellie.apk)**

Ouvre ensuite le fichier et accepte l'installation. Pour une mise à jour, installe par-dessus sans désinstaller : les lignes, favoris et alertes restent en place.

![Aperçu avec des cours d'exemple](apercu.png)

## Dans l'application

- **Portefeuille** : valeur, courbe, lignes, ce qui fait la journée
- **Bilan** : calendrier des hausses et des baisses, objectif, répartition, dividendes, gains, achats et ventes
- **Marchés**, **Favoris**, **Alertes**
- Balayer d'un côté à l'autre change d'onglet, tirer vers le bas actualise, un appui long sur l'icône ouvre trois raccourcis
- Widget et notification en direct

Le bilan se calcule avec les lignes et les quantités d'aujourd'hui. Les achats et ventes notés ne passent aucun ordre.

## Code

Application Android sans dépendance (Java + une page web embarquée), Android 13 ou plus récent.

- `app/assets` : interface (onglets, dessins, animations)
- `app/assets/logos` : drapeaux, cryptos et matières premières livrés avec l'app
- `app/java` : cours Yahoo, logos des entreprises (Parqet puis Financial Modeling Prep, gardés sur le téléphone), widget, notification en direct, alertes, jours fériés
- `site` : ce que le site ajoute à l'interface ; `node site/construit.js` fabrique `docs`, le dossier publié par GitHub Pages
- `serveur` : relais des cours (fonction Supabase), qui ne reçoit que des codes de valeurs et des recherches
- `build.sh` : compile et signe sans Gradle ; les chemins des outils (android.jar, r8.jar…) sont des variables décrites en tête du fichier
- `essais` : tests sur de vraies réponses enregistrées (`RESEAU=1 essais/lance.sh EssaiLogos` télécharge aussi de vrais logos)
- `essais/moteur.js`, `essais/relais.mjs`, `essais/site.mjs` : tests du site et du relais
- `dev` : aperçu de l'interface dans un navigateur

La clé de signature est livrée à part. Ne la mets jamais dans un dépôt ni dans un dossier partagé : sans elle, impossible de mettre à jour l'application installée.
