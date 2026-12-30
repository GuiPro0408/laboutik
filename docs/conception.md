# Laboutik : conception

Validée par Guillaume le 30 décembre 2026, d'après la maquette [`maquettes/b-code-barres.html`](../maquettes/b-code-barres.html). Une première maquette, [`a-etagere.html`](../maquettes/a-etagere.html), dessinait une étagère : jugée trop enfantine.

## But

Montrer aux petites boutiques et aux tabagies ce que Guillaume peut leur faire : savoir ce qui reste, ce qu'il faut commander et ce qui va périmer, avec un téléphone et rien d'autre.

La boutique, ses marques et ses fournisseurs sont inventés, et la page le dit. Moteurs de recherche exclus, comme pour les autres démonstrations.

## L'idée

**Le code-barres d'un produit s'efface à mesure qu'il se vend.** Il sert donc deux fois : à reconnaître le paquet, et à montrer ce qui reste. Sous le tiers, il devient rouge.

Le rouge ne sert qu'à ce qui presse : un rayon à remplir, une date proche. Tout le reste est noir, blanc et gris, pour que les produits soient la seule couleur.

## Le parcours

Trois gestes, demandés par Guillaume le 30 décembre 2026 : **acheter** à ses fournisseurs, **vendre** à ses clients, et **voir si la boutique gagne de l'argent**. Un bouton pour chacun.

1. **Acheter.** Ce qui manque est déjà sur la liste, avec un message par fournisseur. Quand il arrive, « La livraison est arrivée » range toute la commande : on ne corrige que ce qui diffère.
2. **Vendre.** Chaque article montré à la caméra s'ajoute au ticket du client. Le total se fait seul, la monnaie à rendre aussi.
3. **Bilan.** « Vous avez gagné Rs 8 588 en 30 jours. » Puis le compte, comme sur du papier : ventes, moins ce qu'elles ont coûté, moins les pertes, moins le loyer.

La reconnaissance des produits vient d'Open Food Facts. **Elle ne donne aucun prix** (vérifié le 30 décembre 2026 : aucun champ de prix, et son projet voisin, Open Prices, n'a aucun prix en roupies). Le commerçant tape donc ses prix une fois, à l'arrivée du produit ou à la première vente.

## Un mot par chose

Quelqu'un qui découvre Laboutik doit comprendre en quelques secondes. Chaque chose garde donc le même nom partout, en français et en anglais :

| Chose | Mot | À ne pas dire |
|---|---|---|
| Ce qui manque en rayon | À acheter | À commander |
| Ce qui ne tiendra pas jusqu'à la livraison suivante | À prévoir, « Assez pour 3 jours » | Bientôt fini |
| La date imprimée | Péremption, « Périme le… » | Se garde, à vendre avant, date dépassée |
| Une unité vendue, reçue ou perdue | Article | Paquet |
| Poser une livraison sur l'étagère | Mettre en rayon | Ranger, recevoir |

Une seule règle dit ce qu'il faut acheter (`suggest`), et le Stock comme la fenêtre Acheter la suivent.

## Décisions

