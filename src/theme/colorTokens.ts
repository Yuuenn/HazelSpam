import { APP_COLOR_SCOPE_SELECTOR, APP_COLOR_STYLE_ID } from '@/constants/brand'
import { DEFAULT_SKIN } from './builtinSkins'
import type { AppSkin, AppSkinColors, AppThemeMode, ThemeSemantics } from './skinTypes'

type ColorTokenMap = Record<string, string>

const FOCUS_RING_WIDTH = '2px'
const FOCUS_RING_STYLE = 'solid'
const FOCUS_RING_OFFSET = '1px'

const createFocusRingColor = (primary: string) => `color-mix(in srgb, ${primary} 58%, transparent)`

const createFocusRingShadow = (primary: string) =>
    `0 0 0 3px color-mix(in srgb, ${primary} 18%, transparent)`

const createFormFieldTokens = (semantics: ThemeSemantics) => ({
    background: semantics.surfaceRaised,
    disabledBackground: `color-mix(in srgb, ${semantics.surfaceRaised} 84%, ${semantics.surfaceBase})`,
    filledBackground: semantics.surfaceRaised,
    filledHoverBackground: semantics.surfaceHover,
    filledFocusBackground: semantics.surfaceRaised,
    borderColor: semantics.surfaceBorder,
    hoverBorderColor: semantics.primaryHover,
    focusBorderColor: semantics.primary,
    invalidBorderColor: semantics.helpWarn,
    color: semantics.textPrimary,
    disabledColor: semantics.textMuted,
    placeholderColor: semantics.textMuted,
    iconColor: semantics.textMuted
})

const createPrimeColorScheme = (semantics: ThemeSemantics) => {
    const formField = createFormFieldTokens(semantics)

    return {
        surface: semantics.surfaceScale,
        primary: {
            color: semantics.primary,
            contrastColor: semantics.primaryContrast,
            hoverColor: semantics.primaryHover,
            activeColor: semantics.primaryActive
        },
        highlight: {
            background: semantics.highlightBackground,
            focusBackground: semantics.highlightFocusBackground,
            color: semantics.textPrimary,
            focusColor: semantics.textPrimary
        },
        content: {
            background: semantics.surfaceRaised,
            hoverBackground: semantics.surfaceHover,
            borderColor: semantics.surfaceBorder,
            color: semantics.textPrimary,
            hoverColor: semantics.textPrimary
        },
        text: {
            color: semantics.textPrimary,
            hoverColor: semantics.textPrimary,
            mutedColor: semantics.textMuted,
            hoverMutedColor: semantics.textPrimary
        },
        formField: {
            ...formField,
            focusRing: {
                width: FOCUS_RING_WIDTH,
                style: FOCUS_RING_STYLE,
                color: createFocusRingColor(semantics.primary),
                offset: FOCUS_RING_OFFSET,
                shadow: createFocusRingShadow(semantics.primary)
            }
        }
    }
}

export const PRIME_DEFAULT_COLOR_SCHEME = {
    light: createPrimeColorScheme(DEFAULT_SKIN.colors.light),
    dark: createPrimeColorScheme(DEFAULT_SKIN.colors.dark)
}

export const PRIME_FOCUS_RING = {
    width: FOCUS_RING_WIDTH,
    style: FOCUS_RING_STYLE,
    color: '{primary.color}',
    offset: FOCUS_RING_OFFSET,
    shadow: '0 0 0 3px color-mix(in srgb, {primary.color} 18%, transparent)'
}

const createPrimeFieldTokens = (
    component: 'inputtext' | 'textarea' | 'select',
    field: ReturnType<typeof createFormFieldTokens>,
    focusRingColor: string,
    focusRingShadow: string
): ColorTokenMap => ({
    [`--p-${component}-background`]: field.background,
    [`--p-${component}-disabled-background`]: field.disabledBackground,
    [`--p-${component}-filled-background`]: field.filledBackground,
    [`--p-${component}-filled-hover-background`]: field.filledHoverBackground,
    [`--p-${component}-filled-focus-background`]: field.filledFocusBackground,
    [`--p-${component}-border-color`]: field.borderColor,
    [`--p-${component}-hover-border-color`]: field.hoverBorderColor,
    [`--p-${component}-focus-border-color`]: field.focusBorderColor,
    [`--p-${component}-invalid-border-color`]: field.invalidBorderColor,
    [`--p-${component}-color`]: field.color,
    [`--p-${component}-disabled-color`]: field.disabledColor,
    [`--p-${component}-placeholder-color`]: field.placeholderColor,
    [`--p-${component}-focus-ring-color`]: focusRingColor,
    [`--p-${component}-focus-ring-shadow`]: focusRingShadow
})

