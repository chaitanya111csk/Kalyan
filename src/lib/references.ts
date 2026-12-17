import { PannaCategory, ReferenceJodiEntry, ReferencePannaEntry } from '../types/kalyan';

export function isValidPannaString(panna: string): boolean {
  return /^\d{3}$/.test(panna);
}

export function isValidJodiString(jodi: string): boolean {
  return /^\d{2}$/.test(jodi);
}

export function classifyPanna(panna: string): PannaCategory {
  if (!isValidPannaString(panna)) {
    throw new Error(`Invalid Panna: "${panna}". Must be exactly 3 digits.`);
  }
  const [a, b, c] = panna.split('');
  if (a === b && b === c) return 'Triple';
  if (a === b || b === c || a === c) return 'Double';
  return 'Single';
}

export function calculatePannaSum(panna: string): { digitSum: number; digit: number } {
  if (!isValidPannaString(panna)) {
    throw new Error(`Invalid Panna: "${panna}". Must be exactly 3 digits.`);
  }
  const d1 = Number(panna[0]);
  const d2 = Number(panna[1]);
  const d3 = Number(panna[2]);
  const digitSum = d1 + d2 + d3;
  return { digitSum, digit: digitSum % 10 };
}

export function computeJodi(openDigit: number, closeDigit: number): string {
  return `${openDigit}${closeDigit}`;
}

export function reverseJodi(jodi: string): string {
  if (!isValidJodiString(jodi)) return jodi;
  return `${jodi[1]}${jodi[0]}`;
}

export function cutDigit(d: number): number {
  return (d + 5) % 10;
}

export function cutJodi(jodi: string): string {
  if (!isValidJodiString(jodi)) return jodi;
  return `${cutDigit(Number(jodi[0]))}${cutDigit(Number(jodi[1]))}`;
}

const SPECIAL_TRIPLE_PAIRS: Array<{ panna: string; number: number; group: 'special' }> = [
  { panna: '777', number: 1, group: 'special' },
  { panna: '100', number: 1, group: 'special' },
  { panna: '444', number: 2, group: 'special' },
  { panna: '200', number: 2, group: 'special' },
  { panna: '111', number: 3, group: 'special' },
  { panna: '300', number: 3, group: 'special' },
  { panna: '888', number: 4, group: 'special' },
  { panna: '400', number: 4, group: 'special' },
  { panna: '555', number: 5, group: 'special' },
  { panna: '500', number: 5, group: 'special' },
  { panna: '222', number: 6, group: 'special' },
  { panna: '600', number: 6, group: 'special' },
  { panna: '999', number: 7, group: 'special' },
  { panna: '700', number: 7, group: 'special' },
  { panna: '666', number: 8, group: 'special' },
  { panna: '800', number: 8, group: 'special' },
  { panna: '333', number: 9, group: 'special' },
  { panna: '900', number: 9, group: 'special' },
  { panna: '000', number: 0, group: 'special' },
  { panna: '550', number: 0, group: 'special' },
];

const SUPPLIED_MAIN_PANNAS: Record<number, string[]> = {
  1: ['128', '137', '146', '236', '245', '290', '380', '470', '489', '560', '678', '579', '119', '155', '227', '335', '344', '399', '588', '669'],
  2: ['129', '138', '147', '156', '237', '246', '345', '390', '480', '570', '679', '589', '110', '228', '255', '336', '499', '660', '688', '778'],
  3: ['120', '139', '148', '157', '238', '247', '256', '346', '490', '580', '670', '689', '166', '229', '337', '355', '445', '599', '779', '788'],
  4: ['130', '149', '158', '167', '239', '248', '257', '347', '356', '590', '680', '789', '112', '220', '266', '338', '446', '455', '699', '770'],
  5: ['140', '159', '168', '230', '249', '258', '267', '348', '357', '456', '690', '780', '113', '122', '177', '339', '366', '447', '799', '889'],
  6: ['123', '150', '169', '178', '240', '259', '268', '349', '358', '457', '367', '790', '114', '277', '330', '448', '466', '556', '880', '899'],
  7: ['124', '160', '179', '250', '269', '278', '340', '359', '368', '458', '467', '890', '115', '133', '188', '223', '377', '449', '557', '566'],
  8: ['125', '134', '170', '189', '260', '279', '350', '369', '378', '459', '567', '468', '116', '224', '233', '288', '440', '477', '558', '990'],
  9: ['126', '135', '180', '234', '270', '289', '360', '379', '450', '469', '117', '478', '568', '144', '199', '225', '388', '559', '577', '667'],
  0: ['127', '136', '145', '190', '235', '280', '370', '389', '460', '479', '569', '578', '118', '226', '244', '299', '334', '488', '668', '677'],
};

