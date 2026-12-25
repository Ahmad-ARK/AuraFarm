import prisma from "../config/database";

type LonLat = [number, number]; // [longitude, latitude]

// Shared-edge polygons contoured along Pakistan's provincial & coastal boundaries
const REGION_POLYGONS: Record<string, LonLat[]> = {
    'SND-COASTAL': [
        [66.70, 24.85], [67.00, 24.75], [67.50, 24.05], [68.20, 23.70],
        [69.00, 24.10], [71.10, 24.15], [71.15, 24.75], [70.80, 25.10],
        [69.30, 25.10], [68.30, 25.15], [67.50, 25.35], [66.70, 25.30],
    ],
    'SND-UPPER': [
        [66.70, 25.30], [67.50, 25.35], [68.30, 25.15], [69.30, 25.10],
        [70.80, 25.10], [71.10, 25.50], [70.35, 26.80], [69.55, 27.70],
        [69.85, 28.25], [69.75, 28.48], [69.10, 28.45], [68.60, 28.42],
        [68.15, 28.38], [67.70, 27.90], [67.15, 27.20], [67.05, 26.20],
    ],
    'PUN-PLAINS': [
        [69.10, 28.45], [69.75, 28.48], [69.85, 28.25], [70.10, 27.90],
        [71.80, 28.30], [73.40, 29.85], [74.55, 30.95], [74.65, 31.65],
        [75.35, 32.30], [74.40, 32.95], [73.75, 33.40], [73.55, 34.00],
        [73.15, 33.85], [72.65, 33.90], [72.20, 33.90], [71.75, 33.20],
        [71.35, 32.85], [71.20, 32.30], [71.02, 31.80], [70.65, 31.35],
        [70.25, 31.00], [69.95, 29.80], [69.50, 29.00],
    ],
    'KPK-VALLEY': [
        [70.25, 31.00], [70.65, 31.35], [71.02, 31.80], [71.20, 32.30],
        [71.35, 32.85], [71.75, 33.20], [72.20, 33.90], [72.65, 33.90],
        [73.15, 33.85], [73.55, 34.00], [74.10, 34.65], [76.50, 34.75],
        [77.10, 35.40], [75.80, 36.95], [73.70, 36.85],
        [71.50, 36.50], [71.10, 35.00], [70.95, 33.95], [69.90, 33.40],
        [69.25, 32.20], [69.35, 31.55],
    ],
    'BAL-UPLANDS': [
        [69.35, 31.55], [70.25, 31.00], [69.95, 29.80], [69.50, 29.00],
        [69.10, 28.45], [68.60, 28.42], [68.15, 28.38], [67.70, 27.90],
        [67.15, 27.20], [67.05, 26.20], [66.70, 25.30], [66.70, 24.85],
        [64.50, 25.15], [61.55, 25.10], [60.85, 27.20], [60.85, 29.85],
        [63.50, 29.50], [66.30, 29.90], [66.35, 31.00], [67.80, 31.60],
    ],
};