| Sujet | Retenu | Raison |
|---|---|---|
| Serveur | Aucun : tout se passe dans le navigateur | Une démo n'a rien à garder, et le stock d'un visiteur ne regarde que lui |
| Lecture des codes | Le lecteur du navigateur quand il existe (Android, Mac), sinon ZXing, servi par le site et chargé à la première ouverture du scanner | Les iPhone n'ont pas de lecteur, et 1 Mo ne se télécharge pas pour rien. Ensuite, il reste pour les jours sans connexion |
| Une vente par paquet | Un code compte s'il est au milieu de l'image et vu deux fois de suite, puis plus avant que le paquet soit parti | La caméra voit les mêmes paquets dix fois par seconde, et filme plus large que l'écran |
| Commande en route | Attendue jusqu'à ce que quelqu'un dise qu'elle est arrivée, ou qu'elle n'est pas venue. En retard, elle passe en haut du Stock | Redemander sans le dire donne deux livraisons |
| Annuler | Un pas en arrière à la fois, jusqu'à trente | Un bouton ne doit jamais annuler autre chose que ce qu'il montre |
| Nom et photo | [Open Food Facts](https://world.openfoodfacts.org), usage commercial permis, source citée. Seul le code est envoyé | Sans réponse, le commerçant donne un nom, une fois pour toutes |
| Dates | Un produit garde ses paquets par date ; les plus vieux sont comptés comme vendus d'abord | Sinon la date affichée reste celle de paquets déjà partis |
| Date des paquets | Des durées, ou une autre date, toujours redite en toutes lettres. Jamais remplie d'avance, et corrigée ensuite dans « Modifier », lot par lot | Une date inventée ferait vendre un produit périmé. Le champ du navigateur affiche `03/14/2027` chez beaucoup de Mauriciens |
| Ventes | Écrites par jour et par produit, au prix du jour. Gardées treize mois | Un prix qui change ne doit pas changer les comptes d'hier, et on veut pouvoir comparer avec l'an dernier |
| Quantités à commander | De quoi tenir jusqu'au deuxième passage du fournisseur, au rythme des ventes, en comptant ce qui partira avant la première livraison | En suivant l'ancien conseil, qui remplissait le rayon, un testeur a manqué 31 % des ventes. Un test suit le nouveau pendant cinq semaines : moins de 2 % |
| Ticket en cours | Gardé quand on ferme la caisse ou la page, avec la somme donnée. « Tout enlever » quand le client part | Un appel arrive au milieu d'une vente |
| Prix d'achat | Celui payé à chaque livraison, gardé jusqu'à la vente. Changé dans « Modifier », Laboutik demande : une erreur à corriger partout, ou un nouveau prix ? | Au dernier prix, une hausse faisait passer un gain pour une perte |
| Prix fait à un client | Pour lui seul, sauf « Garder ce prix » | Le client suivant payait le prix d'ami |
| Loyer | Il change à partir d'un jour, ou depuis le début si c'était une erreur | Le nouveau loyer refaisait les bilans passés |
| À vendre vite | Ce qui périme dans les dix jours et ne sera pas vendu à temps, au rythme des ventes | Du lait qui part en deux jours n'est pas un souci |
| Périmé | À retirer, et plus compté comme du stock | Il cachait un rayon à remplir |
| Double appui | Le deuxième, au même endroit, est ignoré si le premier a changé l'écran | Il envoyait une commande, ou rouvrait une vente |
| Retour | Ferme la fenêtre ouverte | Il quittait la boutique au milieu d'un formulaire |
| Ligne à zéro | Elle reste sur le ticket jusqu'à l'article suivant | Un deuxième appui sur − retirait le produit du dessous |
| Saisie commencée | Gardée quand la fenêtre se ferme : un produit, une commande, une livraison | Un client entre, et tout était à refaire |
| Prix manquant | « Terminer la vente » attend le prix, et le total porte un « + ? » | Un total trop petit coûte de l'argent, et personne ne le voit |
| Vendre un rayon vide | Permis | Si le client a le paquet en main, c'est le compte qui est faux |
| Un article scanné | Sur le ticket, et vendu seulement à « Terminer la vente » | Un client qui part sans acheter ne doit rien laisser dans les comptes |
| Compter le soir | Le nombre tapé est retenu, puis Laboutik demande : vendu, ou mal compté ? La question reste tant qu'on n'a pas répondu, et aucun argent n'est écrit | Une faute de frappe inventait des ventes |
| Aujourd'hui | Comparé à un jour de semaine habituel, sans dire « en baisse » | À 10 h du matin, une journée paraît toujours mauvaise |
| Photo | Prise par le scanner, ou choisie dans le téléphone, recadrée en carré de 384 px | Peu de produits mauriciens sont dans Open Food Facts, et une liste de cases grises se lit mal |
| Commande | Un message par fournisseur, à envoyer depuis son propre WhatsApp | C'est déjà ainsi que l'on commande |
| Hors connexion | La page s'ouvre, vend et reçoit | Le réseau manque souvent au fond d'une boutique |
| Listes et calendrier | Dessinés pour Laboutik, au clavier comme au doigt | Ceux du navigateur changent d'un appareil à l'autre, et jurent avec le reste |
| Produits | Modélisés en 3D (`scripts/products`), dans les deux langues | Aucun droit à payer. Un vrai produit montre sa vraie photo |
| Codes des produits inventés | Ils commencent par 200 | Cette plage est réservée aux magasins : aucun vrai paquet ne la porte |

## Les ventes

Une phrase, une barre par jour, puis le compte. Pour la journée en cours, la phrase dit seulement les ventes : elle n'est pas finie. Ensuite ce qui aide à décider : ce qui se vend le mieux et ce qui ne part pas. Ce qu'il faut racheter n'y est pas : c'est le travail du Stock et de la fenêtre Acheter, avec une seule règle. Le bilan s'envoie par WhatsApp ou s'ouvre dans Excel.

La démonstration arrive avec deux mois de ventes inventées, toujours les mêmes pour un jour donné.

**Hors périmètre** : encaissement, tickets, paiement, compte, plusieurs appareils. Laboutik compte ce qui se vend, il n'encaisse rien. Pour un vrai client, le stock vivrait chez son hébergeur, à son nom, pour être partagé entre plusieurs téléphones et sauvegardé.

## L'essai avant lancement

Le 30 décembre 2026, sept essais ont été menés par l'écran seulement, chacun dans un rôle : une commerçante pendant une journée, un comptable, un responsable d'achats pendant deux semaines, un casseur, une spécialiste de l'accessibilité, un client qui hésite, un installateur de caisses avec la caméra. Tous ont conclu : prêt après corrections. Ces rôles étaient joués, pas tenus par de vrais commerçants : il reste à le montrer à l'un d'eux. Chaque défaut grave a maintenant son test.

Trois de ces rôles ont ensuite vérifié les corrections, et un huitième a revu l'interface, mesures à l'appui : panier toujours visible pendant qu'on filme, boutons qui réagissent, thème sombre avec du relief, une seule police pour les chiffres, et le code-barres des produits vendus qui s'efface à la fin de chaque vente.

Laissé pour plus tard : la vente par cartons chez le fournisseur, un troisième fournisseur, un bilan par mois, le résumé des vieux jours pour une boutique de plus de cent produits.

## L'aide

Elle s'ouvre depuis l'en-tête et à l'adresse `#help`. Elle suit le parcours : acheter, vendre, voir si l'on gagne de l'argent, puis ajouter un produit et surveiller les dates. Chaque explication a un bouton pour essayer tout de suite.

## Qualité attendue

De 320 à 2560 px, téléphone à l'horizontale, Chrome, Firefox et WebKit, clavier seul, lecteur d'écran, mouvement réduit, clair et sombre, sans connexion. Aucun défaut WCAG A ou AA.
