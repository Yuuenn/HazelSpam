import DanmakuActionsModule from './danmaku/danmakuActionsModule'
import SaveSpamStatusModule from './saveSpamStatusModule'

export const settingsModuleConstructors = [DanmakuActionsModule, SaveSpamStatusModule] as const
