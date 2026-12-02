import mitt from 'mitt'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sanitizeModuleConfig } from '@/utils/storage/schema'

const {
    sendMsgMock,
    sendEmotionMock,
    notificationSuccessMock,
    notificationErrorMock,
    notificationInfoMock,
    messageErrorMock,
    messageWarningMock,
    messageInfoMock,
    clipboardWriteTextMock,
    moduleStoreState,
    biliStoreState
} = vi.hoisted(() => ({
    sendMsgMock: vi.fn(),
    sendEmotionMock: vi.fn(),
    notificationSuccessMock: vi.fn(),
    notificationErrorMock: vi.fn(),
    notificationInfoMock: vi.fn(),
    messageErrorMock: vi.fn(),
    messageWarningMock: vi.fn(),
    messageInfoMock: vi.fn(),
    clipboardWriteTextMock: vi.fn(),
    moduleStoreState: {
        current: null as {
            moduleConfig: ReturnType<typeof sanitizeModuleConfig>
            emitter: ReturnType<typeof mitt>
        } | null
    },
    biliStoreState: {
        current: null as {
            bilibiliLive: { ROOMID: number } | null
            emotionData: unknown[]
        } | null
    }
}))

vi.mock('@/stores/useModuleStore', () => ({
    useModuleStore: () => moduleStoreState.current
}))

vi.mock('@/stores/useBiliStore', () => ({
    useBiliStore: () => biliStoreState.current
}))

vi.mock('@/utils/bili', () => ({
    BILIAPI: {
        sendMsg: sendMsgMock,
        sendEmotion: sendEmotionMock
    }
}))

vi.mock('@/utils/dom', () => ({
    dq: vi.fn(() => null)
}))

vi.mock('@/utils/ui', () => ({
    useDiscreteAPI: () => ({
        notification: {
            success: notificationSuccessMock,
            error: notificationErrorMock,
            info: notificationInfoMock
        },
        message: {
            error: messageErrorMock,
            warn: messageWarningMock,
            info: messageInfoMock
        }
    })
}))

import DanmakuActionsModule from '@/modules/settings/danmaku/danmakuActionsModule'

interface DanmakuActionPayload {
    displayContent: string
    sendContent: string
    replyMid: number
    replyAttr: number
    replyUname: string
    replayDmid: string
}

interface EmotionDanmakuPayload {
    displayContent: string
    sendContent: string
    sendAsText: boolean
}

interface DanmakuActionsModuleTestAccess {
    createDanmakuActionPayload(node: DanmakuNodeMock): DanmakuActionPayload | null
    createCrybabyDraft(
        draft: {
            bodyText: string
            replyMid: number
            replyAttr: number
            replyUname: string
            replayDmid: string
        },
        textarea: { maxLength: number }
    ): {
        bodyText: string
        replyMid: number
        replyAttr: number
        replyUname: string
        replayDmid: string
    } | null
    copyPayloadToClipboardAndComposer(payload: DanmakuActionPayload): Promise<void>
    repeatFromComposerToolbar(): Promise<void>
    handleNativeComposerActionMouseDownCapture(event: Event): void
    dmCopy(msg: string): Promise<void>
    dmRepeat(sourceNode: HTMLElement | null, payload: DanmakuActionPayload): Promise<void>
    createEmotionDanmakuPayload(node: EmotionDanmakuNodeMock): EmotionDanmakuPayload | null
    dmRepeatEmotion(payload: EmotionDanmakuPayload): Promise<void>
}

interface EmotionDanmakuNodeMock {
    classList: {
        contains: (className: string) => boolean
    }
    dataset: {
        danmaku?: string
        image?: string
    }
}

interface DanmakuMentionElementMock {
    dataset: {
        uid: string
        uname: string
        mystery?: string
    }
    textContent: string
}

interface DanmakuMessageElementMock {
    textContent: string
    dataset?: {
        danmaku?: string
        replymid?: string
        replyMid?: string
        id_str?: string
        idStr?: string
    }
    querySelector: (selector: string) => DanmakuMentionElementMock | null
}

