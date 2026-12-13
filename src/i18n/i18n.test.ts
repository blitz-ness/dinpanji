import { beforeEach, describe, expect, it, vi } from 'vitest';

const saved = vi.hoisted(() => ({ language: null as string | null }));

vi.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));
vi.mock('@/store/local', () => ({
  getLocal: () => saved.language,
  setLocal: (_key: string, value: string) => {
    saved.language = value;
    return true;
  },
}));

describe('web strings', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock('./resources', () => import('./resources.web'));
  });

  it('bundles only English and fetches Bangla when it is used', async () => {
    const web = await import('./resources.web');
    expect(Object.keys(web.bundled)).toEqual(['en']);
    const bn = await web.loadStrings('bn');
    expect(bn.settings.title).toBe('সেটিংস');
  });

  it('waits for Bangla before the app shows when Bangla was chosen', async () => {
    saved.language = 'bn';
    const { default: i18n, isLanguageReady, languageReady } = await import('./index');
    expect(isLanguageReady()).toBe(false);
    await languageReady;
    expect(isLanguageReady()).toBe(true);
    expect(i18n.language).toBe('bn');
    expect(i18n.t('settings.title')).toBe('সেটিংস');
  });

  it('is ready at once in English and switches to Bangla on request', async () => {
    saved.language = null;
    const { default: i18n, isLanguageReady, setLanguage } = await import('./index');
    expect(isLanguageReady()).toBe(true);
    expect(i18n.t('settings.title')).toBe('Settings');
    setLanguage('bn');
    await vi.waitFor(() => expect(i18n.t('settings.title')).toBe('সেটিংস'));
    expect(saved.language).toBe('bn');
  });
});

describe('phone strings', () => {
  it('bundles both languages', async () => {
    vi.doUnmock('./resources');
    vi.resetModules();
    const phone = await import('./resources');
    expect(Object.keys(phone.bundled).sort()).toEqual(['bn', 'en']);
  });
});

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix.replace(/_(one|other)$/, '')];
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe('area strings', () => {
  it('has every string in both languages', async () => {
    const [en, bn, areasEn, areasBn] = await Promise.all([
      import('./locales/en.json'),
      import('./locales/bn.json'),
      import('./locales/areas.en.json'),
      import('./locales/areas.bn.json'),
    ]);
    expect([...new Set(keys(bn.default))].sort()).toEqual([...new Set(keys(en.default))].sort());
    expect([...new Set(keys(areasBn.default))].sort()).toEqual([...new Set(keys(areasEn.default))].sort());
    const main = new Set(Object.keys(en.default));
    expect(Object.keys(areasEn.default).filter((k) => main.has(k))).toEqual([]);
  });

  it('fetches them on the web only when an area shows', async () => {
    vi.resetModules();
    vi.doMock('./resources', () => import('./resources.web'));
    saved.language = null;
    const { default: i18n } = await import('./index');
    const areas = await import('./areas.web');
    expect(areas.areaStringsReady('en')).toBe(false);
    expect(i18n.exists('compass.title')).toBe(false);
    await areas.loadAreaStrings('en');
    expect(areas.areaStringsReady('en')).toBe(true);
    expect(i18n.t('compass.title')).toBe('Life compass');
    expect(i18n.t('settings.title')).toBe('Settings');
  });
});
