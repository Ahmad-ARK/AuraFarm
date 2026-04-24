import prisma from "../config/database";

const REGION_BOUNDS: Record<string, { latMin: number, latMax: number, lonMin: number, lonMax: number }> = {
    'SND-COASTAL': { latMin: 23.5, latMax: 25.5, lonMin: 67.0, lonMax: 69.5 },
    'SND-UPPER': { latMin: 25.5, latMax: 28.5, lonMin: 68.0, lonMax: 70.5 },
    'BAL-UPLANDS': { latMin: 28.5, latMax: 32.0, lonMin: 63.0, lonMax: 68.0 },
    'KPK-VALLEY': { latMin: 33.0, latMax: 36.0, lonMin: 71.0, lonMax: 74.5 },
    'PUN-PLAINS': { latMin: 28.5, latMax: 33.0, lonMin: 70.0, lonMax: 75.5 },
};

export async function resolveRegion(latitude: number, longitude: number): Promise<string | null> {
    for (const [regionId, bounds] of Object.entries(REGION_BOUNDS)) {
        if (
            latitude >= bounds.latMin && latitude <= bounds.latMax &&
            longitude >= bounds.lonMin && longitude <= bounds.lonMax
        ) {
            const region = await prisma.region.findUnique({ where: { id: regionId } });
            if (region) return regionId;
        }
    }

    return null;
}