const DISTRICT_TO_REGION: Record<string, string> = {
    // Sindh Coastal
    thatta: 'SND-COASTAL', sujawal: 'SND-COASTAL', badin: 'SND-COASTAL',
    karachi: 'SND-COASTAL', malir: 'SND-COASTAL', tharparkar: 'SND-COASTAL', mithi: 'SND-COASTAL',
    // Sindh Upper
    hyderabad: 'SND-UPPER', mirpurkhas: 'SND-UPPER', umerkot: 'SND-UPPER', sanghar: 'SND-UPPER',
    nawabshah: 'SND-UPPER', 'shaheed benazirabad': 'SND-UPPER', 'naushahro feroze': 'SND-UPPER',
    khairpur: 'SND-UPPER', sukkur: 'SND-UPPER', ghotki: 'SND-UPPER', larkana: 'SND-UPPER',
    'qambar shahdadkot': 'SND-UPPER', shikarpur: 'SND-UPPER', jacobabad: 'SND-UPPER',
    kashmore: 'SND-UPPER', dadu: 'SND-UPPER', jamshoro: 'SND-UPPER', matiari: 'SND-UPPER',
    'tando allahyar': 'SND-UPPER', 'tando muhammad khan': 'SND-UPPER',
    // Balochistan
    quetta: 'BAL-UPLANDS', pishin: 'BAL-UPLANDS', 'killa saifullah': 'BAL-UPLANDS',
    'qilla saifullah': 'BAL-UPLANDS', loralai: 'BAL-UPLANDS', zhob: 'BAL-UPLANDS',
    barkhan: 'BAL-UPLANDS', nasirabad: 'BAL-UPLANDS', jaffarabad: 'BAL-UPLANDS',
    khuzdar: 'BAL-UPLANDS', mastung: 'BAL-UPLANDS', kalat: 'BAL-UPLANDS',
    lasbela: 'BAL-UPLANDS', hub: 'BAL-UPLANDS', kech: 'BAL-UPLANDS', turbat: 'BAL-UPLANDS',
    panjgur: 'BAL-UPLANDS', gwadar: 'BAL-UPLANDS', sibi: 'BAL-UPLANDS', ziarat: 'BAL-UPLANDS',
    chaman: 'BAL-UPLANDS', 'killa abdullah': 'BAL-UPLANDS', duki: 'BAL-UPLANDS',
    // KPK
    peshawar: 'KPK-VALLEY', mardan: 'KPK-VALLEY', charsadda: 'KPK-VALLEY', nowshera: 'KPK-VALLEY',
    swabi: 'KPK-VALLEY', swat: 'KPK-VALLEY', malakand: 'KPK-VALLEY', dargai: 'KPK-VALLEY',
    'lower dir': 'KPK-VALLEY', 'upper dir': 'KPK-VALLEY', chitral: 'KPK-VALLEY', buner: 'KPK-VALLEY',
    haripur: 'KPK-VALLEY', abbottabad: 'KPK-VALLEY', mansehra: 'KPK-VALLEY', kohat: 'KPK-VALLEY',
    karak: 'KPK-VALLEY', bannu: 'KPK-VALLEY', 'lakki marwat': 'KPK-VALLEY',
    'dera ismail khan': 'KPK-VALLEY', 'd.i. khan': 'KPK-VALLEY', tank: 'KPK-VALLEY',
    // Gilgit-Baltistan & Northern AJK
    gilgit: 'KPK-VALLEY', skardu: 'KPK-VALLEY', hunza: 'KPK-VALLEY', nagar: 'KPK-VALLEY',
    ghizer: 'KPK-VALLEY', diamer: 'KPK-VALLEY', chilas: 'KPK-VALLEY', astore: 'KPK-VALLEY',
    shigar: 'KPK-VALLEY', ghanche: 'KPK-VALLEY', muzaffarabad: 'KPK-VALLEY', neelum: 'KPK-VALLEY',
    bagh: 'KPK-VALLEY', poonch: 'KPK-VALLEY', rawalakot: 'KPK-VALLEY', kotli: 'KPK-VALLEY',
    // Punjab, ICT & Southern AJK
    mirpur: 'PUN-PLAINS', bhimber: 'PUN-PLAINS',
    lahore: 'PUN-PLAINS', kasur: 'PUN-PLAINS', sheikhupura: 'PUN-PLAINS', 'nankana sahib': 'PUN-PLAINS',
    okara: 'PUN-PLAINS', sahiwal: 'PUN-PLAINS', pakpattan: 'PUN-PLAINS', faisalabad: 'PUN-PLAINS',
    jhang: 'PUN-PLAINS', 'toba tek singh': 'PUN-PLAINS', chiniot: 'PUN-PLAINS',
    gujranwala: 'PUN-PLAINS', gujrat: 'PUN-PLAINS', sialkot: 'PUN-PLAINS', narowal: 'PUN-PLAINS',
    hafizabad: 'PUN-PLAINS', 'mandi bahauddin': 'PUN-PLAINS', sargodha: 'PUN-PLAINS',
    khushab: 'PUN-PLAINS', mianwali: 'PUN-PLAINS', bhakkar: 'PUN-PLAINS',
    rawalpindi: 'PUN-PLAINS', islamabad: 'PUN-PLAINS', attock: 'PUN-PLAINS', jhelum: 'PUN-PLAINS',
    chakwal: 'PUN-PLAINS', talagang: 'PUN-PLAINS', murree: 'PUN-PLAINS', multan: 'PUN-PLAINS',
    khanewal: 'PUN-PLAINS', vehari: 'PUN-PLAINS', lodhran: 'PUN-PLAINS', bahawalpur: 'PUN-PLAINS',
    bahawalnagar: 'PUN-PLAINS', 'rahim yar khan': 'PUN-PLAINS', 'dera ghazi khan': 'PUN-PLAINS',
    'd.g. khan': 'PUN-PLAINS', muzaffargarh: 'PUN-PLAINS', layyah: 'PUN-PLAINS', rajanpur: 'PUN-PLAINS',
};

function isPointInPolygon(lat: number, lon: number, polygon: LonLat[]): boolean {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const [xi, yi] = polygon[i];
        const [xj, yj] = polygon[j];
        const intersects =
            ((yi > lat) !== (yj > lat)) &&
            (lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi);
        if (intersects) inside = !inside;
    }
    return inside;
}

function isWithinPakistanEnvelope(lat: number, lon: number): boolean {
    return lat >= 23.6 && lat <= 37.1 && lon >= 60.8 && lon <= 77.9;
}

function normalizeDistrict(district: string): string {
    return district
        .toLowerCase()
        .replace(/\b(district|tehsil|city|division)\b/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export async function resolveRegion(
    latitude: number,
    longitude: number,
    district?: string | null,
    province?: string | null
): Promise<string | null> {
    if (!isWithinPakistanEnvelope(latitude, longitude)) {
        return null;
    }

    let candidateId: string | null = null;

    // 1. Exact/normalized district match if provided
    if (district) {
        const key = normalizeDistrict(district);
        candidateId = DISTRICT_TO_REGION[key] ?? null;
    }

    // 2. Contoured polygon ray-casting
    if (!candidateId) {
        for (const [regionId, polygon] of Object.entries(REGION_POLYGONS)) {
            if (isPointInPolygon(latitude, longitude, polygon)) {
                candidateId = regionId;
                break;
            }
        }
    }

    // 3. Province fallback for border-edge points
    if (!candidateId && province) {
        const prov = province.trim().toLowerCase();
        if (prov === 'punjab' || prov.includes('islamabad')) candidateId = 'PUN-PLAINS';
        else if (prov === 'kpk' || prov.includes('khyber') || prov.includes('gilgit') || prov.includes('baltistan')) candidateId = 'KPK-VALLEY';
        else if (prov.includes('azad') || prov.includes('kashmir') || prov === 'ajk') {
            candidateId = latitude < 33.4 ? 'PUN-PLAINS' : 'KPK-VALLEY';
        }
        else if (prov === 'balochistan') candidateId = 'BAL-UPLANDS';
        else if (prov === 'sindh') candidateId = latitude < 25.15 ? 'SND-COASTAL' : 'SND-UPPER';
    }

    if (!candidateId) return null;

    const region = await prisma.region.findUnique({ where: { id: candidateId } });
    return region ? candidateId : null;
}
