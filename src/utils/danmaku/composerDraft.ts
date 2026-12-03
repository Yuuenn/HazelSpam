export interface ComposerDraft {
    bodyText: string
    replyMid: number
    replyAttr: number
    replyUname: string
    replayDmid: string
}

const BOUNDARY_PUNCTUATION_REGEX =
    /[\s,.;:!?，。！？；：、~～\-—()（）[\]【】{}<>《》"“”'‘’`]/

export const normalizeMentionUname = (value: string) => value.replace(/^@+/, '').trim()

export const renderComposerDraft = (draft: ComposerDraft): string => {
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

export const canDraftBeSent = (draft: ComposerDraft): boolean =>
    draft.bodyText.trim().length > 0

export const smartJoinText = (left: string, right: string): string => {
    if (left.length === 0) return right
    if (right.length === 0) return left

    const leftChar = left.charAt(left.length - 1)
    const rightChar = right[0] ?? ''
    const needsSpace =
        leftChar.length > 0 &&
        rightChar.length > 0 &&
        !BOUNDARY_PUNCTUATION_REGEX.test(leftChar) &&
        !BOUNDARY_PUNCTUATION_REGEX.test(rightChar)

    return needsSpace ? `${left} ${right}` : `${left}${right}`
}

export const mergeDraftForAppend = (
    currentDraft: ComposerDraft,
    incomingDraft: ComposerDraft
): ComposerDraft => {
    if (incomingDraft.replyMid > 0 && incomingDraft.replyUname.length > 0) {
        if (
            currentDraft.replyMid > 0 &&
            currentDraft.replyUname.length > 0 &&
            currentDraft.replyMid === incomingDraft.replyMid
        ) {
            return {
                ...currentDraft,
                bodyText: smartJoinText(currentDraft.bodyText, incomingDraft.bodyText)
            }
        }

        if (currentDraft.replyMid <= 0 && currentDraft.bodyText.trim().length === 0) {
            return cloneComposerDraft(incomingDraft)
        }

        return {
            ...currentDraft,
            bodyText: smartJoinText(currentDraft.bodyText, renderComposerDraft(incomingDraft))
        }
    }

    return {
        ...currentDraft,
        bodyText: smartJoinText(currentDraft.bodyText, incomingDraft.bodyText)
    }
}

export const isSameComposerDraft = (left: ComposerDraft, right: ComposerDraft): boolean =>
    left.bodyText === right.bodyText &&
    left.replyMid === right.replyMid &&
    left.replyAttr === right.replyAttr &&
    left.replyUname === right.replyUname &&
    left.replayDmid === right.replayDmid

export const cloneComposerDraft = (draft: ComposerDraft): ComposerDraft => ({ ...draft })