const createPrimeCompatibilityTokens = (
    semantics: ThemeSemantics,
    mode: AppThemeMode,
    formField: ReturnType<typeof createFormFieldTokens>,
    focusRingColor: string,
    focusRingShadow: string
): ColorTokenMap => {
    const surface = semantics.surfaceScale
    const dark = mode === 'dark'

    return {
        '--p-surface-0': semantics.surfaceScale[0],
        '--p-surface-50': semantics.surfaceScale[50],
        '--p-surface-100': semantics.surfaceScale[100],
        '--p-surface-200': semantics.surfaceScale[200],
        '--p-surface-300': semantics.surfaceScale[300],
        '--p-surface-400': semantics.surfaceScale[400],
        '--p-surface-500': semantics.surfaceScale[500],
        '--p-surface-600': semantics.surfaceScale[600],
        '--p-surface-700': semantics.surfaceScale[700],
        '--p-surface-800': semantics.surfaceScale[800],
        '--p-surface-900': semantics.surfaceScale[900],
        '--p-surface-950': semantics.surfaceScale[950],
        '--p-primary-color': semantics.primary,
        '--p-primary-hover-color': semantics.primaryHover,
        '--p-primary-active-color': semantics.primaryActive,
        '--p-primary-contrast-color': semantics.primaryContrast,
        '--p-highlight-background': semantics.highlightBackground,
        '--p-highlight-focus-background': semantics.highlightFocusBackground,
        '--p-highlight-color': semantics.textPrimary,
        '--p-highlight-focus-color': semantics.textPrimary,
        '--p-content-background': semantics.surfaceRaised,
        '--p-content-hover-background': semantics.surfaceHover,
        '--p-content-border-color': semantics.surfaceBorder,
        '--p-content-color': semantics.textPrimary,
        '--p-content-hover-color': semantics.textPrimary,
        '--p-text-color': semantics.textPrimary,
        '--p-text-hover-color': semantics.textPrimary,
        '--p-text-muted-color': semantics.textMuted,
        '--p-text-hover-muted-color': semantics.textPrimary,
        '--p-form-field-background': formField.background,
        '--p-form-field-disabled-background': formField.disabledBackground,
        '--p-form-field-filled-background': formField.filledBackground,
        '--p-form-field-filled-hover-background': formField.filledHoverBackground,
        '--p-form-field-filled-focus-background': formField.filledFocusBackground,
        '--p-form-field-border-color': formField.borderColor,
        '--p-form-field-hover-border-color': formField.hoverBorderColor,
        '--p-form-field-focus-border-color': formField.focusBorderColor,
        '--p-form-field-invalid-border-color': formField.invalidBorderColor,
        '--p-form-field-color': formField.color,
        '--p-form-field-disabled-color': formField.disabledColor,
        '--p-form-field-placeholder-color': formField.placeholderColor,
        '--p-form-field-icon-color': formField.iconColor,
        '--p-focus-ring-width': FOCUS_RING_WIDTH,
        '--p-focus-ring-style': FOCUS_RING_STYLE,
        '--p-focus-ring-color': focusRingColor,
        '--p-focus-ring-offset': FOCUS_RING_OFFSET,
        '--p-focus-ring-shadow': focusRingShadow,

        ...createPrimeFieldTokens('inputtext', formField, focusRingColor, focusRingShadow),
        ...createPrimeFieldTokens('textarea', formField, focusRingColor, focusRingShadow),
        ...createPrimeFieldTokens('select', formField, focusRingColor, focusRingShadow),
        '--p-select-dropdown-color': formField.iconColor,
        '--p-select-overlay-background': semantics.surfaceRaised,
        '--p-select-overlay-border-color': semantics.surfaceBorder,
        '--p-select-overlay-color': semantics.textPrimary,
        '--p-select-option-color': semantics.textPrimary,
        '--p-select-option-focus-color': semantics.textPrimary,
        '--p-select-option-focus-background': semantics.surfaceHover,
        '--p-select-option-selected-color': semantics.textPrimary,
        '--p-select-option-selected-background': semantics.highlightBackground,
        '--p-select-option-selected-focus-color': semantics.textPrimary,
        '--p-select-option-selected-focus-background': semantics.highlightFocusBackground,
        '--p-button-primary-background': semantics.primary,
        '--p-button-primary-hover-background': semantics.primaryHover,
        '--p-button-primary-active-background': semantics.primaryActive,
        '--p-button-primary-border-color': semantics.primary,
        '--p-button-primary-hover-border-color': semantics.primaryHover,
        '--p-button-primary-active-border-color': semantics.primaryActive,
        '--p-button-primary-color': semantics.primaryContrast,
        '--p-button-primary-hover-color': semantics.primaryContrast,
        '--p-button-primary-active-color': semantics.primaryContrast,
        '--p-button-primary-focus-ring-color': focusRingColor,
        '--p-button-text-primary-color': semantics.primary,
        '--p-button-text-primary-hover-background': semantics.highlightBackground,
        '--p-button-text-primary-active-background': semantics.highlightFocusBackground,
        '--p-toggleswitch-background': surface[dark ? 700 : 300],
        '--p-toggleswitch-hover-background': surface[dark ? 600 : 400],
        '--p-toggleswitch-disabled-background': dark ? surface[600] : formField.disabledBackground,
        '--p-toggleswitch-checked-background': semantics.primary,
        '--p-toggleswitch-checked-hover-background': semantics.primaryHover,
        '--p-toggleswitch-handle-background': surface[dark ? 400 : 0],
        '--p-toggleswitch-handle-hover-background': surface[dark ? 300 : 0],
        '--p-toggleswitch-handle-disabled-background': dark
            ? surface[900]
            : formField.disabledColor,
        '--p-toggleswitch-handle-checked-background': surface[dark ? 900 : 0],
        '--p-toggleswitch-handle-checked-hover-background': surface[dark ? 900 : 0],
        '--p-toggleswitch-focus-ring-color': focusRingColor,
        '--p-toggleswitch-focus-ring-shadow': focusRingShadow,
        '--p-checkbox-background': formField.background,
        '--p-checkbox-disabled-background': formField.disabledBackground,
        '--p-checkbox-checked-background': semantics.primary,
        '--p-checkbox-checked-hover-background': semantics.primaryHover,
        '--p-checkbox-border-color': formField.borderColor,
        '--p-checkbox-hover-border-color': formField.hoverBorderColor,
        '--p-checkbox-focus-border-color': formField.borderColor,
        '--p-checkbox-checked-border-color': semantics.primary,
        '--p-checkbox-checked-hover-border-color': semantics.primaryHover,
        '--p-checkbox-checked-focus-border-color': semantics.primary,
        '--p-checkbox-checked-disabled-border-color': formField.borderColor,
        '--p-checkbox-icon-checked-color': semantics.primaryContrast,
        '--p-checkbox-icon-checked-hover-color': semantics.primaryContrast,
        '--p-checkbox-focus-ring-color': focusRingColor,
        '--p-checkbox-focus-ring-shadow': focusRingShadow,
        '--p-slider-track-background': semantics.surfaceBorder,
        '--p-slider-range-background': semantics.primary,
        '--p-slider-handle-background': semantics.surfaceBorder,
        '--p-slider-handle-hover-background': semantics.surfaceBorder,
        '--p-slider-handle-content-background': surface[dark ? 950 : 0],
        '--p-slider-handle-content-hover-background': semantics.surfaceRaised,
        '--p-slider-handle-focus-ring-color': focusRingColor,
        '--p-slider-handle-focus-ring-shadow': focusRingShadow
    }
}

