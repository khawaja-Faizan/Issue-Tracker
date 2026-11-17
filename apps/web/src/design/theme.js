import { theme as antdTheme } from 'antd';

export const themePalettes = {
  olive: {
    primary: '#156c63',
    ink: '#172d2a',
    text: '#243b37',
    muted: '#62736d',
    canvas: '#f5f6f2',
    surface: '#ffffff',
    subtle: '#f8f9f6',
    border: '#e1e6df',
    tint: '#edf2e5',
  },
  classic: {
    primary: '#245db8',
    ink: '#142b4a',
    text: '#24364c',
    muted: '#5d7087',
    canvas: '#f4f7fc',
    surface: '#ffffff',
    subtle: '#f7f9fd',
    border: '#dce4ef',
    tint: '#eaf1fc',
  },
  dark: {
    primary: '#79c5b5',
    ink: '#111b23',
    text: '#e4eaf0',
    muted: '#a6b4c3',
    canvas: '#111820',
    surface: '#1b252f',
    subtle: '#202d38',
    border: '#3a4a58',
    tint: '#273a40',
  },
};

/** Keep Ant Design's calculated states aligned with the semantic CSS palettes. */
export function getTheme(themeId) {
  const palette = themePalettes[themeId] || themePalettes.olive;
  const dark = themeId === 'dark';
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: palette.primary,
      colorInfo: dark ? '#8bbcff' : '#2563a1',
      colorSuccess: dark ? '#8ed2a9' : '#267456',
      colorWarning: dark ? '#edc17d' : '#99621b',
      colorError: dark ? '#ff9d96' : '#b9433b',
      colorText: palette.text,
      colorTextSecondary: palette.muted,
      colorTextPlaceholder: palette.muted,
      colorTextDescription: palette.muted,
      colorBgLayout: palette.canvas,
      colorBgContainer: palette.surface,
      colorBgElevated: palette.surface,
      colorBorder: palette.border,
      colorBorderSecondary: palette.border,
      borderRadius: 8,
      fontFamily:
        'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      fontSize: 14,
      controlHeight: 38,
    },
    components: {
      Button: {
        primaryShadow: 'none',
        fontWeight: 600,
        ...(dark ? { primaryColor: '#111820' } : {}),
      },
      Card: { borderRadiusLG: 12, headerFontSize: 15 },
      Table: {
        headerBg: palette.subtle,
        headerColor: palette.text,
        headerSortActiveBg: palette.subtle,
        headerSortHoverBg: palette.tint,
        rowHoverBg: palette.tint,
        cellPaddingBlock: 17,
      },
      // Badge counts use white numerals; retain a sufficiently dark background in Dark.
      Badge: { colorError: '#b9433b', colorTextLightSolid: '#ffffff' },
      Menu: { itemBorderRadius: 8 },
      Select: { optionSelectedBg: palette.tint },
    },
  };
}