interface DanmakuNodeMock {
    dataset: {
        danmaku?: string
        replymid?: string
        replyMid?: string
        uname?: string
        mystery?: string
        id_str?: string
        idStr?: string
    }
    querySelector: (selector: string) => DanmakuMessageElementMock | null
}

const flushMicrotasks = async () => {
    await Promise.resolve()
    await Promise.resolve()
}

const createAtDanmakuItem = (): DanmakuNodeMock => {
    const mentionElement: DanmakuMentionElementMock = {
        dataset: {
            uid: '12806130',
            uname: '大有人在',
            mystery: 'false'
        },
        textContent: '@大有人在'
    }

    const messageElement: DanmakuMessageElementMock = {
        textContent: '@大有人在  测试',
        querySelector: vi.fn(() => mentionElement)
    }

    return {
        dataset: {
            danmaku: ' 测试',
            replymid: '12806130',
            uname: '遊园',
            mystery: 'false',
            id_str: '10b70e1bebfa62af5d49eb500a69c6232288'
        },
        querySelector: vi.fn((selector: string) =>
            selector === '.danmaku-item-right' ? messageElement : null
        )
    }
}

const createAtDanmakuItemWithMessageDataset = (): DanmakuNodeMock => {
    const mentionElement: DanmakuMentionElementMock = {
        dataset: {
            uid: '12806130',
            uname: '大有人在',
            mystery: 'false'
        },
        textContent: '@大有人在'
    }

    const messageElement: DanmakuMessageElementMock = {
        textContent: '@大有人在  测试',
        dataset: {
            danmaku: ' 测试',
            replymid: '12806130',
            id_str: '10b70e1bebfa62af5d49eb500a69c6232288'
        },
        querySelector: vi.fn(() => mentionElement)
    }

    return {
        dataset: {
            danmaku: '',
            replymid: '0',
            uname: '遊园',
            mystery: 'false'
        },
        querySelector: vi.fn((selector: string) =>
            selector === '.danmaku-item-right' ? messageElement : null
        )
    }
}

const createAtOnlyDanmakuItem = (): DanmakuNodeMock => {
    const mentionElement: DanmakuMentionElementMock = {
        dataset: {
            uid: '12806130',
            uname: '大有人在',
            mystery: 'false'
        },
        textContent: '@大有人在'
    }

    const messageElement: DanmakuMessageElementMock = {
        textContent: '@大有人在',
        querySelector: vi.fn(() => mentionElement)
    }

    return {
        dataset: {
            danmaku: ' ',
            replymid: '12806130',
            uname: '遊园',
            mystery: 'false',
            id_str: '10b70e1bebfa62af5d49eb500a69c6232288'
        },
        querySelector: vi.fn((selector: string) =>
            selector === '.danmaku-item-right' ? messageElement : null
        )
    }
}

type ComposerHarness = {
    textarea: MockTextarea
    panelVm: {
        atUserName: string
        tempAtUserName: string
        atUid: number
        atReplyDmId: string
        atIsMystery: boolean
        chatInput: string
        clearAtInfo: () => void
    }
    sendButton: {
        disabled: boolean
        textContent: string
        click: ReturnType<typeof vi.fn>
    }
    submittedValue: { current: string }
}

class MockTextarea {
    private internalValue = ''
    maxLength = -1
    focus = vi.fn()
    setSelectionRange = vi.fn()
    dispatchEvent = vi.fn((event: { type?: string }) => {
        if (event.type === 'input' || event.type === 'change') {
            /* noop, updated in harness */
        }
        return true
    })

    get value() {
        return this.internalValue
    }

    set value(next: string) {
        this.internalValue = next
    }
}

