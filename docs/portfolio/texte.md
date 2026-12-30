# Texte pour le portfolio

Projet personnel. La boutique, ses marques et ses fournisseurs sont inventés : à garder clair partout où ce texte est repris.

## Français

**Résumé.** Une application de stock où le code-barres s'efface à mesure que le produit se vend.

**Le besoin.** Dans une petite boutique, le stock est dans la tête du propriétaire. On découvre qu'il manque quelque chose quand un client le demande, et qu'un yaourt est périmé quand il est trop tard. Je voulais un outil qui tienne dans un téléphone, sans caisse ni ordinateur.

**Ce que j'ai fait.** Tout, du dessin au code. Trois boutons suffisent. Acheter : ce qui manque est déjà sur une liste, et la commande part par WhatsApp. Vendre : on montre chaque article à la caméra, le total et la monnaie se font tout seuls. Bilan : la boutique gagne-t-elle de l'argent, une fois payés les produits, les pertes et le loyer ? Le code-barres de chaque produit sert de jauge : il s'efface à mesure qu'il se vend.

**Le résultat.** Une démonstration complète, avec son code sur GitHub, en anglais et en français. Elle marche sans connexion et ne garde rien ailleurs que dans le téléphone. Pour un vrai produit, le nom et la photo viennent d'Open Food Facts.

**Technique.** React et TypeScript, sans serveur. ZXing pour lire les codes, three.js pour photographier les produits, un service worker pour les jours sans connexion.

## English

**Summary.** A stock app where the barcode fades as the product sells.

**Context.** This is a personal project, and the shop is invented. In a small shop, the stock is in the owner's head. They find out that something is missing when a customer asks for it, and that a yogurt is out of date when it is too late. I wanted a tool that fits in a phone, without a till or a computer.

**Role.** Everything, from the design to the code. Three buttons are enough. Buy: what runs low is already on a list, and the order leaves by WhatsApp. Sell: you show each item to the camera, and the total and the change add up by themselves. Report: does the shop earn money, once the products, the losses and the rent are paid? The barcode of each product is also its gauge: it fades as the product sells.

**Outcome.** A complete demo, with its code on GitHub, in English and in French. It works without a connection, and keeps nothing outside the phone. For a real product, the name and the photo come from Open Food Facts.

**Built with.** React and TypeScript, with no server. ZXing reads the barcodes where the browser cannot, a service worker keeps the shop open without a connection, and the products are 3D models photographed by a script. Automated tests cover the stock, the dates, the orders and the page in Chrome, Firefox and WebKit, with a filmed packet in front of the camera.
