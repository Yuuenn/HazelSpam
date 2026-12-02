const getDanmakuCharacterWidth = (character: string) => (character.codePointAt(0)! <= 0x7f ? 1 : 2)

export const DEFAULT_DANMAKU_LENGTH_LIMIT = 80

export const getDanmakuLength = (value: string) =>
    Array.from(value).reduce((length, character) => length + getDanmakuCharacterWidth(character), 0)

export const splitDanmakuAtLength = (value: string, limit: number): [string, string] => {
    const characters = Array.from(value)
    const normalizedLimit = Math.max(1, Math.floor(limit))
    let usedLength = 0
    let splitIndex = 0

    while (splitIndex < characters.length) {
        const characterWidth = getDanmakuCharacterWidth(characters[splitIndex])
        if (usedLength + characterWidth > normalizedLimit && splitIndex > 0) {
            break
        }

        usedLength += characterWidth
        splitIndex += 1
        if (usedLength >= normalizedLimit) {
            break
        }
    }

    return [characters.slice(0, splitIndex).join(''), characters.slice(splitIndex).join('')]
}

export const sliceDanmakuByLength = (value: string, limit: number) =>
    splitDanmakuAtLength(value, limit)[0]

export const splitDanmakuByLength = (value: string, limit: number): string[] => {
    const chunks: string[] = []
    let remaining = value

    while (remaining.length > 0) {
        const [chunk, overflow] = splitDanmakuAtLength(remaining, limit)
        if (chunk.length === 0) {
            break
        }
        chunks.push(chunk)
        remaining = overflow
    }

    return chunks
}

export const formatDanmakuLengthLimit = (limit: number) => {
    const normalizedLimit = Math.max(1, Math.floor(limit))
    return `${normalizedLimit} 字符（${Math.floor(normalizedLimit / 2)} 全角字符）`
}
