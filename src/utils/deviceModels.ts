/**
 * Offline database mapping raw hardware / EXIF model codes to human-friendly
 * marketing device names across major phone and camera brands.
 */

const EXACT_MODEL_MAP: Record<string, string> = {
  // HUAWEI Mate Series
  'LIO-AN00': 'HUAWEI Mate 30 Pro 5G',
  'LIO-AN00M': 'HUAWEI Mate 30 Pro 5G',
  'LIO-TN00': 'HUAWEI Mate 30 Pro 5G',
  'LIO-AL00': 'HUAWEI Mate 30 Pro',
  'LIO-L29': 'HUAWEI Mate 30 Pro',
  'LIO-L09': 'HUAWEI Mate 30 Pro',
  'LIO-TL00': 'HUAWEI Mate 30 Pro',
  'TAS-AN00': 'HUAWEI Mate 30 5G',
  'TAS-TN00': 'HUAWEI Mate 30 5G',
  'TAS-AL00': 'HUAWEI Mate 30',
  'TAS-L29': 'HUAWEI Mate 30',
  'TAS-L09': 'HUAWEI Mate 30',
  'TAS-TL00': 'HUAWEI Mate 30',
  'NOH-AN00': 'HUAWEI Mate 40 Pro 5G',
  'NOH-AN01': 'HUAWEI Mate 40 Pro 5G',
  'NOH-AL00': 'HUAWEI Mate 40 Pro',
  'NOH-AL10': 'HUAWEI Mate 40 Pro',
  'NOH-NX9': 'HUAWEI Mate 40 Pro',
  'NOP-AN00': 'HUAWEI Mate 40 Pro+ 5G',
  'OCE-AN10': 'HUAWEI Mate 40 5G',
  'OCE-AN50': 'HUAWEI Mate 40E 5G',
  'OCE-AL50': 'HUAWEI Mate 40E',
  'TET-AN00': 'HUAWEI Mate X2',
  'TET-AN10': 'HUAWEI Mate X2',
  'CET-AL00': 'HUAWEI Mate 50',
  'CET-LX9': 'HUAWEI Mate 50',
  'DCO-AL00': 'HUAWEI Mate 50 Pro',
  'DCO-LX9': 'HUAWEI Mate 50 Pro',
  'BNE-AL00': 'HUAWEI Mate 50E',
  'BRA-AL00': 'HUAWEI Mate 60',
  'ALN-AL00': 'HUAWEI Mate 60 Pro',
  'ALN-AL80': 'HUAWEI Mate 60 Pro+',
  'ALN-AL10': 'HUAWEI Mate 60 Pro',
  'ALT-AL10': 'HUAWEI Mate X5',
  'CFS-AN00': 'HUAWEI Mate 70',
  'PLR-AL00': 'HUAWEI Mate 70',
  'PLA-AL10': 'HUAWEI Mate 70 Pro',
  'PLB-AL10': 'HUAWEI Mate 70 Pro+',
  'LYA-L29': 'HUAWEI Mate 20 Pro',
  'LYA-L09': 'HUAWEI Mate 20 Pro',
  'LYA-AL00': 'HUAWEI Mate 20 Pro',
  'LYA-AL10': 'HUAWEI Mate 20 Pro',
  'HMA-L29': 'HUAWEI Mate 20',
  'HMA-AL00': 'HUAWEI Mate 20',
  'EVR-L29': 'HUAWEI Mate 20 X',
  'EVR-AN00': 'HUAWEI Mate 20 X 5G',
  'BLA-L29': 'HUAWEI Mate 10 Pro',
  'ALP-L29': 'HUAWEI Mate 10',

  // HUAWEI P & Pura Series
  'HBN-AL00': 'HUAWEI Pura 70 Ultra',
  'HBN-LX9': 'HUAWEI Pura 70 Ultra',
  'HBN-AL80': 'HUAWEI Pura 70 Ultra',
  'HBP-AL00': 'HUAWEI Pura 70 Pro',
  'HBP-LX9': 'HUAWEI Pura 70 Pro',
  'HBP-AL80': 'HUAWEI Pura 70 Pro+',
  'ADY-AL00': 'HUAWEI Pura 70',
  'ADY-LX9': 'HUAWEI Pura 70',
  'ADU-AL00': 'HUAWEI Pura 70',
  'MNA-AL00': 'HUAWEI P60 Pro',
  'MNA-LX9': 'HUAWEI P60 Pro',
  'LNA-AL00': 'HUAWEI P60',
  'LNA-LX9': 'HUAWEI P60',
  'MNA-AL80': 'HUAWEI P60 Art',
  'JAD-AL50': 'HUAWEI P50 Pro',
  'JAD-AL00': 'HUAWEI P50 Pro',
  'JAD-LX9': 'HUAWEI P50 Pro',
  'ABR-AL00': 'HUAWEI P50',
  'ABR-LX9': 'HUAWEI P50',
  'BAL-AL00': 'HUAWEI P50 Pocket',
  'BAL-L49': 'HUAWEI P50 Pocket',
  'ELS-AN00': 'HUAWEI P40 Pro 5G',
  'ELS-NX9': 'HUAWEI P40 Pro',
  'ELS-TN00': 'HUAWEI P40 Pro 5G',
  'ELS-AN10': 'HUAWEI P40 Pro+ 5G',
  'ELS-N39': 'HUAWEI P40 Pro+',
  'ANA-AN00': 'HUAWEI P40 5G',
  'ANA-NX9': 'HUAWEI P40',
  'VOG-L29': 'HUAWEI P30 Pro',
  'VOG-L09': 'HUAWEI P30 Pro',
  'VOG-L04': 'HUAWEI P30 Pro',
  'VOG-AL00': 'HUAWEI P30 Pro',
  'VOG-AL10': 'HUAWEI P30 Pro',
  'ELE-L29': 'HUAWEI P30',
  'ELE-L09': 'HUAWEI P30',
  'ELE-AL00': 'HUAWEI P30',
  'CLT-L29': 'HUAWEI P20 Pro',
  'CLT-L09': 'HUAWEI P20 Pro',
  'EML-L29': 'HUAWEI P20',

  // HUAWEI nova Series
  'CTR-AL00': 'HUAWEI nova 10',
  'GLA-AL00': 'HUAWEI nova 10 Pro',
  'GOA-AL80': 'HUAWEI nova 11 Pro',
  'FOA-AL00': 'HUAWEI nova 11',
  'BKY-AL00': 'HUAWEI nova 12 Pro',
  'ADA-AL00': 'HUAWEI nova 12',
  'BLK-AL00': 'HUAWEI nova 12 Ultra',
  'HPN-AL00': 'HUAWEI nova 13 Pro',
  'BLK-AL80': 'HUAWEI nova 13',
  'NAM-AL00': 'HUAWEI nova 9',
  'NAM-LX9': 'HUAWEI nova 9',
  'RTE-AL00': 'HUAWEI nova 9 Pro',

  // HONOR
  'PTP-AN10': 'HONOR Magic7 Pro',
  'PTP-N49': 'HONOR Magic7 Pro',
  'PTP-AN00': 'HONOR Magic7',
  'BVL-AN16': 'HONOR Magic6 Pro',
  'BVL-N49': 'HONOR Magic6 Pro',
  'BVL-AN00': 'HONOR Magic6',
  'BVL-AN20': 'HONOR Magic6 Ultimate',
  'PGT-AN10': 'HONOR Magic5 Pro',
  'PGT-N19': 'HONOR Magic5 Pro',
  'PGT-AN00': 'HONOR Magic5',
  'PGT-AN20': 'HONOR Magic5 Ultimate',
  'LGE-AN10': 'HONOR Magic4 Pro',
  'LGE-NX9': 'HONOR Magic4 Pro',
  'LGE-AN00': 'HONOR Magic4',
  'ELZ-AN10': 'HONOR Magic3 Pro',
  'ELZ-AN00': 'HONOR Magic3',
  'ELI-AN00': 'HONOR 200',
  'ELP-AN00': 'HONOR 200 Pro',
  'ELP-NX9': 'HONOR 200 Pro',
  'PAA-AN00': 'HONOR 100',
  'MAA-AN00': 'HONOR 100 Pro',
  'REA-AN00': 'HONOR 90',
  'REA-NX9': 'HONOR 90',
  'REP-AN00': 'HONOR 90 Pro',
  'FCP-AN10': 'HONOR Magic V3',
  'FCP-N49': 'HONOR Magic V3',
  'VER-AN10': 'HONOR Magic V2',
  'VER-N49': 'HONOR Magic V2',
  'YAL-L21': 'HONOR 20',
  'YAL-L41': 'HONOR 20 Pro',

  // Xiaomi / Redmi / POCO
  '25010PN30G': 'Xiaomi 15 Ultra',
  '25010PN30C': 'Xiaomi 15 Ultra',
  '2410DPN6CC': 'Xiaomi 15 Pro',
  '24129PN74G': 'Xiaomi 15',
  '24129PN74C': 'Xiaomi 15',
  '24030PN60G': 'Xiaomi 14 Ultra',
  '24031PN0DC': 'Xiaomi 14 Ultra',
  '23116PN5BC': 'Xiaomi 14 Pro',
  '23127PN0CG': 'Xiaomi 14',
  '23127PN0CC': 'Xiaomi 14',
  '24069RA21G': 'Xiaomi 14T',
  '2407FPN8EG': 'Xiaomi 14T Pro',
  '2304FPN6DG': 'Xiaomi 13 Ultra',
  '2304FPN6DC': 'Xiaomi 13 Ultra',
  '2210132G': 'Xiaomi 13 Pro',
  '2210132C': 'Xiaomi 13 Pro',
  '2211133G': 'Xiaomi 13',
  '2211133C': 'Xiaomi 13',
  '2306EPN60G': 'Xiaomi 13T',
  '23078PND5G': 'Xiaomi 13T Pro',
  '2203121C': 'Xiaomi 12S Ultra',
  '2206122SC': 'Xiaomi 12S Pro',
  '2206123SC': 'Xiaomi 12S',
  '2201122G': 'Xiaomi 12 Pro',
  '2201123G': 'Xiaomi 12',
  '22081212UG': 'Xiaomi 12T Pro',
  '22071212AG': 'Xiaomi 12T',
  'M2102K1G': 'Xiaomi Mi 11 Ultra',
  'M2102K1C': 'Xiaomi Mi 11 Ultra',
  'M2011K2G': 'Xiaomi Mi 11',
  '2107113SG': 'Xiaomi 11T Pro',
  '21081111RG': 'Xiaomi 11T',
  '23090RA98G': 'Redmi Note 13 Pro+ 5G',
  '2312DRA50G': 'Redmi Note 13 Pro 5G',
  '23129RAA4G': 'Redmi Note 13',
  '24090RA29G': 'Redmi Note 14 Pro+ 5G',
  '24094RAD4G': 'Redmi Note 14 Pro 5G',
  '24115RA8EG': 'Redmi Note 14',
  '22101316G': 'Redmi Note 12 Pro 5G',
  '22101316UG': 'Redmi Note 12 Pro+ 5G',
  '23021RAA2Y': 'Redmi Note 12',
  '23113RKC6C': 'Redmi K70 Pro',
  '2311DRK48C': 'Redmi K70E',
  '23117RK66C': 'Redmi K70',
  '24122RKC7C': 'Redmi K80 Pro',
  '24117RK2CC': 'Redmi K80',
  '2406APNFAG': 'POCO F6',
  '23113RKC6G': 'POCO F6 Pro',
  '23049PCD8G': 'POCO F5',
  '23013PC75G': 'POCO F5 Pro',
  '2311DRK48G': 'POCO X6 Pro 5G',
  '23122PCD1G': 'POCO X6 5G',
  '2412DPC0AG': 'POCO X7 Pro',
  '22021211RG': 'POCO F4',
  '22041216UG': 'POCO X4 GT',
  'M2007J20CG': 'POCO X3 NFC',

  // vivo / iQOO
  'V2405A': 'vivo X200 Pro',
  'V2413': 'vivo X200 Pro',
  'V2415A': 'vivo X200',
  'V2419A': 'vivo X200 Pro mini',
  'V2324A': 'vivo X100 Pro',
  'V2324': 'vivo X100 Pro',
  'V2309A': 'vivo X100',
  'V2366GA': 'vivo X100 Ultra',
  'V2329A': 'vivo X100s',
  'V2338A': 'vivo X100s Pro',
  'V2227A': 'vivo X90 Pro+',
  'V2242A': 'vivo X90 Pro',
  'V2241A': 'vivo X90',
  'V2185A': 'vivo X80 Pro',
  'V2183A': 'vivo X80',
  'V2145A': 'vivo X70 Pro+',
  'V2134A': 'vivo X70 Pro',
  'V2408A': 'iQOO 13',
  'V2307A': 'iQOO 12',
  'V2329': 'iQOO 12 Pro',
  'V2243A': 'iQOO 11',
  'I2214': 'iQOO 11',
  'I2301': 'iQOO 12',

  // OPPO / OnePlus / Realme
  'PKC110': 'OPPO Find X8 Pro',
  'CPH2659': 'OPPO Find X8 Pro',
  'PKB110': 'OPPO Find X8',
  'CPH2651': 'OPPO Find X8',
  'PHY110': 'OPPO Find X7 Ultra',
  'PHZ110': 'OPPO Find X7',
  'PGEM10': 'OPPO Find X6 Pro',
  'PGFM10': 'OPPO Find X6',
  'CPH2305': 'OPPO Find X5 Pro',
  'CPH2307': 'OPPO Find X5',
  'PJZ110': 'OnePlus 13',
  'CPH2653': 'OnePlus 13',
  'CPH2649': 'OnePlus 13',
  'PJD110': 'OnePlus 12',
  'CPH2581': 'OnePlus 12',
  'CPH2573': 'OnePlus 12',
  'CPH2449': 'OnePlus 11',
  'PHB110': 'OnePlus 11',
  'NE2213': 'OnePlus 10 Pro',
  'NE2215': 'OnePlus 10 Pro',
  'LE2123': 'OnePlus 9 Pro',
  'LE2113': 'OnePlus 9',
  'RMX5010': 'realme GT 7 Pro',
  'RMX3888': 'realme GT 5 Pro',
  'RMX3800': 'realme GT 6',
  'RMX3851': 'realme GT 6',
  'RMX3840': 'realme 12 Pro+',
  'RMX3842': 'realme 12 Pro',
  'RMX3741': 'realme 11 Pro+',

  // Apple iPhone Identifiers
  'IPHONE17,1': 'iPhone 16 Pro',
  'IPHONE17,2': 'iPhone 16 Pro Max',
  'IPHONE17,3': 'iPhone 16',
  'IPHONE17,4': 'iPhone 16 Plus',
  'IPHONE16,1': 'iPhone 15 Pro',
  'IPHONE16,2': 'iPhone 15 Pro Max',
  'IPHONE15,4': 'iPhone 15',
  'IPHONE15,5': 'iPhone 15 Plus',
  'IPHONE15,2': 'iPhone 14 Pro',
  'IPHONE15,3': 'iPhone 14 Pro Max',
  'IPHONE14,7': 'iPhone 14',
  'IPHONE14,8': 'iPhone 14 Plus',
  'IPHONE14,2': 'iPhone 13 Pro',
  'IPHONE14,3': 'iPhone 13 Pro Max',
  'IPHONE14,5': 'iPhone 13',
  'IPHONE13,3': 'iPhone 12 Pro',
  'IPHONE13,4': 'iPhone 12 Pro Max',
  'IPHONE13,2': 'iPhone 12',
  'IPHONE12,3': 'iPhone 11 Pro',
  'IPHONE12,5': 'iPhone 11 Pro Max',
  'IPHONE12,1': 'iPhone 11',

  // Nothing
  'A063': 'Nothing Phone (1)',
  'A065': 'Nothing Phone (2)',
  'A142': 'Nothing Phone (2a)',

  // nubia / ZTE
  'NX769J': 'nubia Z60 Ultra',
  'NX721J': 'nubia Z60 Ultra',
  'NX712J': 'nubia Z50 Ultra',
  'NX711J': 'nubia Z50',
  'NX733J': 'nubia Z70 Ultra',

  // Google Pixel
  'GC3VE': 'Google Pixel 9',
  'GR83Y': 'Google Pixel 9 Pro',
  'GGX8B': 'Google Pixel 9 Pro XL',
  'GKWS6': 'Google Pixel 8',
  'GC3VE-PRO': 'Google Pixel 8 Pro',
  'G1MNW': 'Google Pixel 8 Pro',
  'GVU6C': 'Google Pixel 7',
  'GE2AE': 'Google Pixel 7 Pro',
  'GB7N6': 'Google Pixel 6',
  'GLU0G': 'Google Pixel 6 Pro',
};

