# Laboutik

[English](README.md)

Une application de stock pour petite boutique, faite comme démonstration. *Laboutik*, en créole, c'est la boutique du coin, et ici **le code-barres, c'est le stock : il s'efface à mesure que le produit se vend.**

**[Essayer la démonstration](https://laboutik.guillaumejuste.com/fr/)**

![Laboutik sur un ordinateur : les nouilles en grand, et la liste des produits, chacun avec son code-barres plus ou moins effacé](docs/portfolio/shop-fr.png)

> **Démonstration.** La boutique, ses marques et ses fournisseurs sont inventés. La page le dit, et chaque message qu'elle prépare aussi.

## Ce qu'elle fait

- **Acheter** : la liste compte ce qui partira d'ici la livraison suivante, au rythme des ventes, avec un message par fournisseur, prêt pour WhatsApp. Une livraison peut être en retard, incomplète, ou ne jamais venir.
- **Vendre** : montrez chaque article à la caméra, touchez-le, ou tapez son nom. Le total se fait tout seul, la monnaie à rendre aussi. Rien n'est vendu avant « Terminer la vente », et une vente du jour s'annule.
- **Bilan** : « Vous avez gagné Rs 8 588 en 30 jours. » Ce qui est rentré, moins ce que chaque article avait vraiment coûté, les pertes et le loyer, puis ce qui se vend le mieux et ce qui ne part pas. Il part par WhatsApp, ou s'ouvre dans Excel.
- **Reconnaître** : le nom et la photo d'un vrai produit viennent d'Open Food Facts, ou de votre propre caméra. Aucune base ne connaît les prix d'une boutique : on les tape une fois. Le pain et les bonbons à l'unité n'ont pas de code-barres : un nom suffit.
- **Surveiller les dates** : dix jours avant, ce qui ne sera pas vendu à temps passe dans « À vendre vite ». Une fois la date passée, il est à retirer et ne compte plus comme du stock. Une date se demande, elle ne se devine pas.
- **Aide** : quoi faire, et quand, avec un bouton pour essayer tout de suite.

En anglais et en français. Elle marche sans connexion une fois ouverte.

## Comment elle est faite

React et TypeScript, sans serveur. Les deux pages sont écrites à la construction, puis s'animent dans le navigateur.

- **De vrais codes-barres** : les barres à l'écran sont calculées à partir des chiffres (EAN-13 et EAN-8). Un téléphone peut les lire.
- **Le lecteur du navigateur quand il existe**, sur Android et sur Mac. Ailleurs, [ZXing](https://github.com/Sec-ant/zxing-wasm) prend le relais, téléchargé à la première ouverture du scanner.
- **Un paquet, une vente** : un code compte quand il est au milieu de l'image et vu deux fois de suite, puis plus avant que le paquet soit parti, même pour le client suivant.
- **Les plus vieux paquets sont vendus d'abord** : la date affichée est toujours celle qui compte.
- **Des comptes justes** : une vente est écrite au prix du jour, en centimes entiers, et chaque article garde le prix payé à sa livraison. Quand il manque quelque chose en rayon, Laboutik demande si cela a été vendu.
- **Privé** : le stock et les ventes restent dans le navigateur. Seul le code d'un nouveau produit sort, vers Open Food Facts, et le navigateur refuse toute autre adresse.
- **Les produits sont des modèles 3D**, écrits en code et photographiés par un script, dans les deux langues.
- **Personne n'est oublié** : clavier seul, lecteur d'écran, mouvement réduit, clair et sombre. Des tests le vérifient à chaque changement.

**Laissé de côté exprès :** la caisse, le paiement, les comptes d'utilisateurs, plusieurs appareils. Laboutik compte ce qui se vend, il n'encaisse rien. Pour une vraie boutique, le stock vivrait chez l'hébergeur du propriétaire.

## La lancer

Node 22 ou plus récent.

```bash
npm install
npm run dev            # http://localhost:5292
npm test               # stock, dates, codes, commandes
npx playwright install firefox webkit  # une fois, Chrome est celui que vous avez
npm run test:browsers  # Chrome, Android, Firefox et WebKit, avec un paquet filmé devant la caméra
npm run build          # écrit dist/, à mettre chez n'importe quel hébergeur
```

## Crédits

Noms et photos des vrais produits : [Open Food Facts](https://world.openfoodfacts.org), sous Open Database License, photos sous CC BY-SA. Police : [Geist](https://github.com/vercel/geist-font), sous SIL Open Font License.
