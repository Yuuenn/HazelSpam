import { describe, expect, it } from 'vitest'
import {
    formatDanmakuLengthLimit,
    getDanmakuLength,
    sliceDanmakuByLength,
    splitDanmakuAtLength,
    splitDanmakuByLength
} from '@/utils/danmakuLength'

describe('danmakuLength', () => {
    it('counts ASCII as one unit and other Unicode characters as two units', () => {
        expect(getDanmakuLength('abc')).toBe(3)
        expect(getDanmakuLength('中文')).toBe(4)
        expect(getDanmakuLength('a中')).toBe(3)
        expect(getDanmakuLength('😀')).toBe(2)
    })

    it('slices and splits without breaking full-width or surrogate-pair characters', () => {
        expect(sliceDanmakuByLength('ab中文c', 5)).toBe('ab中')
        expect(splitDanmakuAtLength('ab中文c', 5)).toEqual(['ab中', '文c'])
        expect(splitDanmakuByLength('a😀b中', 3)).toEqual(['a😀', 'b中'])
    })

    it('keeps an indivisible full-width character when the configured limit is one', () => {
        expect(splitDanmakuByLength('中文', 1)).toEqual(['中', '文'])
    })

    it('formats the host limit with its full-width equivalent', () => {
        expect(formatDanmakuLengthLimit(80)).toBe('80 字符（40 全角字符）')
    })
})
