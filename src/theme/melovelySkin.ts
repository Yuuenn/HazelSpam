import type { AppSkin, AppSkinColors } from './skinTypes'

const MELOVELY_PRIMARY_SCALE = {
    50: '#F1F8E6',
    100: '#E4EFD9',
    200: '#C9DDBD',
    300: '#B5CDA9',
    400: '#A4BE99',
    500: '#8EAD91',
    600: '#6C9175',
    700: '#4E6B55',
    800: '#405C47',
    900: '#364F3D',
    950: '#233127'
}

const MELOVELY_SURFACE_SCALE = {
    0: '#FFFFFF',
    50: '#FCFDFB',
    100: '#F8F9F6',
    200: '#E8EBE7',
    300: '#D0D7CF',
    400: '#B4BDB5',
    500: '#929E94',
    600: '#5E6861',
    700: '#444D46',
    800: '#303531',
    900: '#222624',
    950: '#171B18'
}

const MELOVELY_COLORS: AppSkinColors = {
    light: {
        surfaceScale: MELOVELY_SURFACE_SCALE,

        surfaceBase: '#E8EBE7',
        surfaceRaised: '#F8F9F6',
        surfaceHover: '#EDF2EA',
        surfaceBorder: '#E4E6E2',
        scrollHint: '#F8F9F6',

        textPrimary: '#303632',
        textMuted: '#5E6861',

        primary: '#4E6B55',
        primaryHover: '#405C47',
        primaryActive: '#364F3D',
        primaryContrast: '#FFFFFF',

        success: '#39734C',
        successHover: '#306440',
        successActive: '#275435',

        danger: '#D83B44',
        dangerForeground: '#A92A39',
        dangerHover: '#AB3040',
        dangerActive: '#962838',

        highlightBackground: '#E3EDDF',
        highlightFocusBackground: '#D2E3CB',

        tooltipBackground: '#303632',
        railBackground: '#F8F9F6',

        brand: '#4E6B55',
        brandBorder: '#4E6B55',
        brandIcon: '#4E6B55',

        shadowOuter: '#303632',
        shadowInner: '#FFFFFF',

        inlineActionHover: '#4E6B55',
        inlineActionHoverBackground: 'rgba(78, 107, 85, 0.12)',

        warning: '#C03949',
        helpWarn: '#C03949',
        badgeRunning: '#39734C',
        badgeReady: '#4E6B55',

        sortButtonText: '#FFFFFF'
    },

    dark: {
        surfaceScale: MELOVELY_SURFACE_SCALE,

        surfaceBase: '#222624',
        surfaceRaised: '#303531',
        surfaceHover: '#3A423C',
        surfaceBorder: '#3D433E',
        scrollHint: '#303531',

        textPrimary: '#F0F3EE',
        textMuted: '#B4BDB5',

        primary: '#C9DDBD',
        primaryHover: '#B5CDA9',
        primaryActive: '#A4BE99',
        primaryContrast: '#233127',

        success: '#3C7654',
        successHover: '#326648',
        successActive: '#29563C',
        successForeground: '#95C6A5',

        danger: '#D83B44',
        dangerForeground: '#F29AA7',
        dangerHover: '#A93141',
        dangerActive: '#952737',

        highlightBackground: '#415043',
        highlightFocusBackground: '#4C5C4D',

        tooltipBackground: '#171B18',
        railBackground: '#303531',

        brand: '#F1F8E6',
        brandBorder: '#3D433E',
        brandIcon: '#F1F8E6',

        shadowOuter: '#000000',
        shadowInner: '#303531',

        inlineActionHover: '#C9DDBD',
        inlineActionHoverBackground: 'rgba(201, 221, 189, 0.16)',

        warning: '#F29AA7',
        helpWarn: '#F29AA7',
        badgeRunning: '#95C6A5',
        badgeReady: '#C9DDBD',

        sortButtonText: '#233127'
    }
}

export const MELOVELY_SKIN = {
    id: 'melovely',
    nameEn: 'Melovely',
    nameZh: '蜜瓜甜恋',
    previewColors: {
        light: MELOVELY_COLORS.light.primary,
        dark: MELOVELY_COLORS.dark.primary
    },
    primaryScale: MELOVELY_PRIMARY_SCALE,
    colors: MELOVELY_COLORS
} as const satisfies AppSkin
