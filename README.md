# Quass

Quiz de classe en réseau pour iPad (type quiz à points), avec un puissance 4 à questions. Révisions de physique-chimie, chapitres 1 à 3, pour la 3e, la 4e et la 5e : l'écran professeur et le puissance 4 proposent le choix de la classe.

## Deux façons de l'utiliser

**En ligne** (PC et iPad sur des réseaux différents, avec internet) : le serveur tourne sur Render à partir de ce dépôt. L'enseignant ouvre `https://<adresse>/prof`, un code de partie à 4 chiffres s'affiche ; les élèves ouvrent `https://<adresse>` (ou scannent le QR code) et tapent le code.

**En local** (sans internet, tout le monde sur le même Wi-Fi) : lancer `Quass-Windows.exe` sur le PC ou `Quass-Mac.command` sur le Mac. Pas de code de partie dans ce mode.

Le puissance 4 est servi à l'adresse `/puissance4` (classe entière, sur le PC) et `/puissance4?mode=duo` (duo sur iPad, avec `&chap=1` pour un seul chapitre).

## Modifier les questions

1. Modifier `banque/Banque_questions_<classe>_chap1-3.xlsx` (mode d'emploi dans l'onglet du même nom), et ajouter les images dans `banque/schemas_<classe>/` (`banque/schemas/` pour la 3e). Une nouvelle classe = un nouveau fichier `Banque_questions_<classe>_….xlsx`.
2. Reconstruire les pages : `node build.js banque out`
   (le script écrit aussi les pages dans `server/web/` : copier ensuite `server/web/*.html` dans `web/`).
3. Pousser sur GitHub : Render redéploie tout seul.

On peut aussi charger un autre fichier .xlsx directement depuis l'écran professeur, sans rien reconstruire.

## Programmes locaux

- Windows : `GOOS=windows GOARCH=amd64 go build -ldflags="-s -w" -o Quass-Windows.exe .` (l'icône vient de `rsrc_windows_amd64.syso`)
- Mac : `GOOS=darwin GOARCH=arm64` et `GOARCH=amd64`, binaires `mac/quass-arm64` et `mac/quass-x86_64` à côté de `outils/Quass-Mac.command`.
