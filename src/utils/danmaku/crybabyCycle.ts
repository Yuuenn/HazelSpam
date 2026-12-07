import { getDanmakuLength } from '@/utils/danmakuLength'
import {
    isSameComposerDraft,
    renderComposerDraft,
    smartJoinText,
    type ComposerDraft
} from './composerDraft'

const CRYBABY_SUFFIX_CANDIDATES = ['.', ',', ';', ':', '-'] as const

const isWordLikeChar = (char: string) =>
    char.length > 0 && /[0-9A-Za-z\u4E00-\u9FFF]/.test(char)

const isSafePunctuationMutationIndex = (text: string, index: number) => {
    const leftChar = index > 0 ? text.charAt(index - 1) : ''
    const rightChar = index < text.length - 1 ? text.charAt(index + 1) : ''

    return (
        isWordLikeChar(leftChar) ||
        isWordLikeChar(rightChar) ||
        leftChar === ' ' ||
        leftChar === '　' ||
        rightChar === ' ' ||
        rightChar === '　'
    )
}

const replaceFirstOutsideSquareBracket = (
    text: string,
    matcher: (char: string, index: number, source: string) => boolean,
    replacement: (char: string, index: number, source: string) => string
) => {
    let bracketDepth = 0
    for (let index = 0; index < text.length; index += 1) {
        const char = text.charAt(index)
        if (char === '[') {
            bracketDepth += 1
            continue
        }
        if (char === ']') {
            bracketDepth = Math.max(0, bracketDepth - 1)
            continue
        }
        if (bracketDepth > 0 || !matcher(char, index, text)) {
            continue
        }

        return `${text.slice(0, index)}${replacement(char, index, text)}${text.slice(index + 1)}`
    }

    return null
}

const resolveCrybabyHalfwidthRotation = (char: string): string | null => {
    const rotations: Record<string, string> = {
        ' ': ',',
        '.': ',',
        ',': ';',
        ';': ':',
        ':': '-',
        '-': '.'
    }
    return rotations[char] ?? null
}

const buildReplacementCandidates = (baseBody: string): string[] => {
    const candidates: string[] = []
    const seenBodies = new Set([baseBody])
    const pushCandidate = (next: string | null) => {
        if (next && !seenBodies.has(next)) {
            candidates.push(next)
            seenBodies.add(next)
        }
    }

    const normalizedHalfwidthCandidate =
        replaceFirstOutsideSquareBracket(baseBody, (char) => char === '　', () => ' ') ??
        replaceFirstOutsideSquareBracket(
            baseBody,
            (char, index, source) =>
                char === '，' && isSafePunctuationMutationIndex(source, index),
            () => ','
        ) ??
        replaceFirstOutsideSquareBracket(
            baseBody,
            (char, index, source) =>
                char === '。' && isSafePunctuationMutationIndex(source, index),
            () => '.'
        )

    pushCandidate(normalizedHalfwidthCandidate)

    let currentBody = normalizedHalfwidthCandidate ?? baseBody
    for (let step = 0; step < CRYBABY_SUFFIX_CANDIDATES.length; step += 1) {
        const nextBody = replaceFirstOutsideSquareBracket(
            currentBody,
            (char, index, source) =>
                resolveCrybabyHalfwidthRotation(char) !== null &&
                isSafePunctuationMutationIndex(source, index),
            (char) => resolveCrybabyHalfwidthRotation(char) ?? char
        )
        if (!nextBody || seenBodies.has(nextBody)) {
            break
        }
        pushCandidate(nextBody)
        currentBody = nextBody
    }

    return candidates
}

export const buildCrybabyDraftCycle = (
    baseDraft: ComposerDraft,
    maxLength: number
): ComposerDraft[] => {
    const baseBody = baseDraft.bodyText
    const baseNormalized = baseBody.trim()
    if (baseNormalized.length === 0) {
        return []
    }

    const bodyCandidates = CRYBABY_SUFFIX_CANDIDATES.map((suffix) =>
        smartJoinText(baseBody, suffix)
    )
        .filter(
            (bodyText, index, candidates) =>
                bodyText.trim() !== baseNormalized && candidates.indexOf(bodyText) === index
        )
        .filter((bodyText) =>
            getDanmakuLength(renderComposerDraft({ ...baseDraft, bodyText })) <= maxLength
        )

    const finalBodyCycle =
        bodyCandidates.length > 0 ? bodyCandidates : buildReplacementCandidates(baseBody)

    return [baseBody, ...finalBodyCycle]
        .map((bodyText) => ({ ...baseDraft, bodyText }))
        .filter(
            (draft, index, drafts) =>
                drafts.findIndex((candidate) => isSameComposerDraft(candidate, draft)) === index
        )
}
