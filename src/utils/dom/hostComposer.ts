import { DEFAULT_DANMAKU_LENGTH_LIMIT, getDanmakuLength } from '@/utils/danmakuLength'
import {
    normalizeMentionUname,
    renderComposerDraft,
    type ComposerDraft
} from '@/utils/danmaku/composerDraft'

export interface HostChatControlPanelVm {
    atUserName: string
    tempAtUserName: string
    atUid: unknown
    atReplyDmId: string
    atIsMystery: boolean
    chatInput: string
    clearAtInfo?: () => void
}

export interface HostComposerContext {
    panel: HostChatControlPanelVm
    isNativePanel: boolean
    textarea: HTMLTextAreaElement
    sendControl: HTMLElement | null
    container: HTMLElement
}

export type HostComposerWriteResult =
    | { success: true; text: string; limit: number }
    | { success: false; text: string; limit: number }

type HostComposerAdapterOptions = {
    allowFallbackPanel?: boolean
    clearStaleReplyWhenPrefixMissing?: boolean
}

const COMPOSER_LIMIT_COUNTER_REGEX = /^\s*\d+\s*\/\s*(\d+)\s*$/

const parsePositiveInteger = (value: unknown): number => {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value > 0 ? Math.floor(value) : 0
    }
    if (typeof value !== 'string' || value.length === 0) {
        return 0
    }

    const parsed = Number.parseInt(value, 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

const isHostChatControlPanelVm = (value: unknown): value is HostChatControlPanelVm => {
    if (!value || typeof value !== 'object') return false

    const candidate = value as Record<string, unknown>
    return (
        typeof candidate.atUserName === 'string' &&
        typeof candidate.tempAtUserName === 'string' &&
        typeof candidate.atReplyDmId === 'string' &&
        typeof candidate.atIsMystery === 'boolean' &&
        typeof candidate.chatInput === 'string' &&
        'atUid' in candidate
    )
}

const resolveDefaultLengthLimit = (storeLimit: number | null | undefined) => {
    const normalized = Number(storeLimit)
    return Number.isFinite(normalized) && normalized > 0
        ? Math.floor(normalized)
        : DEFAULT_DANMAKU_LENGTH_LIMIT
}

const resolveCounterTextLimit = (value: string | null | undefined): number => {
    const matched = value?.trim().match(COMPOSER_LIMIT_COUNTER_REGEX)
    return matched ? parsePositiveInteger(matched[1]) : 0
}

const resolveLengthLimitFromContainer = (container: ParentNode | null): number => {
    if (!container || typeof container.querySelectorAll !== 'function') {
        return 0
    }

    const directCounter = container.querySelector<HTMLElement>('.input-limit-hint')
    const directCounterLimit = resolveCounterTextLimit(directCounter?.textContent)
    if (directCounterLimit > 0) {
        return directCounterLimit
    }

    const candidates = Array.from(container.querySelectorAll<HTMLElement>('span, div'))
    for (const candidate of candidates) {
        const candidateLimit = resolveCounterTextLimit(candidate.textContent)
        if (candidateLimit > 0) {
            return candidateLimit
        }
    }

    return 0
}

export class HostComposerAdapter {
    private readonly fallbackPanels = new WeakMap<
        HTMLTextAreaElement,
        HostChatControlPanelVm
    >()

    constructor(private readonly options: HostComposerAdapterOptions = {}) {}

    private getFallbackPanel(textarea: HTMLTextAreaElement): HostChatControlPanelVm {
        const existing = this.fallbackPanels.get(textarea)
        if (existing) {
            existing.chatInput = textarea.value
            return existing
        }

        const panel: HostChatControlPanelVm = {
            atUserName: '',
            tempAtUserName: '',
            atUid: 0,
            atReplyDmId: '',
            atIsMystery: false,
            chatInput: textarea.value,
            clearAtInfo: () => {
                panel.atUserName = ''
                panel.tempAtUserName = ''
                panel.atUid = 0
                panel.atReplyDmId = ''
                panel.atIsMystery = false
            }
        }
        this.fallbackPanels.set(textarea, panel)
        return panel
    }

    public getContext(): HostComposerContext | null {
        if (typeof document === 'undefined') return null

        const panelElement = document.querySelector<HTMLElement>('.chat-control-panel') as
            | (HTMLElement & { __vue__?: unknown })
            | null
        const closestContainer =
            panelElement && typeof panelElement.closest === 'function'
                ? panelElement.closest<HTMLElement>('.chat-input-ctnr')
                : null
        const scopedContainer =
            closestContainer ?? document.querySelector<HTMLElement>('.chat-input-ctnr')
        const textarea =
            scopedContainer?.querySelector<HTMLTextAreaElement>('textarea.chat-input') ??
            document.querySelector<HTMLTextAreaElement>('.chat-input-ctnr textarea.chat-input')
        if (!textarea) return null

        const nativePanel = isHostChatControlPanelVm(panelElement?.__vue__)
            ? panelElement.__vue__
            : null
        if (!nativePanel && !this.options.allowFallbackPanel) {
            return null
        }

        const container =
            scopedContainer ??
            (typeof textarea.closest === 'function'
                ? textarea.closest<HTMLElement>('.chat-input-ctnr')
                : null) ??
            panelElement ??
            document.body

        return {
            panel: nativePanel ?? this.getFallbackPanel(textarea),
            isNativePanel: nativePanel !== null,
            textarea,
            sendControl: this.findSendControl(container),
            container
        }
    }

    public findSendButton(scope: ParentNode): HTMLButtonElement | null {
        const queryRoot =
            typeof (scope as { querySelectorAll?: unknown }).querySelectorAll === 'function'
                ? scope
                : document
        const candidates = Array.from(queryRoot.querySelectorAll<HTMLButtonElement>('button'))
        const textMatched = candidates.find((button) => button.textContent?.trim() === '发送')
        if (textMatched) return textMatched

        const sendLike = candidates.find((button) => {
            const className = button.className || ''
            const report = button.getAttribute('data-report') || ''
            return /send/i.test(className) || /send/i.test(report)
        })
        if (sendLike) return sendLike

        return (
            Array.from(
                document.querySelectorAll<HTMLButtonElement>('.control-panel-ctnr button')
            ).find((button) => button.textContent?.trim() === '发送') ?? null
        )
    }

    public findSendControl(scope: ParentNode): HTMLElement | null {
        const queryRoot =
            typeof (scope as { querySelector?: unknown }).querySelector === 'function'
                ? scope
                : document
        return (
            queryRoot.querySelector<HTMLElement>('.send-btn-wrapper') ??
            this.findSendButton(scope) ??
            document.querySelector<HTMLElement>('.control-panel-ctnr .send-btn-wrapper')
        )
    }

    public isSendControlDisabled(control: HTMLElement): boolean {
        const nativeDisabled =
            'disabled' in control && Boolean((control as HTMLButtonElement).disabled)
        return (
            nativeDisabled ||
            control.getAttribute?.('aria-disabled') === 'true' ||
            control.classList?.contains('disabled') === true
        )
    }

    public resolveLengthLimit(
        textarea: HTMLTextAreaElement | null,
        storeLimit: number | null | undefined,
        container?: ParentNode | null
    ): number {
        const counterLimit = resolveLengthLimitFromContainer(
            container ??
                (typeof textarea?.closest === 'function'
                    ? textarea.closest<HTMLElement>('.chat-input-ctnr')
                    : null)
        )
        if (counterLimit > 0) return counterLimit

        const textareaLimit = Number(textarea?.maxLength)
        if (Number.isFinite(textareaLimit) && textareaLimit > 0) {
            return Math.floor(textareaLimit)
        }
        return resolveDefaultLengthLimit(storeLimit)
    }

    public readDraft(
        panel: HostChatControlPanelVm,
        textarea: HTMLTextAreaElement
    ): ComposerDraft {
        const replyMid = parsePositiveInteger(panel.atUid)
        const replyUname = normalizeMentionUname(panel.atUserName || panel.tempAtUserName || '')
        const rawText = textarea.value.replace(/\u00a0/g, ' ')

        if (replyMid <= 0 || replyUname.length === 0) {
            return {
                bodyText: rawText,
                replyMid: 0,
                replyAttr: 0,
                replyUname: '',
                replayDmid: ''
            }
        }

        const mentionPrefix = `@${replyUname}`
        if (!rawText.startsWith(mentionPrefix)) {
            if (this.options.clearStaleReplyWhenPrefixMissing) {
                panel.clearAtInfo?.()
            }
            return {
                bodyText: rawText,
                replyMid: this.options.clearStaleReplyWhenPrefixMissing ? 0 : replyMid,
                replyAttr: this.options.clearStaleReplyWhenPrefixMissing
                    ? 0
                    : Number(panel.atIsMystery),
                replyUname: this.options.clearStaleReplyWhenPrefixMissing ? '' : replyUname,
                replayDmid: this.options.clearStaleReplyWhenPrefixMissing
                    ? ''
                    : panel.atReplyDmId || ''
            }
        }

        return {
            bodyText: rawText.slice(mentionPrefix.length),
            replyMid,
            replyAttr: Number(panel.atIsMystery),
            replyUname,
            replayDmid: panel.atReplyDmId || ''
        }
    }

    public clearReplyState(panel: HostChatControlPanelVm): void {
        panel.clearAtInfo?.()
        panel.atUserName = ''
        panel.tempAtUserName = ''
        panel.atUid = 0
        panel.atReplyDmId = ''
        panel.atIsMystery = false
    }

    public setInputValue(textarea: HTMLTextAreaElement, value: string): void {
        const valueSetter = Object.getOwnPropertyDescriptor(
            window.HTMLTextAreaElement.prototype,
            'value'
        )?.set
        if (valueSetter) {
            valueSetter.call(textarea, value)
        } else {
            textarea.value = value
        }
        textarea.dispatchEvent(new Event('input', { bubbles: true }))
        textarea.dispatchEvent(new Event('change', { bubbles: true }))
    }

    public writeDraft(
        context: HostComposerContext,
        draft: ComposerDraft,
        storeLimit: number | null | undefined
    ): HostComposerWriteResult {
        const text = renderComposerDraft(draft)
        const limit = this.resolveLengthLimit(context.textarea, storeLimit, context.container)
        if (getDanmakuLength(text) > limit) {
            return { success: false, text, limit }
        }

        this.clearReplyState(context.panel)
        if (draft.replyMid > 0 && draft.replyUname.length > 0) {
            const mentionPrefix = `@${draft.replyUname}`
            context.panel.atUserName = mentionPrefix
            context.panel.tempAtUserName = mentionPrefix
            context.panel.atUid = draft.replyMid
            context.panel.atReplyDmId = draft.replayDmid
            context.panel.atIsMystery = draft.replyAttr > 0
        }
        this.setInputValue(context.textarea, text)
        return { success: true, text, limit }
    }

    public focusAtTextEnd(textarea: HTMLTextAreaElement): void {
        textarea.focus({ preventScroll: true })
        const textEnd = textarea.value.length
        textarea.setSelectionRange(textEnd, textEnd)
    }
}
