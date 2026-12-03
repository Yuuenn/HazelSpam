import { effectScope, nextTick, reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useHostThemeSync } from '@/composables/useHostThemeSync'
import { applyAppColorTokens } from '@/theme/colorTokens'
import { sanitizeUiConfig } from '@/utils/storage/schema'

vi.mock('@/theme/colorTokens', () => ({ applyAppColorTokens: vi.fn() }))

const installHostPage = (initialHref: string | null, initialLabStyle: string | null) => {
    let href = initialHref
    let labStyle = initialLabStyle
    let notify: () => void = () => undefined
    const cssMap = { getAttribute: vi.fn(() => href) }
    const documentElement = { getAttribute: vi.fn(() => labStyle) }
    const head = {}
    const observe = vi.fn()
    const disconnect = vi.fn()
    const matchMedia = vi.fn(() => ({ matches: true }))
    const themeApi = { getTheme: vi.fn(() => 'dark'), changeTheme: vi.fn() }

    vi.stubGlobal('document', {
        documentElement,
        head,
        getElementById: vi.fn(() => (href === null ? null : cssMap))
    })
    vi.stubGlobal('window', { matchMedia, bililiveThemeV2: themeApi })
    vi.stubGlobal(
        'MutationObserver',
        class {
            constructor(callback: () => void) {
                notify = callback
            }
            observe = observe
            disconnect = disconnect
        }
    )

    return {
        documentElement,
        head,
        observe,
        disconnect,
        matchMedia,
        themeApi,
        render(nextHref: string | null, nextLabStyle: string | null) {
            href = nextHref
            labStyle = nextLabStyle
            notify()
        }
    }
}

afterEach(() => vi.unstubAllGlobals())

describe('useHostThemeSync', () => {
    it('follows rendered host styles in both directions without using browser or host controls', async () => {
        const host = installHostPage('//s1.hdslb.com/laputa-css/light.css', 'dark')
        const uiConfig = reactive(sanitizeUiConfig({ syncHostThemeWithBrowser: true }))
        const scope = effectScope()
        const sync = scope.run(() => useHostThemeSync(uiConfig))!

        try {
            expect(uiConfig.theme).toBe('light')
            expect(applyAppColorTokens).toHaveBeenLastCalledWith('light')
            expect(host.observe).toHaveBeenCalledWith(host.documentElement, {
                attributeFilter: ['lab-style']
            })
            expect(host.observe).toHaveBeenCalledWith(host.head, {
                childList: true,
                subtree: true,
                attributeFilter: ['href', 'id']
            })

            host.render('//s1.hdslb.com/laputa-css/dark.css?v=2', 'dark')
            await nextTick()
            expect(uiConfig.theme).toBe('dark')
            expect(sync.hostTheme.value).toBe('dark')
            expect(applyAppColorTokens).toHaveBeenLastCalledWith('dark')

            host.render('//s1.hdslb.com/laputa-css/light.css', '')
            await nextTick()
            expect(uiConfig.theme).toBe('light')
            expect(host.matchMedia).not.toHaveBeenCalled()
            expect(host.themeApi.changeTheme).not.toHaveBeenCalled()
        } finally {
            scope.stop()
        }
        expect(host.disconnect).toHaveBeenCalledTimes(1)
    })

    it('keeps a manual panel theme until the user switches back to following the room', async () => {
        const host = installHostPage('light.css', '')
        const uiConfig = reactive(sanitizeUiConfig({ followBiliTheme: false, theme: 'dark' }))
        const scope = effectScope()
        scope.run(() => useHostThemeSync(uiConfig))

        try {
            expect(uiConfig.theme).toBe('dark')
            host.render('dark.css', 'dark')
            await nextTick()
            host.render('light.css', '')
            await nextTick()
            expect(uiConfig.theme).toBe('dark')

            uiConfig.followBiliTheme = true
            await nextTick()
            expect(uiConfig.theme).toBe('light')
        } finally {
            scope.stop()
        }
    })

    it('uses lab-style without a theme link and preserves the panel theme if the host is unknown', async () => {
        const host = installHostPage(null, null)
        const uiConfig = reactive(sanitizeUiConfig({ theme: 'dark' }))
        const scope = effectScope()
        scope.run(() => useHostThemeSync(uiConfig))

        try {
            expect(uiConfig.theme).toBe('dark')
            host.render(null, 'mirror')
            await nextTick()
            expect(uiConfig.theme).toBe('light')
            host.render(null, 'mirror,dark')
            await nextTick()
            expect(uiConfig.theme).toBe('dark')
        } finally {
            scope.stop()
        }
    })
})
