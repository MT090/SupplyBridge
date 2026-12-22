
import { MINOR_UNITS_PER_BIRR } from '../domain/money';

function price(legacyUsdMinor: number, birr: number) {
  return { legacyUsdMinor, etbMinor: Math.round(birr * MINOR_UNITS_PER_BIRR) };
}

export const demoPrices = {
  corrugated: price(185, 152.50),
  aluminum: price(420, 580),
  canvas: price(4800, 6350),
  totes: price(1250, 1680),
  pine: price(590, 745),
  cable: price(275, 320.75),
  'carton-draft': price(95, 87.50),
  'rail-draft': price(290, 395),
};