const setupNativeComposerHarness = (
    options: { useWrapperSendControl?: boolean; exposeVueVm?: boolean } = {}
): ComposerHarness => {
    const textarea = new MockTextarea()
    const submittedValue = { current: '' }
    const panelVm = {
        atUserName: '',
        tempAtUserName: '',
        atUid: 0,
        atReplyDmId: '',
        atIsMystery: false,
        chatInput: '',
        clearAtInfo: () => {
            panelVm.atUserName = ''
            panelVm.tempAtUserName = ''
            panelVm.atUid = 0
            panelVm.atReplyDmId = ''
            panelVm.atIsMystery = false
        }
    }
    textarea.dispatchEvent = vi.fn((event: { type?: string }) => {
        if (event.type === 'input' || event.type === 'change') {
            panelVm.chatInput = textarea.value
        }
        return true
    })

    const sendButton = {
        disabled: false,
        textContent: '发送',
        click: vi.fn(() => {
            submittedValue.current = textarea.value
            textarea.value = ''
        })
    }

    vi.stubGlobal(
        'Event',
        class EventMock {
            type: string

            constructor(type: string) {
                this.type = type
            }
        }
    )
    vi.stubGlobal('HTMLTextAreaElement', MockTextarea)
    vi.stubGlobal('document', {
        querySelector: vi.fn((selector: string) => {
            if (selector === '.chat-input-ctnr textarea.chat-input') {
                return textarea
            }
            if (selector === '.chat-control-panel') {
                return { __vue__: options.exposeVueVm === false ? undefined : panelVm }
            }
            if (selector === '.chat-input-ctnr') {
                return {
                    querySelectorAll: vi.fn((target: string) =>
                        target === 'button' && !options.useWrapperSendControl ? [sendButton] : []
                    ),
                    querySelector: vi.fn((target: string) => {
                        if (target === 'textarea.chat-input') return textarea
                        if (target === '.send-btn-wrapper' && options.useWrapperSendControl) {
                            return sendButton
                        }
                        return null
                    }),
                    prepend: vi.fn()
                }
            }
            return null
        }),
        querySelectorAll: vi.fn((selector: string) => {
            if (selector === '.control-panel-ctnr button') {
                return [sendButton]
            }
            return []
        }),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
    })
    vi.stubGlobal('window', globalThis)

    return {
        textarea,
        panelVm,
        sendButton,
        submittedValue
    }
}

