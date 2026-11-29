import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, THEME_STORAGE_KEY, parseTheme, readStoredTheme } from '../../src/ui/theme/theme';

describe('tema', () => {
  it('usa Rosado pastel por defecto', () => {
    expect(DEFAULT_THEME).toBe('rosa');
    expect(parseTheme(null)).toBe('rosa');
    expect(parseTheme(undefined)).toBe('rosa');
  });

  it('ignora valores desconocidos', () => {
    expect(parseTheme('azul')).toBe('rosa');
    expect(parseTheme('')).toBe('rosa');
  });

  it('reconoce el tema gris', () => {
    expect(parseTheme('gris')).toBe('gris');
  });

  it('lee el tema guardado y sobrevive a un almacenamiento que falla', () => {
    const storage = { getItem: (key: string) => (key === THEME_STORAGE_KEY ? 'gris' : null) };
    expect(readStoredTheme(storage)).toBe('gris');

    const broken = {
      getItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(readStoredTheme(broken)).toBe('rosa');
    expect(readStoredTheme(null)).toBe('rosa');
  });
});
