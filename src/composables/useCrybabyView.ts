import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue'
import {
    CRYBABY_TOOLBAR_SVG,
    TOOLBAR_CLEAR_SVG,
    TOOLBAR_REPEAT_SVG
} from '@/constants/danmakuActionIcons'
import { useBiliStore } from '@/stores/useBiliStore'
import { useModuleStore } from '@/stores/useModuleStore'
import { useUIStore } from '@/stores/useUIStore'
import { useDiscreteAPI } from '@/utils/ui'
import { getDanmakuLength } from '@/utils/danmakuLength'
import {
    canDraftBeSent,
    cloneComposerDraft,
    isSameComposerDraft,
    mergeDraftForAppend,
    type ComposerDraft
} from '@/utils/danmaku/composerDraft'
import { buildCrybabyDraftCycle } from '@/utils/danmaku/crybabyCycle'
import { HostComposerAdapter, type HostComposerContext } from '@/utils/dom/hostComposer'

type EditorActionTone = 'surface' | 'primary' | 'dangerSurface'

export type CrybabyEditorAction = {
    id: 'crybaby' | 'repeat' | 'clear'
    label: string
    iconSvg: string
    tone: EditorActionTone
    disabled: boolean
    allowClickWhenDisabled?: boolean
    active?: boolean
    onClick: () => void
    onDisabledClick?: () => void
}

const SEND_LOCK_DURATION_MS = 1000
const SEND_LOCK_TOAST_COOLDOWN_MS = 900
const hostComposer = new HostComposerAdapter()

const toHostToolbarIconMarkup = (svgMarkup: string) =>
    svgMarkup.includes('class="hazelspam-host-toolbar-icon"')
        ? svgMarkup
        : svgMarkup.replace('<svg ', '<svg class="hazelspam-host-toolbar-icon" ')

const CRYBABY_EDITOR_SVG = toHostToolbarIconMarkup(CRYBABY_TOOLBAR_SVG)
const TOOLBAR_REPEAT_EDITOR_SVG = toHostToolbarIconMarkup(TOOLBAR_REPEAT_SVG)
const TOOLBAR_CLEAR_EDITOR_SVG = toHostToolbarIconMarkup(TOOLBAR_CLEAR_SVG)