describe('DanmakuActionsModule', () => {
    beforeEach(() => {
        sendMsgMock.mockResolvedValue({ code: 0 })
        sendEmotionMock.mockReset()
        sendEmotionMock.mockResolvedValue({ code: 0 })
        notificationSuccessMock.mockReset()
        notificationErrorMock.mockReset()
        notificationInfoMock.mockReset()
        messageErrorMock.mockReset()
        messageWarningMock.mockReset()
        messageInfoMock.mockReset()
        clipboardWriteTextMock.mockReset()
        clipboardWriteTextMock.mockResolvedValue(undefined)

        moduleStoreState.current = {
            moduleConfig: sanitizeModuleConfig({}),
            emitter: mitt()
        }
        biliStoreState.current = {
            bilibiliLive: { ROOMID: 1001 },
            emotionData: []
        }

        vi.stubGlobal('navigator', {
            clipboard: {
                writeText: clipboardWriteTextMock
            }
        })
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            callback(0)
            return 1
        })
        vi.stubGlobal('cancelAnimationFrame', vi.fn())
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('copies visible @ text instead of truncated dataset.danmaku', async () => {
        const node = createAtDanmakuItem()
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        const payload = access.createDanmakuActionPayload(node)
        expect(payload).toMatchObject({
            displayContent: '@大有人在  测试',
            sendContent: ' 测试',
            replyMid: 12806130,
            replyAttr: 0,
            replyUname: '大有人在',
            replayDmid: '10b70e1bebfa62af5d49eb500a69c6232288'
        })

        await access.dmCopy(payload!.displayContent)
        await flushMicrotasks()

        expect(clipboardWriteTextMock).toHaveBeenCalledWith('@大有人在  测试')
    })

    it('keeps composer focus when pressing any action in the input action rail', () => {
        class ElementMock {
            closest = vi.fn()
        }

        vi.stubGlobal('Element', ElementMock)
        const composerHost = { contains: vi.fn(() => true) }
        const actionTarget = {}
        const target = new ElementMock()
        target.closest.mockImplementation((selector: string) =>
            selector === '.chat-input-ctnr' ? composerHost : actionTarget
        )
        const event = {
            target,
            preventDefault: vi.fn()
        } as unknown as Event
        moduleStoreState.current!.moduleConfig.settings.danmakuActions.enable = true
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        access.handleNativeComposerActionMouseDownCapture(event)

        expect(composerHost.contains).toHaveBeenCalledWith(actionTarget)
        expect(event.preventDefault).toHaveBeenCalledOnce()
    })

    it('sends +1 as structured @ payload instead of plain @ string', async () => {
        const node = createAtDanmakuItem()
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        const payload = access.createDanmakuActionPayload(node)
        expect(payload).not.toBeNull()

        await access.dmRepeat(null, payload!)
        await flushMicrotasks()

        expect(sendMsgMock).toHaveBeenCalledWith(
            ' 测试',
            1001,
            0,
            16777215,
            1,
            0,
            0,
            12806130,
            0,
            '10b70e1bebfa62af5d49eb500a69c6232288',
            { appId: 100, platform: 5 },
            0,
            ''
        )
    })

    it('resolves an inline emotion by image url and repeats it through the emotion API', async () => {
        biliStoreState.current!.emotionData = [
            {
                pkg_id: 1,
                emoticons: [
                    {
                        emoji: '呃呃',
                        descript: '呃呃',
                        emoticon_unique: '[官方表情_呃呃]',
                        url: 'https://example.com/emotion.png'
                    }
                ]
            }
        ]
        const node: EmotionDanmakuNodeMock = {
            classList: {
                contains: (className) =>
                    className === 'chat-emoticon' || className === 'bulge-emoticon'
            },
            dataset: {
                danmaku: '呃呃',
                image: 'https://example.com/emotion.png@80w.webp'
            }
        }
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        const payload = access.createEmotionDanmakuPayload(node)
        expect(payload).toEqual({
            displayContent: '呃呃',
            sendContent: '[官方表情_呃呃]',
            sendAsText: false
        })

        await access.dmRepeatEmotion(payload!)

        expect(sendEmotionMock).toHaveBeenCalledWith('[官方表情_呃呃]', 1001)
    })

    it('does not send structured @ when the message has no extra body text', async () => {
        const node = createAtOnlyDanmakuItem()

        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess
        const payload = access.createDanmakuActionPayload(node)

        expect(payload).toMatchObject({
            displayContent: '@大有人在',
            sendContent: '',
            replyMid: 12806130
        })

        await access.dmRepeat(null, payload!)
        await flushMicrotasks()

        expect(sendMsgMock).not.toHaveBeenCalled()
    })

    it('supports reply metadata living on .danmaku-item-right dataset', () => {
        const node = createAtDanmakuItemWithMessageDataset()
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        const payload = access.createDanmakuActionPayload(node)
        expect(payload).toMatchObject({
            displayContent: '@大有人在  测试',
            sendContent: ' 测试',
            replyMid: 12806130,
            replyAttr: 0,
            replyUname: '大有人在',
            replayDmid: '10b70e1bebfa62af5d49eb500a69c6232288'
        })
    })

    it('appends copied structured @ content into composer and keeps mention only once', async () => {
        const harness = setupNativeComposerHarness()
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        const payload: DanmakuActionPayload = {
            displayContent: '@大有人在 测试',
            sendContent: '测试',
            replyMid: 12806130,
            replyAttr: 0,
            replyUname: '大有人在',
            replayDmid: '10b70e1bebfa62af5d49eb500a69c6232288'
        }

        await access.copyPayloadToClipboardAndComposer(payload)
        await access.copyPayloadToClipboardAndComposer(payload)
        await flushMicrotasks()

        expect(clipboardWriteTextMock).toHaveBeenCalledTimes(2)
        expect(harness.textarea.value).toBe('@大有人在 测试 测试')
        expect(harness.panelVm.atUid).toBe(12806130)
    })

    it('appends copied content when the new composer uses a div send wrapper', async () => {
        const harness = setupNativeComposerHarness({
            useWrapperSendControl: true,
            exposeVueVm: false
        })
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        await access.copyPayloadToClipboardAndComposer({
            displayContent: '测试弹幕',
            sendContent: '测试弹幕',
            replyMid: 0,
            replyAttr: 0,
            replyUname: '',
            replayDmid: ''
        })
        await flushMicrotasks()

        expect(clipboardWriteTextMock).toHaveBeenCalledWith('测试弹幕')
        expect(harness.textarea.value).toBe('测试弹幕')
        expect(harness.textarea.focus).toHaveBeenCalledWith({ preventScroll: true })
        expect(harness.textarea.setSelectionRange).toHaveBeenCalledWith(4, 4)
        expect(messageErrorMock).not.toHaveBeenCalledWith('未找到直播间输入框')
    })

    it('does not append copied content when composer text would exceed length limit', async () => {
        const harness = setupNativeComposerHarness()
        harness.textarea.maxLength = 6
        harness.textarea.value = '12345'
        harness.panelVm.chatInput = '12345'

        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        await access.copyPayloadToClipboardAndComposer({
            displayContent: '678',
            sendContent: '678',
            replyMid: 0,
            replyAttr: 0,
            replyUname: '',
            replayDmid: ''
        })
        await flushMicrotasks()

        expect(harness.textarea.value).toBe('12345')
        expect(notificationErrorMock).toHaveBeenCalledWith({
            title: '复制失败',
            content: '复制后超出字符数上限 (6)',
            closable: false,
            duration: 3000
        })
    })

    it('repeats the current composer text into the composer instead of sending it', async () => {
        const harness = setupNativeComposerHarness()
        harness.textarea.value = '晚安'
        harness.panelVm.chatInput = '晚安'

        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        await access.repeatFromComposerToolbar()
        await access.repeatFromComposerToolbar()
        await flushMicrotasks()

        expect(harness.textarea.value).toBe('晚安 晚安 晚安')
        expect(harness.sendButton.click).not.toHaveBeenCalled()
        expect(sendMsgMock).not.toHaveBeenCalled()
    })

    it('repeats structured @ content inside the composer without duplicating the mention prefix', async () => {
        const harness = setupNativeComposerHarness()
        harness.textarea.value = '@大有人在 测试'
        harness.panelVm.chatInput = '@大有人在 测试'
        harness.panelVm.atUserName = '@大有人在'
        harness.panelVm.tempAtUserName = '@大有人在'
        harness.panelVm.atUid = 12806130
        harness.panelVm.atReplyDmId = '10b70e1bebfa62af5d49eb500a69c6232288'

        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        await access.repeatFromComposerToolbar()
        await access.repeatFromComposerToolbar()
        await flushMicrotasks()

        expect(harness.textarea.value).toBe('@大有人在 测试 测试 测试')
        expect(harness.panelVm.atUid).toBe(12806130)
        expect(harness.sendButton.click).not.toHaveBeenCalled()
        expect(sendMsgMock).not.toHaveBeenCalled()
    })

    it('lets crybaby fall back to comma-width replacement when suffix cannot fit', () => {
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        const next = access.createCrybabyDraft(
            {
                bodyText: '你好，世界',
                replyMid: 0,
                replyAttr: 0,
                replyUname: '',
                replayDmid: ''
            },
            { maxLength: 5 }
        )

        expect(next).not.toBeNull()
        expect(next?.bodyText).toBe('你好,世界')
    })

    it('normalizes full-width punctuation once and keeps rotating inside half-width punctuation', () => {
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        let current = {
            bodyText: '你好，世界',
            replyMid: 0,
            replyAttr: 0,
            replyUname: '',
            replayDmid: ''
        }

        const seenBodies: string[] = []
        for (let index = 0; index < 6; index += 1) {
            const next = access.createCrybabyDraft(current, { maxLength: 5 })
            expect(next).not.toBeNull()
            current = next!
            seenBodies.push(current.bodyText)
        }

        expect(seenBodies).toEqual([
            '你好,世界',
            '你好;世界',
            '你好:世界',
            '你好-世界',
            '你好.世界',
            '你好，世界'
        ])
    })

    it('treats half-width space as the first half-width rotation candidate when the text is already at limit', () => {
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        let current = {
            bodyText: '晚安 晚安',
            replyMid: 0,
            replyAttr: 0,
            replyUname: '',
            replayDmid: ''
        }

        const seenBodies: string[] = []
        for (let index = 0; index < 6; index += 1) {
            const next = access.createCrybabyDraft(current, { maxLength: 5 })
            expect(next).not.toBeNull()
            current = next!
            seenBodies.push(current.bodyText)
        }

        expect(seenBodies).toEqual([
            '晚安,晚安',
            '晚安;晚安',
            '晚安:晚安',
            '晚安-晚安',
            '晚安.晚安',
            '晚安 晚安'
        ])
    })

    it('cycles crybaby suffix variants without accumulating punctuation and returns to the base draft', () => {
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        let current = {
            bodyText: '你好世界',
            replyMid: 0,
            replyAttr: 0,
            replyUname: '',
            replayDmid: ''
        }

        const seenBodies: string[] = []
        for (let index = 0; index < 6; index += 1) {
            const next = access.createCrybabyDraft(current, { maxLength: 40 })
            expect(next).not.toBeNull()
            current = next!
            seenBodies.push(current.bodyText)
        }

        expect(seenBodies).toEqual([
            '你好世界.',
            '你好世界,',
            '你好世界;',
            '你好世界:',
            '你好世界-',
            '你好世界'
        ])
    })

    it('keeps bracket emoji syntax untouched for crybaby replacement fallback', () => {
        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        const next = access.createCrybabyDraft(
            {
                bodyText: '[doge]',
                replyMid: 0,
                replyAttr: 0,
                replyUname: '',
                replayDmid: ''
            },
            { maxLength: 6 }
        )

        expect(next).toBeNull()
    })

    it('uses the native composer flow for structured @ when the host input is available', async () => {
        const harness = setupNativeComposerHarness()
        harness.textarea.value = '原草稿'
        harness.panelVm.chatInput = '原草稿'

        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        await access.dmRepeat(null, {
            displayContent: '@大有人在 测试',
            sendContent: '测试',
            replyMid: 12806130,
            replyAttr: 0,
            replyUname: '大有人在',
            replayDmid: '10b70e1bebfa62af5d49eb500a69c6232288'
        })

        await new Promise((resolve) => setTimeout(resolve, 200))
        await flushMicrotasks()

        expect(harness.submittedValue.current).toBe('@大有人在 测试')
        expect(harness.textarea.value).toBe('原草稿')
        expect(harness.panelVm.atUid).toBe(0)
        expect(harness.panelVm.atReplyDmId).toBe('')
        expect(sendMsgMock).not.toHaveBeenCalled()
    })

    it('does not overwrite new user input while waiting to restore previous composer draft', async () => {
        const harness = setupNativeComposerHarness()
        harness.textarea.value = '原草稿'
        harness.panelVm.chatInput = '原草稿'

        const module = new DanmakuActionsModule('DanmakuActionsTest')
        const access = module as unknown as DanmakuActionsModuleTestAccess

        await access.dmRepeat(null, {
            displayContent: '@大有人在 测试',
            sendContent: '测试',
            replyMid: 12806130,
            replyAttr: 0,
            replyUname: '大有人在',
            replayDmid: '10b70e1bebfa62af5d49eb500a69c6232288'
        })

        harness.textarea.value = '新输入'
        harness.panelVm.chatInput = '新输入'

        await new Promise((resolve) => setTimeout(resolve, 200))
        await flushMicrotasks()

        expect(harness.textarea.value).toBe('新输入')
        expect(sendMsgMock).not.toHaveBeenCalled()
    })
})
