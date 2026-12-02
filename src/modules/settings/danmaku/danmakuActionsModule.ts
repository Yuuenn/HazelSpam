import { watch } from 'vue'
import { createSvgIconElement, createSvgIconWrapper, dq } from '@/utils/dom'
import { BILIAPI } from '@/utils/bili'
import { useDiscreteAPI } from '@/utils/ui'
import { useBiliStore } from '@/stores/useBiliStore'
import {
    APP_HOST_BUTTON_CLASS,
    APP_HOST_TOOLBAR_BUTTON_CLASS,
    APP_HOST_TOOLBAR_ICON_CLASS,
    APP_HOST_TOOLBAR_ICON_WRAPPER_CLASS,
    APP_HOST_TOOLBAR_ITEM_CLASS
} from '@/constants/brand'
import {
    CRYBABY_TOOLBAR_SVG,
    TOOLBAR_CLEAR_SVG,
    TOOLBAR_REPEAT_SVG
} from '@/constants/danmakuActionIcons'
import BaseModule from '@/modules/BaseModule'
import { DEFAULT_DANMAKU_LENGTH_LIMIT, getDanmakuLength } from '@/utils/danmakuLength'

const INLINE_COPY_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">
        <path d="M7 9.667A2.667 2.667 0 0 1 9.667 7h8.666A2.667 2.667 0 0 1 21 9.667v8.666A2.667 2.667 0 0 1 18.333 21H9.667A2.667 2.667 0 0 1 7 18.333z"/>
        <path d="M4.012 16.737A2 2 0 0 1 3 15V5c0-1.1.9-2 2-2h10c.75 0 1.158.385 1.5 1M11 14h6m-3-3v6"/>
    </g>
</svg>
`

const INLINE_REPEAT_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12h6M6 9v6m12 4V5l-4 4"/>
</svg>
`

const CRYBABY_INACTIVE_SVG = CRYBABY_TOOLBAR_SVG
const CRYBABY_ACTIVE_SVG = CRYBABY_TOOLBAR_SVG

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

interface NativeChatControlPanelVm {
    atUserName: string
    tempAtUserName: string
    atUid: unknown
    atReplyDmId: string
    atIsMystery: boolean
    chatInput: string
    clearAtInfo?: () => void
}

interface NativeChatComposerState {
    text: string
    atUserName: string
    tempAtUserName: string
    atUid: unknown
    atReplyDmId: string
    atIsMystery: boolean
}

interface ComposerDraft {
    bodyText: string
    replyMid: number
    replyAttr: number
    replyUname: string
    replayDmid: string
}

interface NativeComposerContext {
    panel: NativeChatControlPanelVm
    isNativePanel: boolean
    textarea: HTMLTextAreaElement
    sendControl: HTMLElement | null
    container: HTMLElement
}

interface PendingSendIntent {
    id: number
    draft: ComposerDraft
}

interface HostToolbarItemRef {
    root: HTMLDivElement
    button: HTMLButtonElement
}

