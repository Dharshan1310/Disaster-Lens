import type { WeatherSnapshot } from "@/types/disaster";

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    precipitation?: number;
    rain?: number;
    wind_speed_10m?: number;
    wind_gusts_10m?: number;
    weather_code?: number;
  };
}

export function describeWmoCode(code: number): string {
  if (code === 0) return "Clear Sky";
  if (code <= 3) return "Partly Cloudy / Overcast";
  if (code === 45 || code === 48) return "Fog / Low Visibility";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Monsoon Rain";
  if (code >= 80 && code <= 82) return "Heavy Rain Showers";
  if (code >= 95) return "Severe Thunderstorm";
  return "Active Weather";
}

export async function fetchOpenMeteoWeather(
  lat: number,
  lng: number
): Promise<WeatherSnapshot | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,precipitation,rain,wind_speed_10m,wind_gusts_10m,weather_code&timezone=Asia%2FKolkata`;

  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as OpenMeteoResponse;
    const c = data.current;
    if (!c) return null;

    return {
      temperatureC: Number(c.temperature_2m ?? 0),
      rainMm: Number(c.rain ?? c.precipitation ?? 0),
      windSpeedKmh: Number(c.wind_speed_10m ?? 0),
      windGustsKmh: Number(c.wind_gusts_10m ?? 0),
      conditionLabel: describeWmoCode(Number(c.weather_code ?? 3)),
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
