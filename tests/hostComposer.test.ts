import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_DANMAKU_LENGTH_LIMIT } from '@/utils/danmakuLength'
import {
    HostComposerAdapter,
    type HostChatControlPanelVm,
    type HostComposerContext
} from '@/utils/dom/hostComposer'

const createPanel = (): HostChatControlPanelVm => ({
    atUserName: '@测试用户',
    tempAtUserName: '@测试用户',
    atUid: 42,
    atReplyDmId: 'reply-id',
    atIsMystery: true,
    chatInput: ''
})

const createContainer = (counterText?: string): ParentNode =>
    ({
        querySelector: () => (counterText ? { textContent: counterText } : null),
        querySelectorAll: () => []
    }) as unknown as ParentNode

describe('HostComposerAdapter', () => {
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('preserves or clears stale reply state according to adapter policy', () => {
        const textarea = { value: '普通文本' } as HTMLTextAreaElement
        const preservingPanel = createPanel()
        const clearingPanel = createPanel()
        clearingPanel.clearAtInfo = vi.fn()

        const preserved = new HostComposerAdapter().readDraft(preservingPanel, textarea)
        const cleared = new HostComposerAdapter({
            clearStaleReplyWhenPrefixMissing: true
        }).readDraft(clearingPanel, textarea)

        expect(preserved).toMatchObject({
            bodyText: '普通文本',
            replyMid: 42,
            replyUname: '测试用户'
        })
        expect(cleared).toEqual({
            bodyText: '普通文本',
            replyMid: 0,
            replyAttr: 0,
            replyUname: '',
            replayDmid: ''
        })
        expect(clearingPanel.clearAtInfo).toHaveBeenCalledOnce()
    })

    it('requires a native panel unless fallback capability is enabled', () => {
        const textarea = { value: '', maxLength: 80, closest: () => null }
        const container = {
            querySelector: (selector: string) =>
                selector === 'textarea.chat-input' ? textarea : null,
            querySelectorAll: () => []
        }
        const panelElement = { __vue__: undefined, closest: () => container }
        const documentMock = {
            body: container,
            querySelector: (selector: string) => {
                if (selector === '.chat-control-panel') return panelElement
                if (selector === '.chat-input-ctnr') return container
                return null
            },
            querySelectorAll: () => []
        }
        vi.stubGlobal('document', documentMock)

        expect(new HostComposerAdapter().getContext()).toBeNull()
        expect(
            new HostComposerAdapter({ allowFallbackPanel: true }).getContext()
        ).toMatchObject({
            isNativePanel: false,
            textarea,
            container
        })
    })

    it('resolves length limits from host counter, textarea, store, then default', () => {
        const adapter = new HostComposerAdapter()
        const textarea = {
            maxLength: 40,
            closest: () => null
        } as unknown as HTMLTextAreaElement

        expect(adapter.resolveLengthLimit(textarea, 100, createContainer('12 / 80'))).toBe(80)
        expect(adapter.resolveLengthLimit(textarea, 100, null)).toBe(40)

        textarea.maxLength = -1
        expect(adapter.resolveLengthLimit(textarea, 100, null)).toBe(100)
        expect(adapter.resolveLengthLimit(textarea, null, null)).toBe(
            DEFAULT_DANMAKU_LENGTH_LIMIT
        )
    })

    it('writes structured reply state and dispatches native input events', () => {
        class FakeTextArea {
            value = ''
            maxLength = 80
            dispatchEvent = vi.fn()
            closest = () => null
        }

        vi.stubGlobal('window', { HTMLTextAreaElement: FakeTextArea })
        const textarea = new FakeTextArea() as unknown as HTMLTextAreaElement
        const panel = createPanel()
        const context: HostComposerContext = {
            panel,
            isNativePanel: true,
            textarea,
            sendControl: null,
            container: createContainer() as HTMLElement
        }

        const result = new HostComposerAdapter().writeDraft(
            context,
            {
                bodyText: '回复内容',
                replyMid: 99,
                replyAttr: 0,
                replyUname: '新用户',
                replayDmid: 'new-reply-id'
            },
            80
        )

        expect(result).toMatchObject({ success: true, text: '@新用户 回复内容' })
        expect(textarea.value).toBe('@新用户 回复内容')
        expect(panel).toMatchObject({
            atUserName: '@新用户',
            tempAtUserName: '@新用户',
            atUid: 99,
            atReplyDmId: 'new-reply-id',
            atIsMystery: false
        })
        expect(textarea.dispatchEvent).toHaveBeenCalledTimes(2)
    })
})