const createAppColorTokens = (colors: AppSkinColors, mode: AppThemeMode): ColorTokenMap => {
    const semantics = colors[mode]
    const formField = createFormFieldTokens(semantics)
    const focusRingColor = createFocusRingColor(semantics.primary)
    const focusRingShadow = createFocusRingShadow(semantics.primary)

    return {
        ...createPrimeCompatibilityTokens(
            semantics,
            mode,
            formField,
            focusRingColor,
            focusRingShadow
        ),
        '--hazelspam-color-accent': semantics.primary,
        '--hazelspam-color-accent-hover': semantics.primaryHover,
        '--hazelspam-color-accent-active': semantics.primaryActive,
        '--hazelspam-color-accent-contrast': semantics.primaryContrast,
        '--hazelspam-color-success': semantics.success,
        '--hazelspam-color-success-hover': semantics.successHover,
        '--hazelspam-color-success-active': semantics.successActive,
        '--hazelspam-color-danger': semantics.danger,
        '--hazelspam-color-danger-hover': semantics.dangerHover,
        '--hazelspam-color-danger-active': semantics.dangerActive,
        '--hazelspam-color-danger-foreground': semantics.dangerForeground ?? 'initial',
        '--hazelspam-color-success-foreground': semantics.successForeground ?? 'initial',
        '--hazelspam-color-field-bg': formField.background,
        '--hazelspam-color-field-disabled-bg': formField.disabledBackground,
        '--hazelspam-color-field-border': formField.borderColor,
        '--hazelspam-color-field-hover-border': formField.hoverBorderColor,
        '--hazelspam-color-field-focus-border': formField.focusBorderColor,
        '--hazelspam-color-field-text': formField.color,
        '--hazelspam-color-field-disabled-text': formField.disabledColor,
        '--hazelspam-color-field-placeholder': formField.placeholderColor,
        '--hazelspam-color-field-icon': formField.iconColor,
        '--hazelspam-focus-ring-width': FOCUS_RING_WIDTH,
        '--hazelspam-focus-ring-style': FOCUS_RING_STYLE,
        '--hazelspam-focus-ring-color': focusRingColor,
        '--hazelspam-focus-ring-offset': FOCUS_RING_OFFSET,
        '--hazelspam-focus-ring-shadow': focusRingShadow,
        '--hazelspam-color-tooltip-text': '#FFFFFF',
        '--hazelspam-color-text-primary': semantics.textPrimary,
        '--hazelspam-color-text-muted': semantics.textMuted,
        '--hazelspam-color-surface-border': semantics.surfaceBorder,
        '--hazelspam-color-badge-running': semantics.badgeRunning,
        '--hazelspam-color-badge-ready': semantics.badgeReady,
        '--hazelspam-color-badge-error': '#D03050',
        '--hazelspam-color-sort-btn-text': semantics.sortButtonText,
        '--hazelspam-color-inline-action-link': semantics.inlineActionHover,
        '--hazelspam-color-tooltip-bg': semantics.tooltipBackground,
        '--hazelspam-color-shell-bg': semantics.surfaceBase,
        '--hazelspam-color-shell-sider-bg': semantics.surfaceBase,
        '--hazelspam-color-shell-card-bg': semantics.surfaceRaised,
        '--hazelspam-color-shadow-outer': semantics.shadowOuter,
        '--hazelspam-color-shadow-inner': semantics.shadowInner,
        '--hazelspam-color-rail-bg': semantics.railBackground,
        '--hazelspam-color-brand': semantics.brand,
        '--hazelspam-color-brand-border': semantics.brandBorder,
        '--hazelspam-color-brand-icon': semantics.brandIcon,
        '--hazelspam-color-warning': semantics.warning,
        '--hazelspam-color-sort-btn-bg': semantics.primary,
        '--hazelspam-color-sort-btn-hover-bg': semantics.primaryHover,
        '--hazelspam-color-scroll-hint': semantics.scrollHint,
        '--hazelspam-color-inline-action-muted': semantics.textMuted,
        '--hazelspam-color-inline-action-hover': semantics.inlineActionHover,
        '--hazelspam-color-inline-action-hover-bg': semantics.inlineActionHoverBackground,
        '--hazelspam-color-help-warn': semantics.helpWarn
    }
}

export const APP_COLOR_TOKENS: Record<AppThemeMode, ColorTokenMap> = {
    light: createAppColorTokens(DEFAULT_SKIN.colors, 'light'),
    dark: createAppColorTokens(DEFAULT_SKIN.colors, 'dark')
}

export const applyAppColorTokens = (skin: AppSkin, mode: AppThemeMode) => {
    if (typeof document === 'undefined') return

    const tokens = createAppColorTokens(skin.colors, mode)
    for (const [level, color] of Object.entries(skin.primaryScale)) {
        tokens[`--p-primary-${level}`] = color
    }
    const tokenRules = Object.entries(tokens)
        .map(([name, value]) => `${name}: ${value};`)
        .join('\n    ')

    let styleElement = document.getElementById(APP_COLOR_STYLE_ID) as HTMLStyleElement | null
    if (!styleElement) {
        styleElement = document.createElement('style')
        styleElement.id = APP_COLOR_STYLE_ID
        document.head.appendChild(styleElement)
    }

    styleElement.textContent = `${APP_COLOR_SCOPE_SELECTOR} {\n    ${tokenRules}\n}`
}
