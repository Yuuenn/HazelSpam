import { beforeEach, describe, expect, it, vi } from 'vitest'

const { biliStoreState, moduleStoreState } = vi.hoisted(() => ({
    biliStoreState: {
        current: null as { cookies: { bili_jct: string } | null } | null
    },
    moduleStoreState: {
        current: { moduleConfig: {} }
    }
}))

vi.mock('@/stores/useBiliStore', () => ({
    useBiliStore: () => biliStoreState.current
}))

vi.mock('@/stores/useModuleStore', () => ({
    useModuleStore: () => moduleStoreState.current
}))

import CookiesModule from '@/modules/default/cookies'

describe('CookiesModule', () => {
    beforeEach(() => {
        biliStoreState.current = { cookies: null }
    })

    it('degrades to a logged-out state when the csrf cookie is unavailable', async () => {
        vi.stubGlobal('document', { cookie: '' })

        await expect(new CookiesModule('CookiesTest').run()).resolves.toBeUndefined()

        expect(biliStoreState.current?.cookies).toBeNull()
    })

    it('stores the csrf cookie when it is available', async () => {
        vi.stubGlobal('document', { cookie: 'other=value; bili_jct=test-token' })

        await new CookiesModule('CookiesTest').run()

        expect(biliStoreState.current?.cookies).toEqual({ bili_jct: 'test-token' })
    })
})
