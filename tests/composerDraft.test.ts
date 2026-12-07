import { describe, expect, it } from 'vitest'
import {
    mergeDraftForAppend,
    renderComposerDraft,
    smartJoinText,
    type ComposerDraft
} from '@/utils/danmaku/composerDraft'
import { buildCrybabyDraftCycle } from '@/utils/danmaku/crybabyCycle'

const createDraft = (bodyText: string, overrides: Partial<ComposerDraft> = {}): ComposerDraft => ({
    bodyText,
    replyMid: 0,
    replyAttr: 0,
    replyUname: '',
    replayDmid: '',
    ...overrides
})

describe('composer draft helpers', () => {
    it('keeps natural spacing while appending text', () => {
        expect(smartJoinText('hello', 'world')).toBe('hello world')
        expect(smartJoinText('你好，', '世界')).toBe('你好，世界')
    })

    it('renders and merges structured replies consistently', () => {
        const reply = createDraft('测试', { replyMid: 1, replyUname: '用户' })

        expect(renderComposerDraft(reply)).toBe('@用户 测试')
        expect(mergeDraftForAppend(createDraft('前文'), reply).bodyText).toBe('前文 @用户 测试')
    })

    it('creates a bounded crybaby cycle without mutating bracketed emoticons', () => {
        const cycle = buildCrybabyDraftCycle(createDraft('[doge] 测试'), 80)

        expect(cycle.length).toBeGreaterThan(1)
        expect(cycle.every((draft) => draft.bodyText.startsWith('[doge]'))).toBe(true)
        expect(new Set(cycle.map((draft) => draft.bodyText)).size).toBe(cycle.length)
    })
})
