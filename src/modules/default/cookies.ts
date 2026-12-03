import { useBiliStore } from '@/stores/useBiliStore'
import { BiliCookies } from '@/types'
import BaseModule from '../BaseModule'

class CookiesModule extends BaseModule {
    private getCookiesValue(): BiliCookies | null {
        const cookieNames = ['bili_jct']
        const cookieValues: Partial<BiliCookies> = {}

        const cookies = document.cookie.split(';')
        for (const cookie of cookies) {
            const [name, value] = cookie.trim().split('=')
            if (cookieNames.includes(name) && value) {
                cookieValues[name as keyof BiliCookies] = value
            }
        }

        if (Object.keys(cookieValues).length === cookieNames.length) {
            return cookieValues as BiliCookies
        }

        this.logger.warn('没有找到所需的 Cookie 值，当前按未登录状态继续启动。')
        return null
    }

    public async run(): Promise<void> {
        useBiliStore().cookies = this.getCookiesValue()
    }
}

export default CookiesModule