// Samsung Galaxy prefix map (ignores trailing region letter B/U/U1/W/N/0/E)
const SAMSUNG_PREFIX_MAP: [RegExp, string][] = [
  [/^SM-S938/i, 'Samsung Galaxy S25 Ultra'],
  [/^SM-S936/i, 'Samsung Galaxy S25+'],
  [/^SM-S931/i, 'Samsung Galaxy S25'],
  [/^SM-S928/i, 'Samsung Galaxy S24 Ultra'],
  [/^SM-S926/i, 'Samsung Galaxy S24+'],
  [/^SM-S921/i, 'Samsung Galaxy S24'],
  [/^SM-S721/i, 'Samsung Galaxy S24 FE'],
  [/^SM-S918/i, 'Samsung Galaxy S23 Ultra'],
  [/^SM-S916/i, 'Samsung Galaxy S23+'],
  [/^SM-S911/i, 'Samsung Galaxy S23'],
  [/^SM-S711/i, 'Samsung Galaxy S23 FE'],
  [/^SM-S908/i, 'Samsung Galaxy S22 Ultra'],
  [/^SM-S906/i, 'Samsung Galaxy S22+'],
  [/^SM-S901/i, 'Samsung Galaxy S22'],
  [/^SM-G998/i, 'Samsung Galaxy S21 Ultra'],
  [/^SM-G996/i, 'Samsung Galaxy S21+'],
  [/^SM-G991/i, 'Samsung Galaxy S21'],
  [/^SM-G990/i, 'Samsung Galaxy S21 FE'],
  [/^SM-G988/i, 'Samsung Galaxy S20 Ultra'],
  [/^SM-G985|^SM-G986/i, 'Samsung Galaxy S20+'],
  [/^SM-G980|^SM-G981/i, 'Samsung Galaxy S20'],
  [/^SM-N986|^SM-N985/i, 'Samsung Galaxy Note20 Ultra'],
  [/^SM-N980|^SM-N981/i, 'Samsung Galaxy Note20'],
  [/^SM-F956/i, 'Samsung Galaxy Z Fold6'],
  [/^SM-F946/i, 'Samsung Galaxy Z Fold5'],
  [/^SM-F936/i, 'Samsung Galaxy Z Fold4'],
  [/^SM-F926/i, 'Samsung Galaxy Z Fold3'],
  [/^SM-F741/i, 'Samsung Galaxy Z Flip6'],
  [/^SM-F731/i, 'Samsung Galaxy Z Flip5'],
  [/^SM-F721/i, 'Samsung Galaxy Z Flip4'],
  [/^SM-F711/i, 'Samsung Galaxy Z Flip3'],
  [/^SM-A556/i, 'Samsung Galaxy A55 5G'],
  [/^SM-A546/i, 'Samsung Galaxy A54 5G'],
  [/^SM-A536/i, 'Samsung Galaxy A53 5G'],
  [/^SM-A528/i, 'Samsung Galaxy A52s 5G'],
  [/^SM-A356/i, 'Samsung Galaxy A35 5G'],
  [/^SM-A346/i, 'Samsung Galaxy A34 5G'],
  [/^SM-A256/i, 'Samsung Galaxy A25 5G'],
  [/^SM-A155|^SM-A156/i, 'Samsung Galaxy A15'],
];

