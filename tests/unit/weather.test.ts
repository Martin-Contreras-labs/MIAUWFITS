import { describe, expect, it } from 'vitest';
import { climateFromTemp, climateOfDay, forecastUrl, parseForecast, seasonOf, weatherText } from '../../src/domain/weather';

describe('clima', () => {
  it('umbrales: Calor > 24 °C, Templado 15–24 °C, Frío < 15 °C', () => {
    expect(climateFromTemp(24.1)).toBe('hot');
    expect(climateFromTemp(24)).toBe('mild');
    expect(climateFromTemp(15)).toBe('mild');
    expect(climateFromTemp(14.9)).toBe('cold');
  });

  it('el día se clasifica pesando más la máxima', () => {
    expect(climateOfDay({ date: '2026-12-01', tempMinC: 14, tempMaxC: 31, rainProb: 0, code: 0 })).toBe('hot');
    expect(climateOfDay({ date: '2026-07-01', tempMinC: 2, tempMaxC: 13, rainProb: 0, code: 0 })).toBe('cold');
    expect(climateOfDay({ date: '2026-10-01', tempMinC: 9, tempMaxC: 21, rainProb: 0, code: 0 })).toBe('mild');
  });

  it('temporadas del hemisferio sur', () => {
    expect(seasonOf('2026-01-15')).toBe('summer');
    expect(seasonOf('2026-04-15')).toBe('autumn');
    expect(seasonOf('2026-07-15')).toBe('winter');
    expect(seasonOf('2026-11-30')).toBe('spring');
    expect(seasonOf('2026-12-01')).toBe('summer');
  });

  it('textos en español', () => {
    expect(weatherText(0)).toBe('Despejado');
    expect(weatherText(63)).toBe('Lluvia');
    expect(weatherText(95)).toBe('Tormenta');
  });

  it('URL de Open-Meteo con coordenadas redondeadas', () => {
    const url = new URL(forecastUrl(-33.456789, -70.648123));
    expect(url.host).toBe('api.open-meteo.com');
    expect(url.searchParams.get('latitude')).toBe('-33.46');
    expect(url.searchParams.get('longitude')).toBe('-70.65');
    expect(url.searchParams.get('forecast_days')).toBe('7');
  });

  it('interpreta la respuesta y salta días incompletos', () => {
    const f = parseForecast(
      {
        current: { temperature_2m: 18.4 },
        daily: {
          time: ['2026-11-30', '2026-12-01'],
          temperature_2m_max: [22, null],
          temperature_2m_min: [10, 11],
          precipitation_probability_max: [60, 0],
          weather_code: [61, 0],
        },
      },
      -33.45,
      -70.66,
      123,
    );
    expect(f).toEqual({
      lat: -33.45,
      lon: -70.66,
      currentC: 18.4,
      fetchedAt: 123,
      days: [{ date: '2026-11-30', tempMaxC: 22, tempMinC: 10, rainProb: 60, code: 61 }],
    });
    expect(() => parseForecast({}, 0, 0)).toThrow();
  });
});
