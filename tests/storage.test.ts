import { beforeEach, describe, expect, it, vi } from 'vitest'

const { gmDeleteValueMock, gmGetValueMock, gmSetValueMock } = vi.hoisted(() => ({
    gmDeleteValueMock: vi.fn(),
    gmGetValueMock: vi.fn(),
    gmSetValueMock: vi.fn()
}))

vi.mock('$', () => ({
    GM_deleteValue: gmDeleteValueMock,
    GM_getValue: gmGetValueMock,
    GM_setValue: gmSetValueMock
}))

describe('Storage', () => {
    beforeEach(() => {
        gmDeleteValueMock.mockReset()
        gmGetValueMock.mockReset()
        gmSetValueMock.mockReset()
    })

    it('clears all HazelSpam GM storage keys', async () => {
        const { default: Storage } = await import('@/utils/storage')

        Storage.clearAll()

        expect(gmDeleteValueMock).toHaveBeenNthCalledWith(1, 'ui')
        expect(gmDeleteValueMock).toHaveBeenNthCalledWith(2, 'modules')
        expect(gmDeleteValueMock).toHaveBeenCalledTimes(2)
    })

    it('persists the selected color scheme and restores the default for existing settings', async () => {
        const { default: Storage } = await import('@/utils/storage')
        gmGetValueMock.mockReturnValue({ theme: 'dark' })
        const oldConfig = Storage.getUiConfig()
        expect(oldConfig.skinId).toBe('jellora')

        Storage.setUiConfig({ ...oldConfig, skinId: 'melovely' })
        const savedConfig = gmSetValueMock.mock.calls.at(-1)?.[1]
        expect(savedConfig).toMatchObject({ skinId: 'melovely', theme: 'dark' })
        gmGetValueMock.mockReturnValue(savedConfig)
        expect(Storage.getUiConfig().skinId).toBe('melovely')
    })
})
