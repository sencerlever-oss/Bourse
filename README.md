# Embellie, ta bourse en un coup d'œil

## Installer sur le téléphone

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
- `build.sh` : compile et signe sans Gradle ; les chemins des outils (android.jar, r8.jar…) sont des variables décrites en tête du fichier
- `essais` : tests sur de vraies réponses enregistrées (`RESEAU=1 essais/lance.sh EssaiLogos` télécharge aussi de vrais logos)
- `dev` : aperçu de l'interface dans un navigateur

La clé de signature est livrée à part. Ne la mets jamais dans un dépôt ni dans un dossier partagé : sans elle, impossible de mettre à jour l'application installée.
