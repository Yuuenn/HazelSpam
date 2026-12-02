import { reactive } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sanitizeModuleConfig } from '@/utils/storage/schema'

const { moduleStoreState, biliStoreState } = vi.hoisted(() => ({
    moduleStoreState: {
        current: null as {
            moduleConfig: ReturnType<typeof sanitizeModuleConfig>
        } | null
    },
    biliStoreState: {
        current: null as {
            emotionData: Array<{
                pkg_id: number
                pkg_name: string
                pkg_type: number
                pkg_descript: string
                current_cover: string
                emoticons: Array<{
                    emoticon_id: number
                    emoticon_unique: string
                    emoji: string
                    descript: string
                    url: string
                    perm: number
                }>
            }>
            roomAnchorName: string
        } | null
    }
}))

vi.mock('@/stores/useModuleStore', () => ({
    useModuleStore: () => moduleStoreState.current
}))

vi.mock('@/stores/useBiliStore', () => ({
    useBiliStore: () => biliStoreState.current
}))

import { useEmotionPackages } from '@/composables/useEmotionPackages'

const createEmotionPackage = (pkgId: number, pkgName: string, emotionUnique: string) => ({
    pkg_id: pkgId,
    pkg_name: pkgName,
    pkg_type: 1,
    pkg_descript: '',
    current_cover: `https://example.com/${pkgId}.png`,
    emoticons: [
        {
            emoticon_id: pkgId,
            emoticon_unique: emotionUnique,
            emoji: `[${emotionUnique}]`,
            descript: emotionUnique,
            url: `https://example.com/${emotionUnique}.png`,
            perm: 1
        }
    ]
})

describe('useEmotionPackages', () => {
    beforeEach(() => {
        moduleStoreState.current = reactive({
            moduleConfig: sanitizeModuleConfig({})
        })

        biliStoreState.current = reactive({
            emotionData: [
                createEmotionPackage(100, '测试表情包 A', 'emotion-a'),
                createEmotionPackage(200, '测试表情包 B', 'emotion-b')
            ],
            roomAnchorName: ''
        })
    })

    it('preserves the stored selected package when the package still exists', () => {
        const moduleStoreMock = moduleStoreState.current!

        moduleStoreMock.moduleConfig.emotionSpam.selectedPackageId = 100
        moduleStoreMock.moduleConfig.emotionSpam.msg = ['emotion-a']

        const { selectedPackageKey, selectedEmotionCount, hasSelectedInCurrentPackage } =
            useEmotionPackages()

        expect(moduleStoreMock.moduleConfig.emotionSpam.selectedPackageId).toBe(100)
        expect(selectedPackageKey.value).toContain('100:1:测试表情包 A')
        expect(selectedEmotionCount.value).toBe(1)
        expect(hasSelectedInCurrentPackage.value).toBe(true)
    })

    it('falls back to the first package only when the stored package is missing', () => {
        const moduleStoreMock = moduleStoreState.current!

        moduleStoreMock.moduleConfig.emotionSpam.selectedPackageId = 999

        const { selectedPackageKey } = useEmotionPackages()

        expect(moduleStoreMock.moduleConfig.emotionSpam.selectedPackageId).toBe(200)
        expect(selectedPackageKey.value).toContain('200:1:测试表情包 B')
    })

    it('keeps packages with the same Bilibili package id independently selectable', () => {
        const moduleStoreMock = moduleStoreState.current!
        biliStoreState.current!.emotionData = [
            createEmotionPackage(1, '通用表情', 'general-emotion'),
            createEmotionPackage(1, '装扮表情', 'dress-emotion')
        ]
        moduleStoreMock.moduleConfig.emotionSpam.selectedPackageId = 1
        moduleStoreMock.moduleConfig.emotionSpam.msg = ['general-emotion']

        const { packageCards, selectedPackageKey, selectedPackagePanel, handleSelectPackage } =
            useEmotionPackages()

        expect(packageCards.value).toHaveLength(2)
        expect(new Set(packageCards.value.map((item) => item.id)).size).toBe(2)
        expect(packageCards.value.filter((item) => item.isCurrent)).toHaveLength(1)
        expect(packageCards.value.find((item) => item.name === '通用表情')?.selectedCount).toBe(1)
        expect(packageCards.value.find((item) => item.name === '装扮表情')?.selectedCount).toBe(0)

        const dressPackage = packageCards.value.find((item) => item.name === '装扮表情')!
        handleSelectPackage(dressPackage.id)

        expect(selectedPackageKey.value).toBe(dressPackage.id)
        expect(selectedPackagePanel.value?.emotionItems[0].unique).toBe('dress-emotion')
        expect(packageCards.value.filter((item) => item.isCurrent)).toHaveLength(1)
    })
})