export function buildReferencePannaEntry(
  panna: string,
  suppliedNumber: number,
  group: 'main' | 'special' = 'main',
  updatedAt = new Date().toISOString()
): ReferencePannaEntry {
  const { digitSum, digit: calculatedNumber } = calculatePannaSum(panna);
  const category = classifyPanna(panna);
  const hasDiscrepancy = calculatedNumber !== suppliedNumber;
  return {
    panna,
    number: suppliedNumber,
    category,
    group,
    digit_sum: digitSum,
    calculated_number: calculatedNumber,
    has_discrepancy: hasDiscrepancy,
    discrepancy_note: hasDiscrepancy
      ? `Supplied number ${suppliedNumber} differs from digit-sum mod 10 (${calculatedNumber})`
      : '',
    updated_at: updatedAt,
  };
}

export function getDefaultReferencePannas(): ReferencePannaEntry[] {
  const now = '2026-01-01T00:00:00.000Z';
  const entries: ReferencePannaEntry[] = [];
  const seen = new Set<string>();

  for (const item of SPECIAL_TRIPLE_PAIRS) {
    if (!seen.has(item.panna)) {
      seen.add(item.panna);
      entries.push(buildReferencePannaEntry(item.panna, item.number, item.group, now));
    }
  }

  for (const [numStr, list] of Object.entries(SUPPLIED_MAIN_PANNAS)) {
    const num = Number(numStr);
    for (const panna of list) {
      if (!seen.has(panna)) {
        seen.add(panna);
        entries.push(buildReferencePannaEntry(panna, num, 'main', now));
      }
    }
  }

  return entries;
}

export const DEFAULT_JODI_FAMILIES: Record<string, string[]> = {
  '12 Family': ['12', '17', '21', '26', '62', '67', '71', '76'],
  '13 Family': ['13', '18', '31', '36', '63', '68', '81', '86'],
  '14 Family': ['14', '19', '41', '46', '64', '69', '91', '96'],
  '15 Family': ['01', '06', '10', '15', '51', '56', '60', '65'],
  '23 Family': ['23', '28', '32', '37', '73', '78', '82', '87'],
  '24 Family': ['24', '29', '42', '47', '74', '79', '92', '97'],
  '25 Family': ['02', '07', '20', '25', '52', '57', '70', '75'],
  '34 Family': ['34', '39', '43', '48', '84', '89', '93', '98'],
  '35 Family': ['03', '08', '30', '35', '53', '58', '80', '85'],
  '45 Family': ['04', '09', '40', '45', '54', '59', '90', '95'],
  'Half Red': ['05', '16', '27', '38', '49', '50', '61', '72', '83', '94'],
  'Full Red': ['00', '11', '22', '33', '44', '55', '66', '77', '88', '99'],
};

export function getJodiFamilyName(
  jodi: string,
  customJodis?: Map<string, ReferenceJodiEntry>
): string {
  if (customJodis && customJodis.has(jodi)) {
    return customJodis.get(jodi)!.family;
  }
  for (const [family, members] of Object.entries(DEFAULT_JODI_FAMILIES)) {
    if (members.includes(jodi)) return family;
  }
  return 'Unassigned';
}

export function getRelatedJodiFamilies(family: string): string[] {
  const all = Object.keys(DEFAULT_JODI_FAMILIES);
  if (family === 'Half Red' || family === 'Full Red') {
    return [family === 'Half Red' ? 'Full Red' : 'Half Red'];
  }
  const baseDigits = family.replace(' Family', '');
  return all.filter(
    (other) =>
      other !== family &&
      other !== 'Half Red' &&
      other !== 'Full Red' &&
      (other.includes(baseDigits[0]) || other.includes(baseDigits[1]))
  );
}

export function getDefaultReferenceJodis(): ReferenceJodiEntry[] {
  const now = '2026-01-01T00:00:00.000Z';
  const result: ReferenceJodiEntry[] = [];
  for (const [family, members] of Object.entries(DEFAULT_JODI_FAMILIES)) {
    const related = getRelatedJodiFamilies(family);
    for (const jodi of members) {
      result.push({
        jodi,
        family,
        inverse_jodi: reverseJodi(jodi),
        related_families: related,
        special_notes:
          family === 'Half Red'
            ? 'Half Red (digit diff 5)'
            : family === 'Full Red'
              ? 'Full Red (double digits)'
              : `Cut mirror: ${cutJodi(jodi)}`,
        updated_at: now,
      });
    }
  }
  return result.sort((a, b) => a.jodi.localeCompare(b.jodi));
}

export function getPannaFamilyNumber(
  panna: string,
  customPannas?: Map<string, ReferencePannaEntry>
): number {
  if (customPannas && customPannas.has(panna)) {
    return customPannas.get(panna)!.number;
  }
  return calculatePannaSum(panna).digit;
}
