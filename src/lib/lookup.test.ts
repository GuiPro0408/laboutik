import { describe, expect, it, vi } from 'vitest';
import { lookUp } from './lookup';

const answer = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('asking Open Food Facts', () => {
  it('takes the name in the language of the page, with the brand and the size', async () => {
    const product = {
      product_name: 'Nutella',
      product_name_fr: 'Pâte à tartiner',
      brands: 'Ferrero,Nutella',
      quantity: '400 g',
      image_front_url: 'https://images.openfoodfacts.org/a.jpg',
    };
    expect(await lookUp('5449000000996', 'fr', answer({ status: 1, product }))).toEqual({
      kind: 'found',
      name: 'Pâte à tartiner Ferrero, 400 g',
      photo: 'https://images.openfoodfacts.org/a.jpg',
    });
    expect(await lookUp('5449000000996', 'en', answer({ status: 1, product }))).toMatchObject({ name: 'Nutella Ferrero, 400 g' });
  });
  it('does not repeat a brand that is already in the name', async () => {
    const product = { product_name: 'Coca-Cola Original', brands: 'COCA-COLA', quantity: '' };
    expect(await lookUp('5449000000996', 'en', answer({ status: 1, product }))).toMatchObject({ name: 'Coca-Cola Original', photo: null });
  });
  it('nor the company behind the brand', async () => {
    const product = { product_name: 'Coca-Cola Original', brands: 'COCA-COLA SERVICES SA/NV, Coke', quantity: '330 ml' };
    expect(await lookUp('5449000000996', 'en', answer({ status: 1, product }))).toMatchObject({ name: 'Coca-Cola Original, 330 ml' });
  });
  it('leaves out the little e of the printers', async () => {
    for (const quantity of ['400 g e', '400 g ℮', '400 g'])
      expect(await lookUp('5449000000996', 'en', answer({ product: { product_name: 'Spread', quantity } }))).toMatchObject({
        name: 'Spread, 400 g',
      });
  });
  it('refuses a picture that comes from anywhere else', async () => {
    const product = { product_name: 'Thing', image_front_url: 'https://example.com/a.jpg' };
    expect(await lookUp('5449000000996', 'en', answer({ status: 1, product }))).toMatchObject({ photo: null });
  });
  it('cuts a long name without cutting an emoji in two', async () => {
    const found = await lookUp('5449000000996', 'en', answer({ product: { product_name: `${'a'.repeat(79)}🍓🍓` } }));
    expect(found).toMatchObject({ name: `${'a'.repeat(79)}🍓` });
  });
  it('says when nobody knows the product', async () => {
    expect(await lookUp('5449000000996', 'en', answer({ status: 0 }, 404))).toEqual({ kind: 'unknown' });
    expect(await lookUp('5449000000996', 'en', answer({ status: 1, product: { product_name: ' ' } }))).toEqual({ kind: 'unknown' });
  });
  it('says when there is no answer', async () => {
    expect(await lookUp('5449000000996', 'en', answer('busy', 503))).toEqual({ kind: 'offline' });
    const cut = vi.fn(async () => Promise.reject(new TypeError('no network'))) as unknown as typeof fetch;
    expect(await lookUp('5449000000996', 'en', cut)).toEqual({ kind: 'offline' });
  });
});
