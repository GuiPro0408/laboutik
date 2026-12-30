import { describe, expect, it } from 'vitest';
import { composeReport, toCsv } from './export';
import { NOTHING, type Sales } from './shop';

const sales: Sales = {
  '2027-01-08': { '200': { ...NOTHING, sold: 2, money: 2_550, cost: 2_050, lost: 1, lostMoney: 800, bought: 6, spent: 6_000 } },
};
const nameOf = () => 'Riz; "extra"';

describe('the file for a spreadsheet', () => {
  it('opens in a French Excel: semicolons and commas', () => {
    expect(toCsv(sales, ['2027-01-08'], nameOf, 'fr')).toBe(
      '\ufeffJour;Produit;Code;Vendus;Ventes (Rs);Avant loyer (Rs);Perdus;Pertes (Rs);Reçus;Achats (Rs)\r\n2027-01-08;"Riz; ""extra""";200;2;25,50;-3,00;1;8,00;6;60,00\r\n',
    );
  });
  it('and in an English one', () => {
    expect(toCsv(sales, ['2027-01-08'], nameOf, 'en')).toContain('2027-01-08,"Riz; ""extra""",200,2,25.50,-3.00,1,8.00,6,60.00');
  });
  it('never lets a name become a formula', () => {
    expect(toCsv(sales, ['2027-01-08'], () => '=HYPERLINK("x")', 'en')).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe('the report sent on WhatsApp', () => {
  const numbers = { sold: 2, money: 2_550, cost: 2_050, lost: 1, lostMoney: 800, fixed: 0, result: -300, spent: 6_000 };
  it('goes from the sales to what is left, and names the best sellers', () => {
    expect(composeReport('2027-01-08', '2027-01-08', numbers, [{ name: 'Riz', money: 2_550 }], [], 'fr')).toBe(
      'Boutique Flamboyant, vendredi 8 janvier\nVentes\u00a0: Rs\u00a025,50 (2 articles)\nCoût de ces articles\u00a0: Rs\u00a020,50\nPertes\u00a0: Rs\u00a08\nRésultat\u00a0: perte de Rs\u00a03\nMieux vendus\u00a0: Riz (Rs\u00a025,50)\n\n(Démonstration\u00a0: cette boutique n’existe pas.)',
    );
  });
  it('says what it does not know, and the spreadsheet leaves the cell empty', () => {
    expect(composeReport('2027-01-08', '2027-01-08', numbers, [], ['le prix d’achat de Riz'], 'fr')).toContain(
      'Attention, ce bilan est incomplet. Il manque\u00a0: le prix d’achat de Riz',
    );
    const blind = { '2027-01-08': { '200': { ...NOTHING, sold: 2, money: 2_550, uncosted: 2 } } };
    expect(toCsv(blind, ['2027-01-08'], nameOf, 'en')).toContain('200,2,25.50,,0');
  });
  it('counts like people do', () => {
    const say = (sold: number, locale: 'en' | 'fr') =>
      composeReport('2027-01-08', '2027-01-08', { ...numbers, sold }, [], [], locale).match(/\((.*)\)\n/)![1];
    expect([say(1, 'fr'), say(1_180, 'fr'), say(1, 'en'), say(1_180, 'en')]).toEqual([
      '1 article',
      '1\u00a0180 articles',
      '1 item',
      '1,180 items',
    ]);
  });
  it('and leaves out what is zero', () => {
    const quiet = { ...numbers, lost: 0, lostMoney: 0, fixed: 1_000, result: 500 };
    expect(composeReport('2027-01-02', '2027-01-08', quiet, [], [], 'en')).toBe(
      'Boutique Flamboyant, from 2 to 8 January\nSales: Rs\u00a025.50 (2 items)\nCost of these items: Rs\u00a020.50\nRent and bills: Rs\u00a010\nResult: Rs\u00a05 earned\n\n(Demo: this shop does not exist.)',
    );
  });
});
