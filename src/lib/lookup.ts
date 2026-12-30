import type { Locale } from './days';

export type Lookup = { kind: 'found'; name: string; photo: string | null } | { kind: 'unknown' } | { kind: 'offline' };

/** Food, and its three sisters for cosmetics, pet food and everything else. */
const PHOTOS = /^https:\/\/images\.open(food|beauty|petfood|products)facts\.org\//;
export const productPage = (code: string) => `https://world.openfoodfacts.org/product/${code}`;

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** "Coca-Cola, Coke" and "Coca-Cola Original": the brand is said once. */
function compose(name: string, brands: string, quantity: string) {
  const brand = text(brands.split(',')[0]);
  // The first word is enough: "COCA-COLA SERVICES SA/NV" is the company, not what people read on the can.
  const isSaid = name.toLowerCase().includes(brand.toLowerCase().split(/\s/)[0]!);
  const full = `${brand && !isSaid ? `${name} ${brand}` : name}${quantity ? `, ${quantity}` : ''}`;
  // By character and not by half character: an emoji cut in two breaks the link to WhatsApp.
  return [...full].slice(0, 80).join('');
}

/** Asks Open Food Facts for the name and the photo behind a code. Only the code leaves the phone. */
export async function lookUp(code: string, locale: Locale, ask: typeof fetch = fetch): Promise<Lookup> {
  const fields = `product_name,product_name_${locale},brands,quantity,image_front_url`;
  try {
    const answer = await ask(`https://world.openfoodfacts.org/api/v2/product/${code}?product_type=all&fields=${fields}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (answer.status === 404) return { kind: 'unknown' };
    if (!answer.ok) return { kind: 'offline' };

    const product = ((await answer.json()) as { product?: Record<string, unknown> }).product ?? {};
    const name = text(product[`product_name_${locale}`]) || text(product.product_name);
    if (!name) return { kind: 'unknown' };
    const photo = text(product.image_front_url);
    return {
      kind: 'found',
      name: compose(name, text(product.brands), text(product.quantity).replace(/\s*(\be|℮)$/i, '')),
      photo: PHOTOS.test(photo) ? photo : null,
    };
  } catch {
    return { kind: 'offline' };
  }
}
