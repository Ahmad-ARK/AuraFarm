import axios from "axios";
import prisma from "../config/database";
import logger from "../config/logger";
import { env } from "../config/env";


interface DailyForecast {
    date: string;
    tempMaxC: number;
    tempMinC: number;
    tempAvgC: number;
    humidityPct: number;
    rainfallMm: number;
    windSpeedKmh: number;
}

// ── Fetch 7-day forecast from OpenWeather ─────────────────
export async function getForecast(latitude: number, longitude: number): Promise<DailyForecast[]> {
    try {
        if (!env.OPENWEATHER_API_KEY) {
            logger.warn('No OpenWeather API key — using mock forecast');
            return getMockForecast();
        }

        const response = await axios.get('https://api.openweathermap.org/data/2.5/forecast', {
            params: {
                lat: latitude,
                lon: longitude,
                appid: env.OPENWEATHER_API_KEY,
                units: 'metric',
                cnt: 40,
            },
            timeout: 10000,
        });

        return parseForecastResponse(response.data);
    } catch (error) {
        logger.error('OpenWeather API failed, using mock data', error);
        return getMockForecast();
    }
}


// ── Parse OpenWeather response into daily summaries ───────
function parseForecastResponse(data: any): DailyForecast[] {
    const grouped: Record<string, { temps: number[]; humidity: number[]; rainfall: number; wind: number[] }> = {};

    for (const item of data.list) {
        // Group slices by Pakistan Standard Time (UTC+5) date
        const pktMs = item.dt
            ? (item.dt * 1000) + (5 * 60 * 60 * 1000)
            : new Date(item.dt_txt.replace(' ', 'T') + 'Z').getTime() + (5 * 60 * 60 * 1000);
        const date = new Date(pktMs).toISOString().split('T')[0];

        if (!grouped[date]) {
            grouped[date] = { temps: [], humidity: [], rainfall: 0, wind: [] };
        }

        grouped[date].temps.push(item.main.temp);
        grouped[date].humidity.push(item.main.humidity);
        grouped[date].rainfall += item.rain?.['3h'] || 0;
        grouped[date].wind.push(item.wind.speed);
    }

    const dates = Object.keys(grouped).slice(0, 7);
    const validDates = dates.filter((date, idx) => idx === 0 || grouped[date].temps.length >= 3);

    return validDates.map(date => {
        const day = grouped[date];
        const tempAvg = day.temps.reduce((a, b) => a + b, 0) / day.temps.length;

        return {
            date,
            tempMaxC: Math.max(...day.temps),
            tempMinC: Math.min(...day.temps),
            tempAvgC: Math.round(tempAvg * 10) / 10,
            humidityPct: Math.round(day.humidity.reduce((a, b) => a + b, 0) / day.humidity.length),
            rainfallMm: Math.round(day.rainfall * 10) / 10,
            windSpeedKmh: Math.round((day.wind.reduce((a, b) => a + b, 0) / day.wind.length) * 3.6 * 10) / 10,
        };
    });
}


// ── Mock forecast (used when no API key) ──────────────────
function getMockForecast(): DailyForecast[] {
    const month = new Date().getMonth() + 1;
    const isSummer = month >= 5 && month <= 9;
    const isWinter = month >= 11 || month <= 2;

    return Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() + i);

        const tempMax = isSummer ? 38 + Math.random() * 5
            : isWinter ? 18 + Math.random() * 5
                : 28 + Math.random() * 5;

        const tempMin = isSummer ? 28 + Math.random() * 4
            : isWinter ? 8 + Math.random() * 4
                : 18 + Math.random() * 4;

        return {
            date: date.toISOString().split('T')[0],
            tempMaxC: Math.round(tempMax * 10) / 10,
            tempMinC: Math.round(tempMin * 10) / 10,
            tempAvgC: Math.round((tempMax + tempMin) / 2 * 10) / 10,
            humidityPct: Math.round(50 + Math.random() * 30),
            rainfallMm: Math.random() < 0.25 ? Math.round(Math.random() * 8 * 10) / 10 : 0,
            windSpeedKmh: Math.round((5 + Math.random() * 10) * 10) / 10,
        };
    });
}



// ── Apply tunnel microclimate adjustments ─────────────────
export function applyTunnelAdjustments(forecast: DailyForecast[], tunnelType: any) {
    if (!tunnelType || tunnelType.id === 'OPEN_FIELD') {
        return forecast.map(day => ({
            ...day,
            adjTempMaxC: day.tempMaxC,
            adjTempMinC: day.tempMinC,
            adjTempAvgC: day.tempAvgC,
            adjHumidityPct: day.humidityPct,
            adjRainfallMm: day.rainfallMm,
            leafWetnessHours: estimateLeafWetness(day.humidityPct, day.rainfallMm),
        }));
    }

    return forecast.map(day => {
        const adjTempMax = day.tempMaxC + Number(tunnelType.tempDayOffsetC);
        const adjTempMin = day.tempMinC + Number(tunnelType.tempNightOffsetC);
        const adjTempAvg = (adjTempMax + adjTempMin) / 2;
        const adjHumidity = Math.min(
            day.humidityPct + Number(tunnelType.rhAbsoluteAdditionPct),
            tunnelType.rhCapPct
        );

        return {
            ...day,
            adjTempMaxC: adjTempMax,
            adjTempMinC: adjTempMin,
            adjTempAvgC: Math.round(adjTempAvg * 10) / 10,
            adjHumidityPct: adjHumidity,
            adjRainfallMm: 0, // plastic roof blocks direct rain splash
            leafWetnessHours: estimateLeafWetness(adjHumidity, 0),
        };
    });
}

// ── Estimate leaf wetness hours from humidity + rainfall ──
function estimateLeafWetness(humidity: number, rainfall: number): number {
    let wetness = 0;

    if (rainfall > 0) wetness += Math.min(rainfall * 2, 8);
    if (humidity >= 90) wetness += 6;
    else if (humidity >= 80) wetness += 3;
    else if (humidity >= 70) wetness += 1;

    return Math.min(wetness, 12);
}

// ── Save today's weather to DB ────────────────────────────
export async function saveWeatherLog(plotId: string, day: any) {
    try {
        await prisma.weatherLog.upsert({
            where: {
                plotId_readingDate: {
                    plotId,
                    readingDate: new Date(day.date),
                },
            },
            update: {
                rawTempMaxC: day.tempMaxC,
                rawTempMinC: day.tempMinC,
                rawTempAvgC: day.tempAvgC,
                rawHumidityPct: day.humidityPct,
                rawRainfallMm: day.rainfallMm,
                adjTempMaxC: day.adjTempMaxC,
                adjTempMinC: day.adjTempMinC,
                adjTempAvgC: day.adjTempAvgC,
                adjHumidityPct: day.adjHumidityPct,
                leafWetnessHours: day.leafWetnessHours,
            },
            create: {
                plotId,
                readingDate: new Date(day.date),
                rawTempMaxC: day.tempMaxC,
                rawTempMinC: day.tempMinC,
                rawTempAvgC: day.tempAvgC,
                rawHumidityPct: day.humidityPct,
                rawRainfallMm: day.rainfallMm,
                adjTempMaxC: day.adjTempMaxC,
                adjTempMinC: day.adjTempMinC,
                adjTempAvgC: day.adjTempAvgC,
                adjHumidityPct: day.adjHumidityPct,
                leafWetnessHours: day.leafWetnessHours,
            },
        });
    } catch (error) {
        logger.error(`Failed to save weather log for plot ${plotId}`, error);
    }
}