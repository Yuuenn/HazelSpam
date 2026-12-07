export type AppThemeMode = 'light' | 'dark'

export type ThemeSemantics = {
    surfaceScale: Record<number, string>
    surfaceBase: string
    surfaceRaised: string
    surfaceHover: string
    surfaceBorder: string
    scrollHint: string
    textPrimary: string
    textMuted: string
    primary: string
    primaryHover: string
    primaryActive: string
    primaryContrast: string
    success: string
    successHover: string
    successActive: string
    successForeground?: string
    danger: string
    dangerHover: string
    dangerActive: string
    dangerForeground?: string
    highlightBackground: string
    highlightFocusBackground: string
    tooltipBackground: string
    railBackground: string
    brand: string
    brandBorder: string
    brandIcon: string
    shadowOuter: string
    shadowInner: string
    inlineActionHover: string
    inlineActionHoverBackground: string
    warning: string
    helpWarn: string
    badgeRunning: string
    badgeReady: string
    sortButtonText: string
}

export type AppSkin = Readonly<Record<AppThemeMode, ThemeSemantics>>

export const PRIME_HAZEL_PRIMARY_SCALE = {
    50: '#EDF7F3',
    100: '#D7EEE6',
    200: '#BFE3D6',
    300: '#A8D5C0',
    400: '#7ED6B6',
    500: '#57C7A2',
    600: '#3EA88A',
    700: '#328670',
    800: '#27685A',
    900: '#1C4A41',
    950: '#102E2A'
}

export const HAZEL_SKIN: AppSkin = {
    light: {
        surfaceScale: {
            0: '#FFFFFF',
            50: '#F8F8F9',
            100: '#F3F3F4',
            200: '#E6E3E0',
            300: '#E0E0E2',
            400: '#C4C5C9',
            500: '#8E9196',
            600: '#6F6F73',
            700: '#4F5257',
            800: '#34373B',
            900: '#1F2023',
            950: '#161A18'
        },
        surfaceBase: '#E6E3E0',
        surfaceRaised: '#F3F3F4',
        surfaceHover: '#EDF7F3',
        surfaceBorder: '#E0E0E2',
        scrollHint: '#F3F3F4',
        textPrimary: '#2F2F30',
        textMuted: '#6F6F73',
        primary: '#3EA88A',
        primaryHover: '#328670',
        primaryActive: '#27685A',
        primaryContrast: '#FFFFFF',
        success: '#3EA88A',
        successHover: '#328670',
        successActive: '#27685A',
        danger: '#D83B44',
        dangerHover: '#C9343D',
        dangerActive: '#B22A33',
        highlightBackground: '#D7EEE6',
        highlightFocusBackground: '#BFE3D6',
        tooltipBackground: '#1F2023',
        railBackground: '#F3F3F4',
        brand: '#328670',
        brandBorder: '#328670',
        brandIcon: '#328670',
        shadowOuter: '#1F2023',
        shadowInner: '#FFFFFF',
        inlineActionHover: '#328670',
        inlineActionHoverBackground: 'rgba(62, 168, 138, 0.14)',
        warning: '#D83B44',
        helpWarn: '#D83B44',
        badgeRunning: '#328670',
        badgeReady: '#3EA88A',
        sortButtonText: '#FFFFFF'
    },
    dark: {
        surfaceScale: {
            0: '#FFFFFF',
            50: '#F5F6F7',
            100: '#E6E6E8',
            200: '#D2D4D7',
            300: '#A8A8AD',
            400: '#8E9196',
            500: '#6F6F73',
            600: '#4B4E54',
            700: '#3A3A3F',
            800: '#2A2C30',
            900: '#1F2023',
            950: '#161A18'
        },
        surfaceBase: '#1F2023',
        surfaceRaised: '#2A2C30',
        surfaceHover: '#32353A',
        surfaceBorder: '#3A3A3F',
        scrollHint: '#2A2C30',
        textPrimary: '#E6E6E8',
        textMuted: '#A8A8AD',
        primary: '#57C7A2',
        primaryHover: '#3EA88A',
        primaryActive: '#328670',
        primaryContrast: '#FFFFFF',
        success: '#57C7A2',
        successHover: '#3EA88A',
        successActive: '#328670',
        danger: '#D83B44',
        dangerHover: '#C9343D',
        dangerActive: '#B22A33',
        highlightBackground: 'color-mix(in srgb, #57C7A2 22%, #2A2C30)',
        highlightFocusBackground: 'color-mix(in srgb, #57C7A2 34%, #2A2C30)',
        tooltipBackground: '#161A18',
        railBackground: '#2A2C30',
        brand: '#57C7A2',
        brandBorder: '#3A3A3F',
        brandIcon: '#57C7A2',
        shadowOuter: '#000000',
        shadowInner: '#2A2C30',
        inlineActionHover: '#57C7A2',
        inlineActionHoverBackground: 'rgba(87, 199, 162, 0.18)',
        warning: '#D83B44',
        helpWarn: '#D83B44',
        badgeRunning: '#3EA88A',
        badgeReady: '#57C7A2',
        sortButtonText: '#FFFFFF'
    }
}