// Sony Xperia prefix map
const SONY_PREFIX_MAP: [RegExp, string][] = [
  [/^XQ-EC/i, 'Sony Xperia 1 VI'],
  [/^XQ-DQ/i, 'Sony Xperia 1 V'],
  [/^XQ-CT/i, 'Sony Xperia 1 IV'],
  [/^XQ-BC/i, 'Sony Xperia 1 III'],
  [/^XQ-DE/i, 'Sony Xperia 5 V'],
  [/^XQ-CQ/i, 'Sony Xperia 5 IV'],
];

function prettifyBrand(make: string): string {
  const clean = make.trim();
  if (!clean) return '';
  const low = clean.toLowerCase();
  if (low === 'huawei') return 'HUAWEI';
  if (low === 'honor') return 'HONOR';
  if (low === 'oppo') return 'OPPO';
  if (low === 'vivo') return 'vivo';
  if (low === 'iqoo') return 'iQOO';
  if (low === 'oneplus') return 'OnePlus';
  if (low === 'xiaomi') return 'Xiaomi';
  if (low === 'redmi') return 'Redmi';
  if (low === 'poco') return 'POCO';
  if (low === 'realme') return 'realme';
  if (low === 'samsung') return 'Samsung';
  if (low === 'apple') return 'Apple';
  if (low === 'google') return 'Google';
  if (low === 'sony') return 'Sony';
  if (low === 'motorola') return 'Motorola';
  if (low === 'nubia') return 'nubia';
  if (low === 'zte') return 'ZTE';
  if (low === 'nothing') return 'Nothing';
  return clean;
}

