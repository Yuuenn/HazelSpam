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

export type AppSkinColors = Readonly<Record<AppThemeMode, ThemeSemantics>>

export type AppSkin = Readonly<{
    id: Lowercase<string>
    nameEn: string
    nameZh: string
    previewColors: Readonly<Record<AppThemeMode, string>>
    primaryScale: Readonly<Record<number, string>>
    colors: AppSkinColors
}>
