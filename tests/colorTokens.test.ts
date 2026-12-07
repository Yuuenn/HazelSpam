import { describe, expect, it, vi } from 'vitest'
import { APP_COLOR_STYLE_ID } from '@/constants/brand'
import { APP_COLOR_TOKENS, applyAppColorTokens } from '@/theme/colorTokens'
import { BUILTIN_SKINS, DEFAULT_SKIN } from '@/theme/builtinSkins'

const REQUIRED_TOKEN_KEYS = [
    '--hazelspam-color-accent-hover',
    '--hazelspam-color-accent-active',
    '--hazelspam-color-accent-contrast',
    '--hazelspam-color-field-bg',
    '--hazelspam-color-field-border',
    '--hazelspam-color-field-focus-border',
    '--hazelspam-color-field-placeholder',
    '--hazelspam-focus-ring-color',
    '--hazelspam-focus-ring-shadow',
    '--hazelspam-color-scroll-hint',
    '--hazelspam-color-shell-card-bg',
    '--hazelspam-color-text-primary',
    '--hazelspam-color-success',
    '--hazelspam-color-danger',
    '--hazelspam-color-brand',
    '--p-primary-color',
    '--p-primary-hover-color',
    '--p-content-background',
    '--p-content-border-color',
    '--p-text-color',
    '--p-text-muted-color',
    '--p-form-field-background',
    '--p-form-field-border-color',
    '--p-focus-ring-color',
    '--p-focus-ring-shadow'
] as const

describe('APP_COLOR_TOKENS', () => {
    it('为浅色与深色都提供关键兼容 token', () => {
        for (const theme of ['light', 'dark'] as const) {
            const tokens = APP_COLOR_TOKENS[theme]
            for (const key of REQUIRED_TOKEN_KEYS) {
                expect(tokens[key]).toBeTruthy()
            }
        }
    })

    it('保持默认皮肤与 Prime 关键 token 映射一致', () => {
        for (const theme of ['light', 'dark'] as const) {
            const tokens = APP_COLOR_TOKENS[theme]

            expect(tokens['--hazelspam-color-accent']).toBe(tokens['--p-primary-color'])
            expect(tokens['--hazelspam-color-accent-hover']).toBe(tokens['--p-primary-hover-color'])
            expect(tokens['--hazelspam-color-accent-active']).toBe(
                tokens['--p-primary-active-color']
            )
            expect(tokens['--hazelspam-color-accent-contrast']).toBe(
                tokens['--p-primary-contrast-color']
            )
            expect(tokens['--hazelspam-color-field-bg']).toBe(tokens['--p-form-field-background'])
            expect(tokens['--hazelspam-color-field-border']).toBe(
                tokens['--p-form-field-border-color']
            )
            expect(tokens['--hazelspam-color-field-focus-border']).toBe(
                tokens['--p-form-field-focus-border-color']
            )
            expect(tokens['--hazelspam-color-field-placeholder']).toBe(
                tokens['--p-form-field-placeholder-color']
            )
            expect(tokens['--hazelspam-focus-ring-color']).toBe(tokens['--p-focus-ring-color'])
            expect(tokens['--hazelspam-focus-ring-shadow']).toBe(tokens['--p-focus-ring-shadow'])
            expect(tokens['--p-content-background']).toBe(tokens['--hazelspam-color-shell-card-bg'])
            expect(tokens['--p-text-color']).toBe(tokens['--hazelspam-color-text-primary'])
        }
    })

    it('在浅色模式下保持品牌边框与图标颜色一致', () => {
        const lightTokens = APP_COLOR_TOKENS.light

        expect(lightTokens['--hazelspam-color-brand-border']).toBe(
            lightTokens['--hazelspam-color-brand-icon']
        )
    })

    it('为危险与成功语义提供完整色阶', () => {
        for (const theme of ['light', 'dark'] as const) {
            const tokens = APP_COLOR_TOKENS[theme]

            expect(tokens['--hazelspam-color-danger']).toBeTruthy()
            expect(tokens['--hazelspam-color-danger-hover']).toBeTruthy()
            expect(tokens['--hazelspam-color-danger-active']).toBeTruthy()
            expect(tokens['--hazelspam-color-success']).toBeTruthy()
            expect(tokens['--hazelspam-color-success-hover']).toBeTruthy()
            expect(tokens['--hazelspam-color-success-active']).toBeTruthy()
        }
    })
})