/**
 * Strips duplicate brand prefix and maps internal EXIF/Build model codes
 * (like "HUAWEI LIO-AN00", "SM-S928B", "24030PN60G", "iPhone16,2") into their
 * clean marketing device name (e.g. "HUAWEI Mate 30 Pro 5G").
 */
export function resolveMarketingDeviceName(rawMake?: string, rawModel?: string): string {
  const make = (rawMake || '').trim();
  const model = (rawModel || '').trim();
  if (!make && !model) return '';

  // Clean combined string too (e.g. when model is already "HUAWEI LIO-AN00")
  const normalizedModel = model.replace(/\s+/g, ' ').trim();
  const tokens = normalizedModel.split(' ');
  const lastTokenUpper = (tokens[tokens.length - 1] || '').toUpperCase();
  const fullUpper = normalizedModel.toUpperCase();

  // 1. Direct exact lookup (full model string or trailing code token)
  if (EXACT_MODEL_MAP[fullUpper]) return EXACT_MODEL_MAP[fullUpper];
  if (EXACT_MODEL_MAP[lastTokenUpper]) return EXACT_MODEL_MAP[lastTokenUpper];

  // 2. Also check stripped brand prefix (e.g. "HUAWEI LIO-AN00" -> "LIO-AN00")
  if (tokens.length >= 2) {
    const withoutFirst = tokens.slice(1).join(' ').toUpperCase();
    if (EXACT_MODEL_MAP[withoutFirst]) return EXACT_MODEL_MAP[withoutFirst];
  }

  // 3. Samsung regex prefix lookup
  const checkSamsungToken = tokens.find((t) => /^SM-/i.test(t)) || normalizedModel;
  for (const [rx, name] of SAMSUNG_PREFIX_MAP) {
    if (rx.test(checkSamsungToken)) return name;
  }

  // 4. Sony Xperia regex prefix lookup
  for (const [rx, name] of SONY_PREFIX_MAP) {
    if (rx.test(lastTokenUpper) || rx.test(fullUpper)) return name;
  }

  // 5. Huawei/Honor code pattern with region suffix fallback (e.g. LIO-AN00 / LIO-N09)
  const hwMatch = fullUpper.match(/\b([A-Z]{3})-(?:AN|AL|TL|TN|LX|N|L)\d{1,2}[A-Z]?\b/);
  if (hwMatch) {
    const basePrefix = hwMatch[1];
    for (const [code, name] of Object.entries(EXACT_MODEL_MAP)) {
      if (code.startsWith(`${basePrefix}-`)) {
        return name;
      }
    }
  }

  // 6. Avoid ugly duplicate brand prefix ("Xiaomi Xiaomi 14" -> "Xiaomi 14")
  const prettyMake = prettifyBrand(make);
  if (prettyMake && normalizedModel) {
    if (normalizedModel.toLowerCase().startsWith(prettyMake.toLowerCase())) {
      return normalizedModel;
    }
    // If model already starts with a well-known brand name, keep it cleanly
    if (
      /^(iphone|ipad|galaxy|pixel|xiaomi|redmi|poco|huawei|honor|vivo|iqoo|oppo|oneplus|realme|xperia|motorola|moto|nubia|nothing)/i.test(
        normalizedModel
      )
    ) {
      return normalizedModel;
    }
    return `${prettyMake} ${normalizedModel}`;
  }

  return normalizedModel || prettyMake;
}
