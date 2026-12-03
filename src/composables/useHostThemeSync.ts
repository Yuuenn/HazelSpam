import { onScopeDispose, shallowRef, watch, watchEffect } from 'vue'
import { applyAppColorTokens } from '@/theme/colorTokens'
import type { UiConfig } from '@/types'

const resolveHostTheme = (): UiConfig['theme'] | null => {
    const cssMapHref = document.getElementById('__css-map__')?.getAttribute('href') ?? ''
    const cssTheme = cssMapHref.match(/(?:^|\/)(dark|light)\.css(?:[?#]|$)/)?.[1]
    if (cssTheme === 'dark' || cssTheme === 'light') return cssTheme

    const labStyle = document.documentElement.getAttribute('lab-style')
    if (labStyle === null) return null
    return labStyle.split(',').some((option) => option.trim() === 'dark') ? 'dark' : 'light'
}

export const useHostThemeSync = (uiConfig: UiConfig) => {
    const hostTheme = shallowRef(resolveHostTheme())

    const syncThemeFromHost = () => {
        hostTheme.value = resolveHostTheme()
    }

    const observer = new MutationObserver(syncThemeFromHost)
    observer.observe(document.documentElement, { attributeFilter: ['lab-style'] })
    observer.observe(document.head, {
        childList: true,
        subtree: true,
        attributeFilter: ['href', 'id']
    })
    onScopeDispose(() => observer.disconnect())

    watchEffect(() => {
        const theme = hostTheme.value
        if (uiConfig.followBiliTheme && theme && uiConfig.theme !== theme) {
            uiConfig.theme = theme
        }
    })
    watch(
        () => uiConfig.theme,
        (theme) => applyAppColorTokens(theme),
        { immediate: true }
    )

    return { hostTheme, syncThemeFromHost }
}