it('以小写 ID 注册内置皮肤，并保留双语名称与双色预览', () => {
    expect(DEFAULT_SKIN).toBe(BUILTIN_SKINS.jellora)
    expect(BUILTIN_SKINS).toMatchObject({
        jellora: {
            id: 'jellora',
            nameEn: 'Jellora',
            nameZh: '青冻满樱',
            previewColors: { light: '#3EA88A', dark: '#57C7A2' }
        },
        melovely: {
            id: 'melovely',
            nameEn: 'Melovely',
            nameZh: '蜜瓜甜恋',
            previewColors: { light: '#4E6B55', dark: '#C9DDBD' }
        }
    })
})

it('applies a supplied skin in either mode to the panel and its floating surfaces', () => {
    const style = { id: '', textContent: '' }
    const appendChild = vi.fn()
    vi.stubGlobal('document', {
        head: { appendChild },
        getElementById: (id: string) => (style.id === id ? style : null),
        createElement: () => style
    })

    try {
        applyAppColorTokens(BUILTIN_SKINS.melovely, 'light')
        expect(style.id).toBe(APP_COLOR_STYLE_ID)
        expect(style.textContent).toContain('.hazelspam-dialog')
        expect(style.textContent).toContain('.hazelspam-toast')
        expect(style.textContent).toContain('.hazelspam-tooltip')
        expect(style.textContent).toContain('.hazelspam-select-overlay')
        expect(style.textContent).toContain('--hazelspam-color-accent: #4E6B55;')
        expect(style.textContent).toContain('--p-primary-color: #4E6B55;')
        expect(style.textContent).toContain('--p-primary-50: #F1F8E6;')
        expect(style.textContent).toContain('--p-textarea-hover-border-color: #405C47;')
        expect(style.textContent).toContain('--p-select-hover-border-color: #405C47;')
        expect(style.textContent).toContain('--p-select-overlay-background: #F8F9F6;')
        expect(style.textContent).toContain('--p-select-option-selected-background: #E3EDDF;')
        expect(style.textContent).toContain('--p-button-primary-hover-background: #405C47;')
        expect(style.textContent).toContain('--p-toggleswitch-checked-background: #4E6B55;')

        applyAppColorTokens(BUILTIN_SKINS.melovely, 'dark')
        expect(style.textContent).toContain('--hazelspam-color-accent: #C9DDBD;')
        expect(style.textContent).toContain('--p-primary-contrast-color: #233127;')
        expect(style.textContent).toContain('--p-inputtext-hover-border-color: #B5CDA9;')
        expect(style.textContent).toContain('--p-select-hover-border-color: #B5CDA9;')
        expect(style.textContent).toContain('--p-select-overlay-background: #303531;')
        expect(style.textContent).toContain(
            '--p-textarea-focus-ring-shadow: 0 0 0 3px color-mix(in srgb, #C9DDBD 18%, transparent);'
        )
        expect(style.textContent).toContain('--p-button-primary-active-background: #A4BE99;')
        expect(style.textContent).toContain('--p-checkbox-icon-checked-color: #233127;')
        expect(style.textContent).toContain('--hazelspam-color-danger: #D83B44;')
        expect(style.textContent).toContain('--hazelspam-color-danger-foreground: #F29AA7;')
        expect(style.textContent).toContain('--hazelspam-color-success-foreground: #95C6A5;')

        applyAppColorTokens(DEFAULT_SKIN, 'dark')
        expect(style.textContent).toContain('--hazelspam-color-accent: #57C7A2;')
        expect(style.textContent).toContain('--p-button-primary-background: #57C7A2;')
        expect(style.textContent).toContain('--p-primary-50: #EDF7F3;')
        expect(style.textContent).not.toContain('#F29AA7')
        expect(appendChild).toHaveBeenCalledTimes(1)
        expect(APP_COLOR_TOKENS.dark['--hazelspam-color-accent']).toBe(
            DEFAULT_SKIN.colors.dark.primary
        )
    } finally {
        vi.unstubAllGlobals()
    }
})
