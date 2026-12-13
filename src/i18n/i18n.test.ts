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