export const useCrybabyView = () => {
    const biliStore = useBiliStore()
    const moduleStore = useModuleStore()
    const uiStore = useUIStore()
    const { message, notification } = useDiscreteAPI(['message', 'notification'])

    const isNativeComposerReady = ref(false)
    const composerText = ref('')
    const composerLengthLimit = ref(
        hostComposer.resolveLengthLimit(null, biliStore.danmakuLengthLimit)
    )

    let syncTimer: number | null = null
    let boundTextarea: HTMLTextAreaElement | null = null
    let shouldSkipComposerTextWatch = false
    let repeatBaseDraft: ComposerDraft | null = null
    let repeatLastAppliedDraft: ComposerDraft | null = null
    let crybabyDraftCycle: ComposerDraft[] = []
    let sendLockUntil = 0
    let sendLockToastAt = 0

    const isCrybabyModeEnabled = computed({
        get: () => moduleStore.moduleConfig.settings.danmakuActions.enable,
        set: (value: boolean) => {
            moduleStore.moduleConfig.settings.danmakuActions.enable = value
        }
    })

    const isCrybabyAutoFillEnabled = computed(
        () => moduleStore.moduleConfig.settings.danmakuActions.crybabyEnabled
    )
    const generalEmojiEmoticons = computed(
        () => biliStore.emotionData.find((item) => item.pkg_id === 100)?.emoticons ?? []
    )

    const composerCharacterCount = computed(() => getDanmakuLength(composerText.value))

    const syncComposerTextFromNative = (value: string) => {
        if (composerText.value === value) {
            return
        }

        shouldSkipComposerTextWatch = true
        composerText.value = value
    }

    const detachNativeTextareaListener = () => {
        if (!boundTextarea) return
        boundTextarea.removeEventListener('input', handleNativeTextareaInput)
        boundTextarea.removeEventListener('change', handleNativeTextareaInput)
        boundTextarea = null
    }

    const handleNativeTextareaInput = (event: Event) => {
        const target = event.target
        if (!(target instanceof HTMLTextAreaElement)) {
            return
        }

        composerLengthLimit.value = hostComposer.resolveLengthLimit(
            target,
            biliStore.danmakuLengthLimit,
            target.closest<HTMLElement>('.chat-input-ctnr')
        )
        isNativeComposerReady.value = true
        syncComposerTextFromNative(target.value)
    }

    const refreshNativeComposerBinding = () => {
        const context = hostComposer.getContext()
        if (!context) {
            isNativeComposerReady.value = false
            composerLengthLimit.value = hostComposer.resolveLengthLimit(
                null,
                biliStore.danmakuLengthLimit
            )
            detachNativeTextareaListener()
            return
        }

        isNativeComposerReady.value = true
        composerLengthLimit.value = hostComposer.resolveLengthLimit(
            context.textarea,
            biliStore.danmakuLengthLimit,
            context.container
        )

        if (boundTextarea !== context.textarea) {
            detachNativeTextareaListener()
            boundTextarea = context.textarea
            boundTextarea.addEventListener('input', handleNativeTextareaInput)
            boundTextarea.addEventListener('change', handleNativeTextareaInput)
        }

        syncComposerTextFromNative(context.textarea.value)
    }

    const startComposerSync = () => {
        refreshNativeComposerBinding()
        if (syncTimer !== null) return

        syncTimer = window.setInterval(() => {
            refreshNativeComposerBinding()
        }, 500)
    }

    const stopComposerSync = () => {
        if (syncTimer !== null) {
            window.clearInterval(syncTimer)
            syncTimer = null
        }
        detachNativeTextareaListener()
    }

    const resetRepeatDraftState = () => {
        repeatBaseDraft = null
        repeatLastAppliedDraft = null
    }

    const resetCrybabyDraftCycle = () => {
        crybabyDraftCycle = []
    }

    const createCrybabyDraft = (lastDraft: ComposerDraft, textarea: HTMLTextAreaElement) => {
        let cycleIndex = crybabyDraftCycle.findIndex((draft) =>
            isSameComposerDraft(draft, lastDraft)
        )

        if (cycleIndex < 0) {
            crybabyDraftCycle = buildCrybabyDraftCycle(
                lastDraft,
                hostComposer.resolveLengthLimit(textarea, biliStore.danmakuLengthLimit)
            )
            cycleIndex = crybabyDraftCycle.findIndex((draft) =>
                isSameComposerDraft(draft, lastDraft)
            )
        }

        if (crybabyDraftCycle.length <= 1 || cycleIndex < 0) {
            resetCrybabyDraftCycle()
            return null
        }

        const nextIndex = (cycleIndex + 1) % crybabyDraftCycle.length
        return cloneComposerDraft(crybabyDraftCycle[nextIndex])
    }

    const disableCrybabyWithNotice = () => {
        moduleStore.moduleConfig.settings.danmakuActions.crybabyEnabled = false
        resetCrybabyDraftCycle()
        notification.info({
            title: 'Crybaby 自动装填已关闭',
            content: '无法生成不同弹幕',
            closable: false,
            duration: 3000
        })
    }

    const applyComposerDraft = (
        context: HostComposerContext,
        draft: ComposerDraft,
        overflowTitle: string
    ) => {
        const result = hostComposer.writeDraft(context, draft, biliStore.danmakuLengthLimit)
        if (!result.success) {
            notification.error({
                title: overflowTitle,
                content: `内容超出字符数上限 (${result.limit})`,
                closable: false,
                duration: 3000
            })
            return false
        }
        syncComposerTextFromNative(result.text)
        return true
    }

    const applyPlainComposerText = (nextValue: string) => {
        const context = hostComposer.getContext()
        if (!context) {
            isNativeComposerReady.value = false
            return
        }

        composerLengthLimit.value = hostComposer.resolveLengthLimit(
            context.textarea,
            biliStore.danmakuLengthLimit,
            context.container
        )

        const currentDraft = hostComposer.readDraft(context.panel, context.textarea)
        const mentionPrefix =
            currentDraft.replyUname.length > 0 ? `@${currentDraft.replyUname}` : ''
        const shouldKeepReplyState =
            currentDraft.replyMid > 0 &&
            mentionPrefix.length > 0 &&
            nextValue.startsWith(mentionPrefix)

        if (!shouldKeepReplyState) {
            hostComposer.clearReplyState(context.panel)
        }

        if (context.textarea.value === nextValue) {
            return
        }

        hostComposer.setInputValue(context.textarea, nextValue)
    }

    const resolveRepeatBaseDraft = (currentDraft: ComposerDraft) => {
        const shouldResetBase =
            !repeatBaseDraft ||
            !repeatLastAppliedDraft ||
            !isSameComposerDraft(currentDraft, repeatLastAppliedDraft)

        if (shouldResetBase) {
            repeatBaseDraft = cloneComposerDraft(currentDraft)
            repeatLastAppliedDraft = null
        }

        return cloneComposerDraft(repeatBaseDraft ?? currentDraft)
    }

    const toggleCrybabyAutoFill = () => {
        const nextValue = !moduleStore.moduleConfig.settings.danmakuActions.crybabyEnabled
        moduleStore.moduleConfig.settings.danmakuActions.crybabyEnabled = nextValue
        const hostToolbarCrybabyButton = document.querySelector<HTMLButtonElement>(
            '[data-hazelspam-toolbar-action="crybaby"]'
        )
        if (hostToolbarCrybabyButton) {
            hostToolbarCrybabyButton.setAttribute('aria-pressed', String(nextValue))
        }
        message.info(nextValue ? 'Crybaby 自动装填已开启' : 'Crybaby 自动装填已关闭')
        if (!nextValue) {
            resetCrybabyDraftCycle()
            sendLockUntil = 0
        }
    }

    const isSendLocked = () => Date.now() < sendLockUntil

    const notifySendLocked = () => {
        const now = Date.now()
        if (now - sendLockToastAt < SEND_LOCK_TOAST_COOLDOWN_MS) {
            return
        }
        sendLockToastAt = now
        notification.info({
            title: 'Crybaby 自动装填正在冷却',
            content: '请稍后尝试发送',
            closable: false,
            duration: 3000
        })
    }

    const lockSend = () => {
        sendLockUntil = Math.max(sendLockUntil, Date.now() + SEND_LOCK_DURATION_MS)
    }

    const insertEmojiToComposer = (emoji: string) => {
        if (emoji.trim().length === 0) return

        const context = hostComposer.getContext()
        if (!context) {
            message.error('未找到直播间输入框')
            isNativeComposerReady.value = false
            return
        }

        const currentValue = context.textarea.value
        const selectionStart =
            typeof context.textarea.selectionStart === 'number'
                ? context.textarea.selectionStart
                : currentValue.length
        const selectionEnd =
            typeof context.textarea.selectionEnd === 'number'
                ? context.textarea.selectionEnd
                : selectionStart
        const insertFrom = Math.max(0, selectionStart)
        const insertTo = Math.max(insertFrom, selectionEnd)
        const nextValue = currentValue.slice(0, insertFrom) + emoji + currentValue.slice(insertTo)
        const limit = hostComposer.resolveLengthLimit(
            context.textarea,
            biliStore.danmakuLengthLimit,
            context.container
        )
        if (getDanmakuLength(nextValue) > limit) {
            notification.error({
                title: '插入表情失败',
                content: `内容超出字符数上限 (${limit})`,
                closable: false,
                duration: 3000
            })
            return
        }

        hostComposer.setInputValue(context.textarea, nextValue)
        syncComposerTextFromNative(nextValue)

        const nextCursor = insertFrom + emoji.length
        context.textarea.focus()
        context.textarea.setSelectionRange(nextCursor, nextCursor)
    }

    const repeatCurrentDanmaku = () => {
        const context = hostComposer.getContext()
        if (!context) {
            notification.error({
                title: '增加重复弹幕失败',
                content: '未找到直播间输入框',
                closable: false,
                duration: 3000
            })
            isNativeComposerReady.value = false
            return
        }

        const currentDraft = hostComposer.readDraft(context.panel, context.textarea)
        if (!canDraftBeSent(currentDraft)) {
            resetRepeatDraftState()
            notification.error({
                title: '增加重复弹幕失败',
                content: '未获取到有效内容',
                closable: false,
                duration: 3000
            })
            return
        }

        const repeatDraft = resolveRepeatBaseDraft(currentDraft)
        const mergedDraft = mergeDraftForAppend(currentDraft, repeatDraft)
        if (!applyComposerDraft(context, mergedDraft, '增加重复弹幕失败')) {
            return
        }

        repeatLastAppliedDraft = cloneComposerDraft(mergedDraft)
    }

    const notifyRepeatActionUnavailable = () => {
        if (!isNativeComposerReady.value) {
            notification.error({
                title: '增加重复弹幕失败',
                content: '未找到直播间输入框',
                closable: false,
                duration: 3000
            })
            return
        }

        notification.error({
            title: '增加重复弹幕失败',
            content: '未获取到有效内容',
            closable: false,
            duration: 3000
        })
    }

    const clearComposerText = () => {
        const context = hostComposer.getContext()
        if (!context) {
            message.error('未找到直播间输入框')
            isNativeComposerReady.value = false
            return
        }

        resetRepeatDraftState()
        hostComposer.clearReplyState(context.panel)
        hostComposer.setInputValue(context.textarea, '')
        syncComposerTextFromNative('')
    }

    const handleSendCurrentDanmaku = () => {
        if (isSendLocked()) {
            notifySendLocked()
            return
        }

        const context = hostComposer.getContext()
        if (!context) {
            message.error('未找到直播间输入框')
            isNativeComposerReady.value = false
            return
        }

        const sendButton = hostComposer.findSendButton(context.container)
        if (!sendButton) {
            message.error('未找到发送按钮')
            return
        }

        if (sendButton.disabled) {
            notification.error({
                title: '发送失败',
                content: '当前发送按钮不可用',
                closable: false,
                duration: 3000
            })
            return
        }

        const currentDraft = hostComposer.readDraft(context.panel, context.textarea)
        if (!canDraftBeSent(currentDraft)) {
            notification.error({
                title: '发送失败',
                content: '未获取到有效内容',
                closable: false,
                duration: 3000
            })
            return
        }

        const pendingDraft = cloneComposerDraft(currentDraft)
        sendButton.click()

        if (!isCrybabyAutoFillEnabled.value) {
            return
        }

        window.setTimeout(() => {
            const latestContext = hostComposer.getContext()
            if (!latestContext || latestContext.textarea.value.trim().length > 0) {
                return
            }

            const nextDraft = createCrybabyDraft(pendingDraft, latestContext.textarea)
            if (!nextDraft) {
                disableCrybabyWithNotice()
                return
            }

            if (!applyComposerDraft(latestContext, nextDraft, 'Crybaby 自动装填失败')) {
                disableCrybabyWithNotice()
                return
            }

            lockSend()
        }, 120)
    }

    const isSendDisabled = computed(
        () => !isNativeComposerReady.value || composerText.value.trim().length === 0
    )

    const editorActions = computed<CrybabyEditorAction[]>(() => [
        {
            id: 'crybaby',
            label: isCrybabyAutoFillEnabled.value
                ? '关闭 Crybaby 自动装填'
                : '激活 Crybaby：为您自动调整弹幕，方便快速连击发送',
            iconSvg: CRYBABY_EDITOR_SVG,
            tone: isCrybabyAutoFillEnabled.value ? 'primary' : 'surface',
            disabled: !isNativeComposerReady.value,
            active: isCrybabyAutoFillEnabled.value,
            onClick: toggleCrybabyAutoFill
        },
        {
            id: 'repeat',
            label: '增加重复弹幕，不懂的话多点几次试试',
            iconSvg: TOOLBAR_REPEAT_EDITOR_SVG,
            tone: 'surface',
            disabled: !isNativeComposerReady.value || composerCharacterCount.value === 0,
            allowClickWhenDisabled: true,
            onClick: repeatCurrentDanmaku,
            onDisabledClick: notifyRepeatActionUnavailable
        },
        {
            id: 'clear',
            label: '清空内容',
            iconSvg: TOOLBAR_CLEAR_EDITOR_SVG,
            tone: 'dangerSurface',
            disabled: !isNativeComposerReady.value || composerCharacterCount.value === 0,
            onClick: clearComposerText
        }
    ])

    const closePanel = () => {
        uiStore.uiConfig.isShowPanel = false
    }

    watch(
        composerText,
        (value) => {
            if (shouldSkipComposerTextWatch) {
                shouldSkipComposerTextWatch = false
                return
            }

            resetRepeatDraftState()
            resetCrybabyDraftCycle()
            applyPlainComposerText(value)
        },
        { flush: 'sync' }
    )

    watch(
        () => biliStore.danmakuLengthLimit,
        (limit) => {
            if (!isNativeComposerReady.value) {
                composerLengthLimit.value = hostComposer.resolveLengthLimit(null, limit)
            }
        }
    )

    onMounted(() => {
        startComposerSync()
    })

    onActivated(() => {
        startComposerSync()
    })

    onDeactivated(() => {
        stopComposerSync()
    })

    onBeforeUnmount(() => {
        stopComposerSync()
    })

    return {
        isNativeComposerReady,
        composerLengthLimit,
        composerCharacterCount,
        composerText,
        generalEmojiEmoticons,
        editorActions,
        isSendDisabled,
        isCrybabyModeEnabled,
        insertEmojiToComposer,
        handleSendCurrentDanmaku,
        closePanel
    }
}