class DanmakuActionsModule extends BaseModule {
    private readonly nativeComposerPlaceholder = '发弹幕'
    config = this.moduleStore.moduleConfig.settings.danmakuActions
    private readonly crybabySuffixCandidates = ['.', ',', ';', ':', '-'] as const
    private readonly inlineActionButtonClass = 'hazelspam-inline-action-btn'
    private readonly inlineActionIconClass = 'hazelspam-inline-action-btn__icon'
    private readonly actionGroupClass = 'hazelspam-dm-action-group'
    private readonly composerToolbarItemClass = 'hazelspam-dm-composer-toolbar-item'
    private readonly composerToolbarButtonClass = 'hazelspam-dm-composer-toolbar-btn'
    private readonly composerToolbarIconClass = 'hazelspam-dm-composer-toolbar-icon'
    private readonly composerFocusGuardSelector = [
        `.${this.composerToolbarItemClass}`,
        '.send-btn-wrapper',
        '.emoticons-panel'
    ].join(', ')
    private readonly hostToolbarContainerSelectors = [
        '#control-panel-ctnr-box .chat-main-row > .icon-right-part',
        '.icon-left-part'
    ] as const
    private readonly boundaryPunctuationRegex =
        /[\s,.;:!?，。！？；：、~～\-—()（）[\]【】{}<>《》"“”'‘’`]/
    private readonly composerLimitCounterRegex = /^\s*\d+\s*\/\s*(\d+)\s*$/
    private readonly sendLockDurationMs = 1000
    private readonly sendLockToastCooldownMs = 900
    private dmObserver: MutationObserver | null = null
    private waitForDmAreaTimer: number | null = null
    private waitForComposerAreaTimer: number | null = null
    private configWatchReady = false
    private pendingBindNodes = new Set<HTMLElement>()
    private pendingBindFrameId: number | null = null
    private composerToolbarItems: HostToolbarItemRef[] = []
    private crybabyToggleButton: HTMLButtonElement | null = null
    private crybabyToggleActiveState: boolean | null = null
    private nativeComposerListenersBound = false
    private pendingSendIntent: PendingSendIntent | null = null
    private pendingSendIntentTimer: number | null = null
    private sendIntentCounter = 0
    private sendLockUntil = 0
    private sendLockToastAt = 0
    private internalSendGuard = false
    private crybabyDraftCycle: ComposerDraft[] = []
    private composerToolbarRepeatBaseDraft: ComposerDraft | null = null
    private composerToolbarRepeatLastAppliedDraft: ComposerDraft | null = null
    private fallbackComposerPanels = new WeakMap<HTMLTextAreaElement, NativeChatControlPanelVm>()

    private stopWaitingForDanmakuArea() {
        if (this.waitForDmAreaTimer === null) return
        window.clearInterval(this.waitForDmAreaTimer)
        this.waitForDmAreaTimer = null
    }

    private stopWaitingForComposerArea() {
        if (this.waitForComposerAreaTimer === null) return
        window.clearInterval(this.waitForComposerAreaTimer)
        this.waitForComposerAreaTimer = null
    }

    private clearPendingSendIntent() {
        this.pendingSendIntent = null
        if (this.pendingSendIntentTimer !== null) {
            window.clearTimeout(this.pendingSendIntentTimer)
            this.pendingSendIntentTimer = null
        }
    }

    private resetCrybabyDraftCycle() {
        this.crybabyDraftCycle = []
    }

    private resetComposerToolbarRepeatState() {
        this.composerToolbarRepeatBaseDraft = null
        this.composerToolbarRepeatLastAppliedDraft = null
    }

    private isSupportedDanmakuItem(node: Node | null): node is HTMLElement {
        if (!(node instanceof HTMLElement)) return false
        if (!node.classList.contains('chat-item')) return false
        if (!node.classList.contains('danmaku-item')) return false
        if (node.classList.contains('chat-emoticon') || node.classList.contains('bulge-emoticon')) {
            return this.createEmotionDanmakuPayload(node) !== null
        }

        return this.createDanmakuActionPayload(node) !== null
    }

    // 仅保留直接渲染模式：在弹幕列表项旁挂载“复制/+1”按钮。
    private bindDanmakuItem(node: HTMLElement) {
        if (!this.config.enable) return
        this.renderDirectly(node)
    }

    private clearPendingBindTasks() {
        this.pendingBindNodes.clear()
        if (this.pendingBindFrameId !== null) {
            window.cancelAnimationFrame(this.pendingBindFrameId)
            this.pendingBindFrameId = null
        }
    }

    private flushPendingBindNodes() {
        this.pendingBindFrameId = null
        if (!this.config.enable) {
            this.pendingBindNodes.clear()
            return
        }

        for (const node of this.pendingBindNodes) {
            if (!document.contains(node) || !this.isSupportedDanmakuItem(node)) {
                continue
            }
            this.bindDanmakuItem(node)
        }

        this.pendingBindNodes.clear()
    }

    private schedulePendingBindFlush() {
        if (this.pendingBindFrameId !== null) {
            return
        }

        this.pendingBindFrameId = window.requestAnimationFrame(() => {
            this.flushPendingBindNodes()
        })
    }

    private queueDanmakuItem(node: HTMLElement) {
        if (!this.config.enable || !this.isSupportedDanmakuItem(node)) {
            return
        }

        this.pendingBindNodes.add(node)
    }

    private bindFromAddedNode(node: Node) {
        let hasPendingNode = false

        if (this.isSupportedDanmakuItem(node)) {
            this.queueDanmakuItem(node)
            hasPendingNode = true
        }

        if (!(node instanceof HTMLElement)) return
        node.querySelectorAll<HTMLElement>('.chat-item.danmaku-item').forEach((item) => {
            if (this.isSupportedDanmakuItem(item)) {
                this.queueDanmakuItem(item)
                hasPendingNode = true
            }
        })

        if (hasPendingNode) {
            this.schedulePendingBindFlush()
        }
    }

    private scanExistingDanmakuItems(scope: ParentNode = document) {
        if (!this.config.enable) return
        let hasPendingNode = false
        scope.querySelectorAll<HTMLElement>('.chat-item.danmaku-item').forEach((node) => {
            if (this.isSupportedDanmakuItem(node)) {
                this.queueDanmakuItem(node)
                hasPendingNode = true
            }
        })

        if (hasPendingNode) {
            this.schedulePendingBindFlush()
        }
    }

    private clearDirectActionButtons() {
        this.clearPendingBindTasks()
        document.querySelectorAll(`.${this.actionGroupClass}`).forEach((group) => group.remove())
    }

    private clearComposerToolbar() {
        this.composerToolbarItems.forEach(({ root }) => root.remove())
        this.composerToolbarItems = []
        document
            .querySelectorAll(`.${this.composerToolbarItemClass}`)
            .forEach((element) => element.remove())
        this.crybabyToggleButton = null
        this.crybabyToggleActiveState = null
        document
            .querySelectorAll<HTMLElement>('.chat-input-ctnr[data-hazelspam-crybaby-active]')
            .forEach((element) => delete element.dataset.hazelspamCrybabyActive)
        document
            .querySelectorAll<HTMLElement>('.chat-input-ctnr[data-hazelspam-composer-actions]')
            .forEach((element) => delete element.dataset.hazelspamComposerActions)
        this.resetCrybabyDraftCycle()
        this.resetComposerToolbarRepeatState()
    }

    private startDanmakuObserver(dmArea: Element) {
        this.dmObserver?.disconnect()
        this.clearPendingBindTasks()
        this.dmObserver = new MutationObserver((mutationsList) => {
            if (!this.config.enable) return
            mutationsList.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => this.bindFromAddedNode(node))
            })
        })
        this.dmObserver.observe(dmArea, { childList: true, subtree: true })
        this.scanExistingDanmakuItems(dmArea)
    }

    // 弹幕容器可能晚于脚本初始化出现，先轮询直到可用。
    private ensureDanmakuObserver() {
        const dmArea = dq('.chat-items')
        if (dmArea) {
            this.stopWaitingForDanmakuArea()
            this.startDanmakuObserver(dmArea)
            return
        }

        if (this.waitForDmAreaTimer !== null) return
        this.waitForDmAreaTimer = window.setInterval(() => {
            const area = dq('.chat-items')
            if (!area) return
            this.stopWaitingForDanmakuArea()
            this.startDanmakuObserver(area)
        }, 500)
    }

    private watchConfigState() {
        if (this.configWatchReady) return
        this.configWatchReady = true

        watch(
            () => this.config.enable,
            (enable) => {
                if (enable) {
                    this.scanExistingDanmakuItems()
                    this.ensureComposerEnhancements()
                } else {
                    this.sendLockUntil = 0
                    this.clearPendingSendIntent()
                    this.stopWaitingForComposerArea()
                    this.unbindNativeComposerListeners()
                    this.clearComposerToolbar()
                    this.clearDirectActionButtons()
                }
            },
            { immediate: true }
        )

        watch(
            () => this.config.crybabyEnabled,
            (enabled) => {
                if (!enabled) {
                    this.resetCrybabyDraftCycle()
                }
                this.updateCrybabyToggleState()
            },
            { immediate: true }
        )
    }

    private getDanmakuMessageElement(node: HTMLElement) {
        return node.querySelector<HTMLElement>('.danmaku-item-right')
    }

    private isEmotionDanmakuItem(node: HTMLElement) {
        return node.classList.contains('chat-emoticon') || node.classList.contains('bulge-emoticon')
    }

    private normalizeEmotionImageUrl(value: string) {
        return value
            .trim()
            .replace(/@[^/?#]+(?=[?#]|$)/, '')
            .replace(/[?#].*$/, '')
    }

    private createEmotionDanmakuPayload(node: HTMLElement): EmotionDanmakuPayload | null {
        if (!this.isEmotionDanmakuItem(node)) return null

        const imageUrl = node.dataset.image?.trim() ?? ''
        const emotionText = node.dataset.danmaku?.trim() ?? ''
        const normalizedImageUrl = this.normalizeEmotionImageUrl(imageUrl)
        const packages = useBiliStore().emotionData
        const flattenedItems = packages.flatMap((pkg) =>
            pkg.emoticons.map((item) => ({ pkg, item }))
        )
        const matched =
            flattenedItems.find(({ item }) => item.url === imageUrl) ??
            flattenedItems.find(
                ({ item }) =>
                    normalizedImageUrl.length > 0 &&
                    this.normalizeEmotionImageUrl(item.url) === normalizedImageUrl
            ) ??
            flattenedItems.find(({ item }) => item.emoji === emotionText)

        if (!matched) return null

        const sendAsText = matched.pkg.pkg_id === 100
        const sendContent = sendAsText
            ? matched.item.emoji.trim()
            : matched.item.emoticon_unique.trim()
        if (!sendContent) return null

        return {
            displayContent: emotionText || matched.item.emoji || matched.item.descript,
            sendContent,
            sendAsText
        }
    }

    private parsePositiveInteger(value: string | undefined): number {
        if (!value) return 0
        const parsed = Number.parseInt(value, 10)
        if (!Number.isFinite(parsed) || parsed <= 0) {
            return 0
        }
        return parsed
    }

    private parseBoolean(value: string | undefined): boolean {
        if (!value) return false
        return value === 'true' || value === '1'
    }

    private parsePositiveIntegerFromUnknown(value: unknown): number {
        if (typeof value === 'number' && Number.isFinite(value)) {
            return value > 0 ? Math.floor(value) : 0
        }
        if (typeof value === 'string') {
            return this.parsePositiveInteger(value)
        }
        return 0
    }

    private normalizeMentionUname(value: string): string {
        return value.replace(/^@+/, '').trim()
    }

    private resolveCounterTextLimit(value: string | null | undefined): number {
        if (!value) return 0
        const matched = value.trim().match(this.composerLimitCounterRegex)
        if (!matched) return 0
        return this.parsePositiveInteger(matched[1])
    }

    private resolveComposerLengthLimitFromContainer(container: ParentNode | null): number {
        if (!container || typeof container.querySelectorAll !== 'function') {
            return 0
        }

        const directCounter = container.querySelector<HTMLElement>('.input-limit-hint')
        const directCounterLimit = this.resolveCounterTextLimit(directCounter?.textContent)
        if (directCounterLimit > 0) {
            return directCounterLimit
        }

        const candidates = Array.from(container.querySelectorAll<HTMLElement>('span, div'))
        for (const candidate of candidates) {
            const candidateLimit = this.resolveCounterTextLimit(candidate.textContent)
            if (candidateLimit > 0) {
                return candidateLimit
            }
        }

        return 0
    }

    private resolveComposerLengthLimit(textarea: HTMLTextAreaElement): number {
        const counterLimit = this.resolveComposerLengthLimitFromContainer(
            typeof textarea.closest === 'function'
                ? textarea.closest<HTMLElement>('.chat-input-ctnr')
                : null
        )
        if (counterLimit > 0) {
            return counterLimit
        }

        const textareaLimit = Number(textarea.maxLength)
        if (Number.isFinite(textareaLimit) && textareaLimit > 0) {
            return Math.floor(textareaLimit)
        }

        const storeLimit = useBiliStore().danmakuLengthLimit
        if (typeof storeLimit === 'number' && Number.isFinite(storeLimit) && storeLimit > 0) {
            return Math.floor(storeLimit)
        }

        return DEFAULT_DANMAKU_LENGTH_LIMIT
    }

    private isWithinComposerLengthLimit(textarea: HTMLTextAreaElement, value: string): boolean {
        return getDanmakuLength(value) <= this.resolveComposerLengthLimit(textarea)
    }

    private toComposerDraft(payload: DanmakuActionPayload): ComposerDraft {
        return {
            bodyText: payload.sendContent,
            replyMid: payload.replyMid,
            replyAttr: payload.replyAttr,
            replyUname: this.normalizeMentionUname(payload.replyUname),
            replayDmid: payload.replayDmid
        }
    }

    private readComposerDraft(
        panel: NativeChatControlPanelVm,
        textarea: HTMLTextAreaElement
    ): ComposerDraft {
        const replyMid = this.parsePositiveIntegerFromUnknown(panel.atUid)
        const replyUname = this.normalizeMentionUname(
            panel.atUserName || panel.tempAtUserName || ''
        )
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
            panel.clearAtInfo?.()
            return {
                bodyText: rawText,
                replyMid: 0,
                replyAttr: 0,
                replyUname: '',
                replayDmid: ''
            }
        }
        const bodyText = rawText.slice(mentionPrefix.length)

        return {
            bodyText,
            replyMid,
            replyAttr: Number(panel.atIsMystery),
            replyUname,
            replayDmid: panel.atReplyDmId || ''
        }
    }

    private renderComposerDraft(draft: ComposerDraft): string {
        if (draft.replyMid <= 0 || draft.replyUname.length === 0) {
            return draft.bodyText
        }

        const mentionPrefix = `@${draft.replyUname}`
        if (draft.bodyText.length === 0) {
            return mentionPrefix
        }

        if (draft.bodyText.startsWith(' ') || draft.bodyText.startsWith('\n')) {
            return `${mentionPrefix}${draft.bodyText}`
        }

        return `${mentionPrefix} ${draft.bodyText}`
    }

    private canDraftBeSent(draft: ComposerDraft): boolean {
        return draft.bodyText.trim().length > 0
    }

    private needsSpaceBetween(left: string, right: string): boolean {
        if (left.length === 0 || right.length === 0) return false
        const leftChar = left.charAt(left.length - 1)
        const rightChar = right[0] ?? ''
        if (leftChar.length === 0 || rightChar.length === 0) return false

        if (this.boundaryPunctuationRegex.test(leftChar)) return false
        if (this.boundaryPunctuationRegex.test(rightChar)) return false
        return true
    }

    private smartJoinText(left: string, right: string): string {
        if (left.length === 0) return right
        if (right.length === 0) return left
        return this.needsSpaceBetween(left, right) ? `${left} ${right}` : `${left}${right}`
    }

    private mergeDraftForAppend(
        currentDraft: ComposerDraft,
        incomingDraft: ComposerDraft
    ): ComposerDraft {
        if (incomingDraft.replyMid > 0 && incomingDraft.replyUname.length > 0) {
            if (
                currentDraft.replyMid > 0 &&
                currentDraft.replyUname.length > 0 &&
                currentDraft.replyMid === incomingDraft.replyMid
            ) {
                return {
                    ...currentDraft,
                    bodyText: this.smartJoinText(currentDraft.bodyText, incomingDraft.bodyText)
                }
            }

            if (currentDraft.replyMid <= 0 && currentDraft.bodyText.trim().length === 0) {
                return {
                    ...incomingDraft
                }
            }

            return {
                ...currentDraft,
                bodyText: this.smartJoinText(
                    currentDraft.bodyText,
                    this.renderComposerDraft(incomingDraft)
                )
            }
        }

        return {
            ...currentDraft,
            bodyText: this.smartJoinText(currentDraft.bodyText, incomingDraft.bodyText)
        }
    }

    private createDanmakuActionPayload(node: HTMLElement): DanmakuActionPayload | null {
        const msgElement = this.getDanmakuMessageElement(node)
        const msgDataset = msgElement?.dataset
        const nodeDataset = node.dataset
        const visibleText = msgElement?.textContent?.replace(/\u00a0/g, ' ') ?? ''
        const fallbackText =
            (msgDataset?.danmaku ?? nodeDataset.danmaku ?? '')?.replace(/\u00a0/g, ' ') ?? ''

        const mentionElement = msgElement?.querySelector<HTMLElement>('.reply-uname[data-uid]')
        const mentionReplyMid = this.parsePositiveInteger(mentionElement?.dataset.uid)
        const datasetReplyMid = this.parsePositiveInteger(
            msgDataset?.replymid ??
                msgDataset?.replyMid ??
                nodeDataset.replymid ??
                nodeDataset.replyMid
        )
        const replyMid = mentionReplyMid || datasetReplyMid
        const replyUname = this.normalizeMentionUname(
            mentionElement?.dataset.uname?.trim() ??
                mentionElement?.textContent ??
                msgDataset?.replyUname?.trim() ??
                msgDataset?.replyuname?.trim() ??
                nodeDataset.replyUname?.trim() ??
                nodeDataset.replyuname?.trim() ??
                ''
        )
        const mentionMystery = this.parseBoolean(mentionElement?.dataset.mystery)
        const datasetMystery = this.parseBoolean(
            msgDataset?.mystery ?? nodeDataset.mystery ?? nodeDataset.replyMystery
        )
        const replyAttr = Number(mentionMystery || datasetMystery)
        const replayDmid =
            replyMid > 0
                ? (msgDataset?.id_str ??
                  msgDataset?.idStr ??
                  nodeDataset.id_str ??
                  nodeDataset.idStr ??
                  '')
                : ''

        const mentionBodyText =
            msgElement && mentionElement
                ? Array.from(msgElement.childNodes ?? [])
                      .filter((child) => child !== mentionElement)
                      .map((child) => child.textContent?.replace(/\u00a0/g, ' ') ?? '')
                      .join('')
                : ''

        let sendContent = ''
        if (replyMid > 0) {
            sendContent = fallbackText || mentionBodyText
        } else {
            sendContent = fallbackText || visibleText
        }
        if (replyMid > 0 && replyUname) {
            const mentionPrefix = `@${replyUname}`
            if (sendContent.startsWith(mentionPrefix)) {
                sendContent = sendContent.slice(mentionPrefix.length)
            }
        }
        if (replyMid > 0 && sendContent.trim().length === 0) {
            sendContent = ''
        }
        if (sendContent.trim().length === 0) {
            if (replyMid <= 0) {
                return null
            }
        }

        const displayContent = visibleText || fallbackText
        if (displayContent.trim().length === 0 && replyMid === 0) {
            return null
        }

        return {
            displayContent,
            sendContent,
            replyMid,
            replyAttr,
            replyUname,
            replayDmid
        }
    }

    private isNativeChatControlPanelVm(value: unknown): value is NativeChatControlPanelVm {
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

    private getFallbackComposerPanel(textarea: HTMLTextAreaElement): NativeChatControlPanelVm {
        const existing = this.fallbackComposerPanels.get(textarea)
        if (existing) {
            existing.chatInput = textarea.value
            return existing
        }

        const panel: NativeChatControlPanelVm = {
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
        this.fallbackComposerPanels.set(textarea, panel)
        return panel
    }

    private getNativeComposerContext(): NativeComposerContext | null {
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
        const container =
            scopedContainer ??
            (typeof textarea?.closest === 'function'
                ? textarea.closest<HTMLElement>('.chat-input-ctnr')
                : null) ??
            panelElement ??
            document.body

        if (!textarea) return null
        const nativePanel = this.isNativeChatControlPanelVm(panelElement?.__vue__)
            ? panelElement.__vue__
            : null
        return {
            panel: nativePanel ?? this.getFallbackComposerPanel(textarea),
            isNativePanel: nativePanel !== null,
            textarea,
            sendControl: this.findNativeSendControl(container),
            container
        }
    }

    private findNativeSendControl(scope: ParentNode): HTMLElement | null {
        const queryRoot =
            typeof (scope as { querySelectorAll?: unknown }).querySelectorAll === 'function'
                ? scope
                : document
        const wrapper = queryRoot.querySelector<HTMLElement>('.send-btn-wrapper')
        if (wrapper) {
            return wrapper
        }

        const candidates = Array.from(queryRoot.querySelectorAll<HTMLButtonElement>('button'))
        const textMatched = candidates.find((button) => button.textContent?.trim() === '发送')
        if (textMatched) {
            return textMatched
        }

        const sendLike = candidates.find((button) => {
            const className = button.className || ''
            const report = button.getAttribute('data-report') || ''
            return /send/i.test(className) || /send/i.test(report)
        })
        if (sendLike) {
            return sendLike
        }

        const fallbackWrapper = document.querySelector<HTMLElement>(
            '.control-panel-ctnr .send-btn-wrapper'
        )
        if (fallbackWrapper) {
            return fallbackWrapper
        }

        return (
            Array.from(document.querySelectorAll<HTMLElement>('.control-panel-ctnr button')).find(
                (button) => button.textContent?.trim() === '发送'
            ) ?? null
        )
    }

    private isNativeSendControlDisabled(control: HTMLElement) {
        const nativeDisabled =
            'disabled' in control && Boolean((control as HTMLButtonElement).disabled)
        return (
            nativeDisabled ||
            control.getAttribute?.('aria-disabled') === 'true' ||
            control.classList?.contains('disabled') === true
        )
    }

    private setNativeChatInputValue(textarea: HTMLTextAreaElement, value: string) {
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

    private applyComposerDraft(context: NativeComposerContext, draft: ComposerDraft): boolean {
        const nextText = this.renderComposerDraft(draft)
        if (!this.isWithinComposerLengthLimit(context.textarea, nextText)) {
            const limit = this.resolveComposerLengthLimit(context.textarea)
            const { notification } = useDiscreteAPI(['notification'])
            notification.error({
                title: '复制失败',
                content: `复制后超出字符数上限 (${limit})`,
                closable: false,
                duration: 3000
            })
            return false
        }

        context.panel.clearAtInfo?.()
        if (draft.replyMid > 0 && draft.replyUname.length > 0) {
            const mentionPrefix = `@${draft.replyUname}`
            context.panel.atUserName = mentionPrefix
            context.panel.tempAtUserName = mentionPrefix
            context.panel.atUid = draft.replyMid
            context.panel.atReplyDmId = draft.replayDmid
            context.panel.atIsMystery = draft.replyAttr > 0
        } else {
            context.panel.atUserName = ''
            context.panel.tempAtUserName = ''
            context.panel.atUid = 0
            context.panel.atReplyDmId = ''
            context.panel.atIsMystery = false
        }
        this.setNativeChatInputValue(context.textarea, nextText)
        return true
    }

    private focusComposerAtTextEnd(textarea: HTMLTextAreaElement) {
        textarea.focus({ preventScroll: true })
        const textEnd = textarea.value.length
        textarea.setSelectionRange(textEnd, textEnd)
    }

    private appendDraftToComposer(incomingDraft: ComposerDraft): boolean {
        const context = this.getNativeComposerContext()
        if (!context) {
            const { message } = useDiscreteAPI(['message'])
            message.error('未找到直播间输入框')
            return false
        }

        const currentDraft = this.readComposerDraft(context.panel, context.textarea)
        const mergedDraft = this.mergeDraftForAppend(currentDraft, incomingDraft)
        if (!this.applyComposerDraft(context, mergedDraft)) return false

        this.focusComposerAtTextEnd(context.textarea)
        return true
    }

    private resolveComposerToolbarRepeatBaseDraft(currentDraft: ComposerDraft): ComposerDraft {
        const shouldResetBase =
            !this.composerToolbarRepeatBaseDraft ||
            !this.composerToolbarRepeatLastAppliedDraft ||
            !this.isSameComposerDraft(currentDraft, this.composerToolbarRepeatLastAppliedDraft)

        if (shouldResetBase) {
            this.composerToolbarRepeatBaseDraft = this.cloneComposerDraft(currentDraft)
            this.composerToolbarRepeatLastAppliedDraft = null
        }

        const repeatBaseDraft = this.composerToolbarRepeatBaseDraft ?? currentDraft
        return this.cloneComposerDraft(repeatBaseDraft)
    }

    private normalizeForDiff(text: string): string {
        return text.trim()
    }

    private isWordLikeChar(char: string): boolean {
        if (char.length === 0) return false
        return /[0-9A-Za-z\u4E00-\u9FFF]/.test(char)
    }

    private isSafePunctuationMutationIndex(text: string, index: number): boolean {
        const leftChar = index > 0 ? text.charAt(index - 1) : ''
        const rightChar = index < text.length - 1 ? text.charAt(index + 1) : ''

        if (this.isWordLikeChar(leftChar) || this.isWordLikeChar(rightChar)) {
            return true
        }

        if (leftChar === ' ' || leftChar === '　' || rightChar === ' ' || rightChar === '　') {
            return true
        }

        return false
    }

    private replaceFirstOutsideSquareBracket(
        text: string,
        matcher: (char: string, index: number, source: string) => boolean,
        replacement: string
    ): string | null {
        let bracketDepth = 0
        for (let index = 0; index < text.length; index += 1) {
            const char = text.charAt(index)
            if (char === '[') {
                bracketDepth += 1
                continue
            }
            if (char === ']') {
                if (bracketDepth > 0) {
                    bracketDepth -= 1
                }
                continue
            }
            if (bracketDepth > 0) {
                continue
            }

            if (!matcher(char, index, text)) {
                continue
            }

            return `${text.slice(0, index)}${replacement}${text.slice(index + 1)}`
        }

        return null
    }

    private replaceFirstOutsideSquareBracketWithReplacer(
        text: string,
        matcher: (char: string, index: number, source: string) => boolean,
        replacement: (char: string, index: number, source: string) => string
    ): string | null {
        let bracketDepth = 0
        for (let index = 0; index < text.length; index += 1) {
            const char = text.charAt(index)
            if (char === '[') {
                bracketDepth += 1
                continue
            }
            if (char === ']') {
                if (bracketDepth > 0) {
                    bracketDepth -= 1
                }
                continue
            }
            if (bracketDepth > 0) {
                continue
            }

            if (!matcher(char, index, text)) {
                continue
            }

            return `${text.slice(0, index)}${replacement(char, index, text)}${text.slice(index + 1)}`
        }

        return null
    }

    private resolveCrybabyHalfwidthRotation(char: string): string | null {
        switch (char) {
            case ' ':
                return ','
            case '.':
                return ','
            case ',':
                return ';'
            case ';':
                return ':'
            case ':':
                return '-'
            case '-':
                return '.'
            default:
                return null
        }
    }

    private buildCrybabyReplacementCandidates(baseBody: string): string[] {
        const candidates: string[] = []
        const seenBodies = new Set([baseBody])
        const pushCandidate = (next: string | null) => {
            if (!next || seenBodies.has(next)) {
                return
            }
            candidates.push(next)
            seenBodies.add(next)
        }

        const normalizedHalfwidthCandidate =
            this.replaceFirstOutsideSquareBracket(baseBody, (char) => char === '　', ' ') ??
            this.replaceFirstOutsideSquareBracket(
                baseBody,
                (char, index, source) =>
                    char === '，' && this.isSafePunctuationMutationIndex(source, index),
                ','
            ) ??
            this.replaceFirstOutsideSquareBracket(
                baseBody,
                (char, index, source) =>
                    char === '。' && this.isSafePunctuationMutationIndex(source, index),
                '.'
            )

        pushCandidate(normalizedHalfwidthCandidate)

        let currentBody = normalizedHalfwidthCandidate ?? baseBody
        for (let step = 0; step < this.crybabySuffixCandidates.length; step += 1) {
            const nextBody = this.replaceFirstOutsideSquareBracketWithReplacer(
                currentBody,
                (char, index, source) =>
                    this.resolveCrybabyHalfwidthRotation(char) !== null &&
                    this.isSafePunctuationMutationIndex(source, index),
                (char) => this.resolveCrybabyHalfwidthRotation(char) ?? char
            )

            if (!nextBody || seenBodies.has(nextBody)) {
                break
            }

            pushCandidate(nextBody)
            currentBody = nextBody
        }

        return candidates
    }

    private isSameComposerDraft(left: ComposerDraft, right: ComposerDraft): boolean {
        return (
            left.bodyText === right.bodyText &&
            left.replyMid === right.replyMid &&
            left.replyAttr === right.replyAttr &&
            left.replyUname === right.replyUname &&
            left.replayDmid === right.replayDmid
        )
    }

    private cloneComposerDraft(draft: ComposerDraft): ComposerDraft {
        return {
            ...draft
        }
    }

    private buildCrybabyDraftCycle(
        baseDraft: ComposerDraft,
        textarea: HTMLTextAreaElement
    ): ComposerDraft[] {
        const baseBody = baseDraft.bodyText
        const baseNormalized = this.normalizeForDiff(baseBody)
        if (baseNormalized.length === 0) {
            return []
        }

        const maxLength = this.resolveComposerLengthLimit(textarea)
        const bodyCandidates = this.crybabySuffixCandidates
            .map((suffix) => this.smartJoinText(baseBody, suffix))
            .filter(
                (bodyText, index, candidates) =>
                    this.normalizeForDiff(bodyText) !== baseNormalized &&
                    candidates.indexOf(bodyText) === index
            )
            .filter((bodyText) => {
                const draft: ComposerDraft = {
                    ...baseDraft,
                    bodyText
                }
                return getDanmakuLength(this.renderComposerDraft(draft)) <= maxLength
            })

        const finalBodyCycle =
            bodyCandidates.length > 0
                ? bodyCandidates
                : this.buildCrybabyReplacementCandidates(baseBody)

        const cycleDrafts = [baseBody, ...finalBodyCycle].map((bodyText) => ({
            ...baseDraft,
            bodyText
        }))

        return cycleDrafts.filter(
            (draft, index, drafts) =>
                drafts.findIndex((candidate) => this.isSameComposerDraft(candidate, draft)) ===
                index
        )
    }

    private createCrybabyDraft(
        lastDraft: ComposerDraft,
        textarea: HTMLTextAreaElement
    ): ComposerDraft | null {
        const currentCycle = this.crybabyDraftCycle
        let cycleIndex = currentCycle.findIndex((draft) =>
            this.isSameComposerDraft(draft, lastDraft)
        )

        if (cycleIndex < 0) {
            this.crybabyDraftCycle = this.buildCrybabyDraftCycle(lastDraft, textarea)
            cycleIndex = this.crybabyDraftCycle.findIndex((draft) =>
                this.isSameComposerDraft(draft, lastDraft)
            )
        }

        if (this.crybabyDraftCycle.length <= 1 || cycleIndex < 0) {
            this.resetCrybabyDraftCycle()
            return null
        }

        const nextIndex = (cycleIndex + 1) % this.crybabyDraftCycle.length
        return this.cloneComposerDraft(this.crybabyDraftCycle[nextIndex])
    }

    private disableCrybabyWithNotice() {
        this.config.crybabyEnabled = false
        this.resetCrybabyDraftCycle()
        this.updateCrybabyToggleState()
        const { notification } = useDiscreteAPI(['notification'])
        notification.info({
            title: 'Crybaby 自动装填已关闭',
            content: '无法生成不同弹幕',
            closable: false,
            duration: 3000
        })
    }

    private lockNativeSend(durationMs: number) {
        this.sendLockUntil = Math.max(this.sendLockUntil, Date.now() + durationMs)
    }

    private isNativeSendLocked(): boolean {
        return Date.now() < this.sendLockUntil
    }

    private blockNativeSend(event: Event) {
        event.preventDefault()
        event.stopPropagation()
        if (
            'stopImmediatePropagation' in event &&
            typeof event.stopImmediatePropagation === 'function'
        ) {
            event.stopImmediatePropagation()
        }

        const now = Date.now()
        if (now - this.sendLockToastAt < this.sendLockToastCooldownMs) {
            return
        }

        this.sendLockToastAt = now
        const { notification } = useDiscreteAPI(['notification'])
        notification.info({
            title: 'Crybaby 自动装填正在冷却',
            content: '请稍后尝试发送',
            closable: false,
            duration: 3000
        })
    }

    private captureUserSendIntent(context: NativeComposerContext, isTrusted: boolean) {
        this.resetComposerToolbarRepeatState()
        if (!this.config.crybabyEnabled) return
        if (!isTrusted || this.internalSendGuard) return

        const draft = this.readComposerDraft(context.panel, context.textarea)
        if (!this.canDraftBeSent(draft)) {
            return
        }

        const intentId = this.sendIntentCounter + 1
        this.sendIntentCounter = intentId
        this.pendingSendIntent = {
            id: intentId,
            draft
        }

        if (this.pendingSendIntentTimer !== null) {
            window.clearTimeout(this.pendingSendIntentTimer)
        }

        this.pendingSendIntentTimer = window.setTimeout(() => {
            this.pendingSendIntentTimer = null
            this.handlePendingSendIntent(intentId)
        }, 120)
    }

    private handlePendingSendIntent(intentId: number) {
        if (!this.config.enable || !this.config.crybabyEnabled) {
            this.clearPendingSendIntent()
            return
        }

        const pending = this.pendingSendIntent
        if (!pending || pending.id !== intentId) {
            return
        }

        this.pendingSendIntent = null
        const context = this.getNativeComposerContext()
        if (!context) {
            return
        }

        if (context.textarea.value.trim().length > 0) {
            return
        }

        const nextDraft = this.createCrybabyDraft(pending.draft, context.textarea)
        if (!nextDraft) {
            this.disableCrybabyWithNotice()
            return
        }

        if (!this.applyComposerDraft(context, nextDraft)) {
            this.disableCrybabyWithNotice()
            return
        }

        this.lockNativeSend(this.sendLockDurationMs)
    }

    private bindNativeComposerListeners() {
        if (this.nativeComposerListenersBound) return
        this.nativeComposerListenersBound = true
        document.addEventListener('click', this.handleNativeSendClickCapture, true)
        document.addEventListener(
            'mousedown',
            this.handleNativeComposerActionMouseDownCapture,
            true
        )
        document.addEventListener('keydown', this.handleNativeSendKeydownCapture, true)
        document.addEventListener('input', this.handleNativeComposerInput, true)
    }

    private unbindNativeComposerListeners() {
        if (!this.nativeComposerListenersBound) return
        this.nativeComposerListenersBound = false
        document.removeEventListener('click', this.handleNativeSendClickCapture, true)
        document.removeEventListener(
            'mousedown',
            this.handleNativeComposerActionMouseDownCapture,
            true
        )
        document.removeEventListener('keydown', this.handleNativeSendKeydownCapture, true)
        document.removeEventListener('input', this.handleNativeComposerInput, true)
    }

    private readonly handleNativeComposerActionMouseDownCapture = (event: Event) => {
        if (!this.config.enable) return

        const target = event.target
        if (!(target instanceof Element)) return

        const composerHost = target.closest<HTMLElement>('.chat-input-ctnr')
        const actionTarget = target.closest<HTMLElement>(this.composerFocusGuardSelector)
        if (!composerHost || !actionTarget || !composerHost.contains(actionTarget)) return

        event.preventDefault()
    }

    private readonly handleNativeComposerInput = (event: Event) => {
        const target = event.target
        if (!(target instanceof HTMLTextAreaElement) || !target.matches('textarea.chat-input')) {
            return
        }
        this.updateComposerToolbarState()
    }

    private readonly handleNativeSendClickCapture = (event: Event) => {
        if (!this.config.enable) return
        const context = this.getNativeComposerContext()
        if (!context) return

        const target = event.target
        if (
            !context.sendControl ||
            !(target instanceof Node) ||
            !context.sendControl.contains(target)
        ) {
            return
        }

        if (this.isNativeSendLocked()) {
            this.blockNativeSend(event)
            return
        }

        this.captureUserSendIntent(context, event.isTrusted)
    }

    private readonly handleNativeSendKeydownCapture = (event: Event) => {
        if (!this.config.enable || !(event instanceof KeyboardEvent)) return
        if (
            event.key !== 'Enter' ||
            event.shiftKey ||
            event.ctrlKey ||
            event.altKey ||
            event.metaKey
        ) {
            return
        }
        if (event.isComposing) return

        const context = this.getNativeComposerContext()
        if (!context || event.target !== context.textarea) return

        if (this.isNativeSendLocked()) {
            this.blockNativeSend(event)
            return
        }

        this.captureUserSendIntent(context, event.isTrusted)
    }

    private buildNativeMentionMessage(payload: DanmakuActionPayload) {
        const bodyText = payload.sendContent.startsWith(' ')
            ? payload.sendContent
            : ` ${payload.sendContent}`
        return `@${payload.replyUname}${bodyText}`
    }

    private shouldRestoreNativeChatComposer(state: NativeChatComposerState) {
        if (state.text.length > 0) return true
        if (state.atUserName.length > 0 || state.tempAtUserName.length > 0) return true
        return typeof state.atUid === 'number' && state.atUid > 0
    }

    private restoreNativeChatComposer(state: NativeChatComposerState) {
        const context = this.getNativeComposerContext()
        if (!context) return

        context.panel.clearAtInfo?.()
        context.panel.atUserName = state.atUserName
        context.panel.tempAtUserName = state.tempAtUserName
        context.panel.atUid = state.atUid
        context.panel.atReplyDmId = state.atReplyDmId
        context.panel.atIsMystery = state.atIsMystery
        this.setNativeChatInputValue(context.textarea, state.text)
    }

    private waitForNextFrame() {
        return new Promise<void>((resolve) => {
            window.requestAnimationFrame(() => resolve())
        })
    }

    private async sendStructuredMentionWithNativeComposer(payload: DanmakuActionPayload) {
        if (
            payload.replyMid <= 0 ||
            !payload.replyUname ||
            payload.sendContent.trim().length === 0
        ) {
            return false
        }

        const context = this.getNativeComposerContext()
        if (
            !context?.isNativePanel ||
            !context.sendControl ||
            this.isNativeSendControlDisabled(context.sendControl)
        ) {
            return false
        }

        const previousState: NativeChatComposerState = {
            text: context.textarea.value,
            atUserName: context.panel.atUserName,
            tempAtUserName: context.panel.tempAtUserName,
            atUid: context.panel.atUid,
            atReplyDmId: context.panel.atReplyDmId,
            atIsMystery: context.panel.atIsMystery
        }

        const mentionPrefix = `@${payload.replyUname}`
        context.panel.clearAtInfo?.()
        context.panel.atUserName = mentionPrefix
        context.panel.tempAtUserName = mentionPrefix
        context.panel.atUid = payload.replyMid
        context.panel.atReplyDmId = payload.replayDmid
        context.panel.atIsMystery = payload.replyAttr > 0
        this.setNativeChatInputValue(context.textarea, this.buildNativeMentionMessage(payload))
        await this.waitForNextFrame()

        this.internalSendGuard = true
        try {
            context.sendControl.click()
        } finally {
            window.setTimeout(() => {
                this.internalSendGuard = false
            }, 0)
        }

        if (this.shouldRestoreNativeChatComposer(previousState)) {
            window.setTimeout(() => {
                const latestContext = this.getNativeComposerContext()
                if (!latestContext) return
                if (latestContext.textarea.value.trim().length > 0) {
                    return
                }
                this.restoreNativeChatComposer(previousState)
            }, 120)
        }

        return true
    }

    private createInlineActionButton(
        iconSvg: string,
        label: string,
        onClick: (event: MouseEvent) => void,
        buttonClass?: string
    ) {
        const button = document.createElement('button')
        button.type = 'button'
        button.ariaLabel = label
        button.classList.add(this.inlineActionButtonClass)
        if (buttonClass) {
            button.classList.add(buttonClass)
        }

        const icon = createSvgIconElement(iconSvg, [this.inlineActionIconClass])
        if (icon) {
            button.appendChild(icon)
        }

        button.addEventListener('click', onClick)

        return button
    }

    private getHostToolbarMountPoint() {
        const host = this.hostToolbarContainerSelectors
            .map((selector) => document.querySelector<HTMLElement>(selector))
            .find((element): element is HTMLElement => Boolean(element))
        if (!host) return null

        const appButton = host.querySelector<HTMLButtonElement>(`.${APP_HOST_BUTTON_CLASS}`)
        const appButtonItem =
            appButton?.closest<HTMLElement>(`.${APP_HOST_TOOLBAR_ITEM_CLASS}`) ?? appButton ?? null
        return {
            host,
            appButton,
            appButtonItem,
            composerHost: document.querySelector<HTMLElement>('.chat-input-ctnr'),
            composerActionsAnchor:
                document.querySelector<HTMLElement>('.chat-input-ctnr .emoticons-panel') ?? null
        }
    }

    private syncHostToolbarColor() {
        if (this.composerToolbarItems.length === 0) return
        const appButton = document.querySelector<HTMLButtonElement>(`.${APP_HOST_BUTTON_CLASS}`)
        if (!appButton) return

        const colorToken = appButton.style.getPropertyValue('--hazelspam-host-button-color').trim()
        const resolvedColor = colorToken || window.getComputedStyle(appButton).color || '#C9CCD0'
        this.composerToolbarItems.forEach(({ root }) => {
            if (
                root.style.getPropertyValue('--hazelspam-host-button-color').trim() ===
                resolvedColor
            ) {
                return
            }
            root.style.setProperty('--hazelspam-host-button-color', resolvedColor)
        })
    }

    private stripHostToolbarButtonInlineStyles(button: HTMLButtonElement) {
        ;[
            'position',
            'display',
            'align-items',
            'justify-content',
            'width',
            'height',
            'padding',
            'border',
            'background',
            'color',
            'cursor',
            'margin-left'
        ].forEach((property) => button.style.removeProperty(property))
    }

    private normalizeComposerToolbarItemElement(toolbarItem: HTMLDivElement, title: string) {
        toolbarItem.classList.add(APP_HOST_TOOLBAR_ITEM_CLASS, this.composerToolbarItemClass)
        toolbarItem.removeAttribute('title')
        ;['display', 'align-items', 'margin-left', 'column-gap'].forEach((property) =>
            toolbarItem.style.removeProperty(property)
        )

        toolbarItem
            .querySelectorAll<HTMLButtonElement>(`.${this.composerToolbarButtonClass}`)
            .forEach((button) => {
                button.classList.add(APP_HOST_TOOLBAR_BUTTON_CLASS)
                if (button.ariaLabel !== title) {
                    button.ariaLabel = title
                }
                this.stripHostToolbarButtonInlineStyles(button)
            })
    }

    private createHostToolbarItem(
        svgMarkup: string,
        label: string,
        onClick: (event: MouseEvent) => void
    ): HostToolbarItemRef {
        const root = document.createElement('div')
        const button = document.createElement('button')
        button.type = 'button'
        button.ariaLabel = label
        button.classList.add(this.composerToolbarButtonClass, APP_HOST_TOOLBAR_BUTTON_CLASS)

        const iconWrapper = createSvgIconWrapper(svgMarkup, APP_HOST_TOOLBAR_ICON_WRAPPER_CLASS, [
            APP_HOST_TOOLBAR_ICON_CLASS,
            this.composerToolbarIconClass
        ])
        if (!iconWrapper) {
            const fallbackWrapper = document.createElement('div')
            fallbackWrapper.classList.add(APP_HOST_TOOLBAR_ICON_WRAPPER_CLASS)
            button.append(fallbackWrapper)
        } else {
            button.append(iconWrapper)
        }

        button.addEventListener('click', onClick)
        root.append(button)
        this.normalizeComposerToolbarItemElement(root, label)
        return {
            root,
            button
        }
    }

    private mountHostToolbarItemsBefore(
        host: HTMLElement,
        insertBefore: Element,
        items: HTMLDivElement[]
    ) {
        let nextElement: Element = insertBefore
        for (const item of [...items].reverse()) {
            if (item.parentElement !== host || item.nextElementSibling !== nextElement) {
                host.insertBefore(item, nextElement)
            }
            nextElement = item
        }
    }

    private mountComposerToolbar() {
        if (!this.config.enable) return

        const mountPoint = this.getHostToolbarMountPoint()
        if (!mountPoint) return
        const textarea =
            mountPoint.composerHost?.querySelector<HTMLTextAreaElement>('textarea.chat-input')
        if (textarea && textarea.placeholder !== this.nativeComposerPlaceholder) {
            textarea.placeholder = this.nativeComposerPlaceholder
        }
        const appButtonItem = mountPoint.appButtonItem
        if (!appButtonItem) return
        if (mountPoint.composerHost) {
            mountPoint.composerHost.dataset.hazelspamComposerActions =
                mountPoint.composerHost.querySelector('.send-btn-wrapper') ? 'stacked' : 'inline'
        }

        if (this.composerToolbarItems.length > 0) {
            this.composerToolbarItems.forEach(({ root, button }) => {
                this.normalizeComposerToolbarItemElement(root, button.ariaLabel || '')
            })
            const [crybabyItem, repeatItem, clearItem] = this.composerToolbarItems
            if (
                crybabyItem &&
                (crybabyItem.root.parentElement !== mountPoint.host ||
                    crybabyItem.root.nextElementSibling !== appButtonItem)
            ) {
                mountPoint.host.insertBefore(crybabyItem.root, appButtonItem)
            }
            if (mountPoint.composerHost && mountPoint.composerActionsAnchor) {
                this.mountHostToolbarItemsBefore(
                    mountPoint.composerHost,
                    mountPoint.composerActionsAnchor,
                    [repeatItem, clearItem].flatMap((item) => (item ? [item.root] : []))
                )
            }
            this.syncHostToolbarColor()
            this.updateComposerToolbarState()
            return
        }

        document
            .querySelectorAll(`.${this.composerToolbarItemClass}`)
            .forEach((element) => element.remove())

        const crybabyItem = this.createHostToolbarItem(
            CRYBABY_INACTIVE_SVG,
            '切换 Crybaby 模式',
            (event) => {
                event.stopPropagation()
                this.config.crybabyEnabled = !this.config.crybabyEnabled
                this.resetCrybabyDraftCycle()
                this.updateCrybabyToggleState()
                const { message } = useDiscreteAPI(['message'])
                message.info(
                    this.config.crybabyEnabled ? 'Crybaby 自动装填已开启' : 'Crybaby 自动装填已关闭'
                )
            }
        )
        crybabyItem.button.dataset.hazelspamToolbarAction = 'crybaby'
        crybabyItem.root.dataset.hazelspamToolbarAction = 'crybaby'

        const repeatItem = this.createHostToolbarItem(
            TOOLBAR_REPEAT_SVG,
            '增加重复弹幕',
            (event) => {
                event.stopPropagation()
                void this.repeatFromComposerToolbar()
            }
        )
        repeatItem.button.dataset.hazelspamToolbarAction = 'repeat'
        repeatItem.root.dataset.hazelspamToolbarAction = 'repeat'

        const clearItem = this.createHostToolbarItem(TOOLBAR_CLEAR_SVG, '清空输入框', (event) => {
            event.stopPropagation()
            this.clearComposerInput()
        })
        clearItem.button.dataset.hazelspamToolbarAction = 'clear'
        clearItem.root.dataset.hazelspamToolbarAction = 'clear'

        this.composerToolbarItems = [crybabyItem, repeatItem, clearItem]
        mountPoint.host.insertBefore(crybabyItem.root, appButtonItem)
        if (mountPoint.composerHost && mountPoint.composerActionsAnchor) {
            this.mountHostToolbarItemsBefore(
                mountPoint.composerHost,
                mountPoint.composerActionsAnchor,
                [repeatItem.root, clearItem.root]
            )
        }

        this.crybabyToggleButton = crybabyItem.button
        this.updateCrybabyToggleState()
        this.updateComposerToolbarState()
        this.syncHostToolbarColor()
    }

    private updateComposerToolbarState() {
        const context = this.getNativeComposerContext()
        const hasDraft = Boolean(
            context && this.canDraftBeSent(this.readComposerDraft(context.panel, context.textarea))
        )
        const repeatButton = this.composerToolbarItems[1]?.button
        const clearButton = this.composerToolbarItems[2]?.button
        if (repeatButton) repeatButton.disabled = !hasDraft
        if (clearButton) clearButton.disabled = !hasDraft
    }

    private updateCrybabyToggleState() {
        const active = Boolean(this.config.crybabyEnabled)
        const activeValue = String(active)
        document.querySelectorAll<HTMLElement>('.chat-input-ctnr').forEach((element) => {
            if (element.dataset.hazelspamCrybabyActive !== activeValue) {
                element.dataset.hazelspamCrybabyActive = activeValue
            }
        })
        if (!this.crybabyToggleButton) return
        if (this.crybabyToggleButton.getAttribute('aria-pressed') !== activeValue) {
            this.crybabyToggleButton.setAttribute('aria-pressed', activeValue)
        }
        if (
            this.crybabyToggleActiveState === active &&
            this.crybabyToggleButton.querySelector(`.${this.composerToolbarIconClass}`)
        ) {
            return
        }
        const iconWrapper = createSvgIconWrapper(
            active ? CRYBABY_ACTIVE_SVG : CRYBABY_INACTIVE_SVG,
            APP_HOST_TOOLBAR_ICON_WRAPPER_CLASS,
            [APP_HOST_TOOLBAR_ICON_CLASS, this.composerToolbarIconClass]
        )
        this.crybabyToggleButton.replaceChildren()
        if (iconWrapper) {
            this.crybabyToggleButton.append(iconWrapper)
        }
        this.crybabyToggleActiveState = active
    }

    private ensureComposerEnhancements() {
        if (!this.config.enable) return

        this.bindNativeComposerListeners()
        this.mountComposerToolbar()
        if (this.waitForComposerAreaTimer !== null) return

        this.waitForComposerAreaTimer = window.setInterval(() => {
            if (!this.config.enable) return
            this.mountComposerToolbar()
            this.updateCrybabyToggleState()
            this.updateComposerToolbarState()
            this.syncHostToolbarColor()
        }, 500)
    }

    private clearComposerInput() {
        const context = this.getNativeComposerContext()
        if (!context) return

        this.resetComposerToolbarRepeatState()
        context.panel.clearAtInfo?.()
        context.panel.atUserName = ''
        context.panel.tempAtUserName = ''
        context.panel.atUid = 0
        context.panel.atReplyDmId = ''
        context.panel.atIsMystery = false
        this.setNativeChatInputValue(context.textarea, '')
    }

    private async repeatFromComposerToolbar() {
        const context = this.getNativeComposerContext()
        if (!context) return

        const currentDraft = this.readComposerDraft(context.panel, context.textarea)
        if (!this.canDraftBeSent(currentDraft)) {
            this.resetComposerToolbarRepeatState()
            const { notification } = useDiscreteAPI(['notification'])
            notification.error({
                title: '增加重复弹幕失败',
                content: '未获取到有效内容',
                closable: false,
                duration: 3000
            })
            return
        }

        const repeatBaseDraft = this.resolveComposerToolbarRepeatBaseDraft(currentDraft)
        const mergedDraft = this.mergeDraftForAppend(currentDraft, repeatBaseDraft)
        if (!this.applyComposerDraft(context, mergedDraft)) {
            return
        }

        this.composerToolbarRepeatLastAppliedDraft = this.cloneComposerDraft(mergedDraft)
    }

    private async copyPayloadToClipboardAndComposer(payload: DanmakuActionPayload) {
        if (payload.displayContent.trim().length === 0) return
        await this.dmCopy(payload.displayContent)
        this.resetComposerToolbarRepeatState()
        this.appendDraftToComposer(this.toComposerDraft(payload))
    }

    private renderDirectly(node: HTMLElement) {
        if (this.isEmotionDanmakuItem(node)) {
            this.renderEmotionDirectly(node)
            return
        }

        const payload = this.createDanmakuActionPayload(node)
        if (!payload) return

        const msgEle = this.getDanmakuMessageElement(node)
        if (!msgEle) return
        if (node.querySelector(`.${this.actionGroupClass}`)) return

        const btnContainer = document.createElement('div')
        btnContainer.classList.add(this.actionGroupClass)

        const copyButton = this.createInlineActionButton(INLINE_COPY_SVG, '复制弹幕', (e) => {
            e.stopPropagation()
            void this.copyPayloadToClipboardAndComposer(payload)
        })
        copyButton.addEventListener('mousedown', (event) => event.preventDefault())

        const repeatButton = this.createInlineActionButton(INLINE_REPEAT_SVG, '弹幕 +1', (e) => {
            e.stopPropagation()
            void this.dmRepeat(node, payload)
        })

        btnContainer.append(copyButton, repeatButton)
        msgEle.after(btnContainer)
    }

    private renderEmotionDirectly(node: HTMLElement) {
        const payload = this.createEmotionDanmakuPayload(node)
        if (!payload) return

        const msgEle = this.getDanmakuMessageElement(node)
        if (!msgEle || node.querySelector(`.${this.actionGroupClass}`)) return

        const btnContainer = document.createElement('div')
        btnContainer.classList.add(this.actionGroupClass)
        const repeatButton = this.createInlineActionButton(
            INLINE_REPEAT_SVG,
            '表情弹幕 +1',
            (e) => {
                e.stopPropagation()
                void this.dmRepeatEmotion(payload)
            }
        )

        btnContainer.append(repeatButton)
        msgEle.after(btnContainer)
    }

    private async dmRepeatEmotion(payload: EmotionDanmakuPayload) {
        const roomid = useBiliStore().bilibiliLive?.ROOMID
        const { notification } = useDiscreteAPI(['notification'])
        if (!roomid) {
            notification.error({
                title: '发送失败',
                content: '未获取到直播间信息，请刷新页面重试。',
                closable: false,
                duration: 3000
            })
            return
        }

        try {
            const response = payload.sendAsText
                ? await BILIAPI.sendMsg(payload.sendContent, roomid)
                : await BILIAPI.sendEmotion(payload.sendContent, roomid)
            if (response.code === 0) {
                this.logger.log(`表情弹幕 ${payload.displayContent} 发送成功`, response)
                notification.success({
                    title: '发送成功',
                    content: `内容：${payload.displayContent}`,
                    closable: false,
                    duration: 2500
                })
                return
            }

            this.logger.error(`表情弹幕 ${payload.displayContent} 发送失败`, response)
            notification.error({
                title: String(response.message ?? '发送失败'),
                content: `内容：${payload.displayContent}`,
                closable: false,
                duration: 3000
            })
        } catch (error) {
            this.logger.error(`表情弹幕 ${payload.displayContent} 发送失败`, error)
            notification.error({
                title: '发送失败',
                content: `内容：${payload.displayContent}`,
                closable: false,
                duration: 3000
            })
        }
    }

    private async dmRepeat(_sourceNode: HTMLElement | null, payload: DanmakuActionPayload) {
        const sendContent = payload.sendContent
        if (sendContent.trim().length === 0) return
        const displayContent = payload.displayContent || sendContent
        const replyUnameForSend = payload.replyMid > 0 ? '' : payload.replyUname

        const { notification } = useDiscreteAPI(['notification'])
        if (await this.sendStructuredMentionWithNativeComposer(payload)) {
            this.logger.log(`弹幕 ${displayContent} 已通过原生输入框发送`)
            return
        }

        const roomid = useBiliStore().bilibiliLive?.ROOMID
        if (!roomid) {
            notification.error({
                title: '发送失败',
                content: '未获取到直播间信息，请刷新页面重试。',
                closable: false,
                duration: 3000
            })
            return
        }

        try {
            const response = await BILIAPI.sendMsg(
                sendContent,
                roomid,
                0,
                16777215,
                1,
                0,
                0,
                payload.replyMid,
                payload.replyAttr,
                payload.replayDmid,
                { appId: 100, platform: 5 },
                0,
                replyUnameForSend
            )
            if (response.code === 0) {
                this.logger.log(`弹幕 ${displayContent} 发送成功`, response)
                notification.success({
                    title: '发送成功',
                    content: `内容：${displayContent}`,
                    closable: false,
                    duration: 2500
                })
            } else {
                this.logger.error(`弹幕 ${displayContent} 发送失败`, response)
                notification.error({
                    title: String(response.message ?? '发送失败'),
                    content: `内容：${displayContent}`,
                    closable: false,
                    duration: 3000
                })
            }
        } catch (error) {
            this.logger.error(`弹幕 ${displayContent} 发送失败`, error)
            notification.error({
                title: '发送失败',
                content: `内容：${displayContent}`,
                closable: false,
                duration: 3000
            })
        }
    }

    private async dmCopy(msg: string) {
        const content = msg
        if (content.trim().length === 0) return

        try {
            await navigator.clipboard.writeText(content)
        } catch (error) {
            this.logger.log('复制到剪切板失败', error)
            const { notification } = useDiscreteAPI(['notification'])
            notification.error({
                title: '复制失败',
                content: '没有写入剪贴板的权限',
                closable: false,
                duration: 3000
            })
        }
    }

    public async run() {
        this.watchConfigState()
        this.ensureDanmakuObserver()
    }
}

export default DanmakuActionsModule
