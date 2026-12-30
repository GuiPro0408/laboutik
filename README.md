# Laboutik

[Français](README.fr.md)

A stock app for a small shop, made as a demo. *Laboutik* is Kreol for the corner shop, and here **the barcode is the stock: it fades as the product sells.**

**[Try the demo](https://laboutik.guillaumejuste.com)**

![Laboutik on a computer: the noodles up close, and the list of products, each with its barcode more or less faded](docs/portfolio/shop-en.png)

> **Demo.** The shop, its brands and its suppliers are made up. The page says so, and so does every message it prepares.

## What it does

- **Buy**: the list counts what will be sold until the delivery after next, at the pace of the sales, with one message for each supplier, ready for WhatsApp. A delivery may be late, short, or never come.
- **Sell**: show each item to the camera, tap it, or type its name. The total adds up, and so does the change to give back. Nothing is sold before "Finish the sale", and a sale of the day can be cancelled.
- **Report**: "You earned Rs 8,588 in 30 days." What came in, less what each item had really cost, the losses and the rent, then what sells best and what does not sell. It leaves by WhatsApp, or opens in Excel.
- **Recognise**: the name and the photo of a real product come from Open Food Facts, or from your own camera. No database knows the prices of a shop: they are typed once. Bread and loose sweets have no barcode: a name is enough.
- **Watch the dates**: ten days before, what will not be sold in time moves to "Sell soon". Once the date has passed, it is to be taken off the shelf, and is not stock any more. A date is asked for, never guessed.
- **Help**: what to do, when, with a button to try each thing at once.

In English and in French. It works without a connection once it has been opened.

## How it is made

React and TypeScript, with no server. Both pages are written at build time, then come alive in the browser.

- **Real barcodes**: the bars on the screen are computed from the digits (EAN-13 and EAN-8). A phone can read them.
- **The reader of the browser when there is one**, on Android and on Mac. Elsewhere, [ZXing](https://github.com/Sec-ant/zxing-wasm) takes over, downloaded the first time the scanner opens.
- **One packet, one sale**: a code counts when it is in the middle of the picture and seen twice in a row, and not again until the packet has left, even for the next customer.
- **The oldest packets are sold first**, so the date shown is always the one that matters.
- **Honest accounts**: a sale is written at the price of its day, in whole cents, and each item keeps the price paid at its delivery. When something is missing from a shelf, Laboutik asks whether it was sold.
- **Private**: the stock and the sales stay in the browser. Only the code of a new product goes out, to Open Food Facts, and the browser refuses every other address.
- **The products are 3D models**, written in code and photographed by a script, in both languages.
- **Nobody is left out**: keyboard alone, screen readers, reduced motion, light and dark. Tests check it on every change.

**Left out on purpose:** a till, payment, user accounts, several devices. Laboutik counts what is sold, it does not take the money. For a real shop, the stock would live on the owner's own hosting.

## Run it

Node 22 or later.

```bash
npm install
npm run dev            # http://localhost:5292
npm test               # stock, dates, codes, orders
npx playwright install firefox webkit  # once, Chrome is the one you have
npm run test:browsers  # Chrome, Android, Firefox and WebKit, a filmed packet in front of the camera included
npm run build          # writes dist/, to put on any host
```

## Credits

Names and photos of real products: [Open Food Facts](https://world.openfoodfacts.org), under the Open Database License, photos under CC BY-SA. Typeface: [Geist](https://github.com/vercel/geist-font), under the SIL Open Font License.
