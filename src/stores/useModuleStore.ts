import { defineStore } from 'pinia'
import { reactive, watch } from 'vue'
import _ from 'lodash'
import mitt from 'mitt'
import { appModuleConstructors } from '@/modules'
import { bootstrapModuleConstructors } from '@/modules/bootstrap'
import { startupModuleConstructors } from '@/modules/default'
import {
    runModuleConstructors,
    type ModuleRunResult,
    type RunnableModule
} from '@/modules/moduleRunner'
import { ModuleConfig, ModuleEventMap } from '@/types'
import Storage from '@/utils/storage'
import Logger from '@/utils/logger'

export const useModuleStore = defineStore('modules', () => {
    const moduleConfig: ModuleConfig = reactive(Storage.getModuleConfig())
    const emitter = mitt<ModuleEventMap>()
    const logger = new Logger('LoadModules')
    const activeModules: RunnableModule[] = []
    let loadModulesPromise: Promise<void> | null = null

    const registerActiveModule = (module: RunnableModule) => {
        activeModules.push(module)
    }

    const logModuleFailure = (result: ModuleRunResult, willRetry: boolean) => {
        const message = willRetry
            ? `${result.moduleName} 启动失败，准备第 ${result.attempts + 1} 次尝试`
            : `${result.moduleName} 启动失败，已降级继续运行`
        logger.warn(message, result.error)
    }

    const loadBootstrapModules = () =>
        runModuleConstructors(bootstrapModuleConstructors, {
            onFailure: logModuleFailure,
            onReady: registerActiveModule
        })

    const loadStartupModules = () =>
        runModuleConstructors(startupModuleConstructors, {
            maxRetries: 2,
            retryDelayMs: 2000,
            onFailure: logModuleFailure,
            onReady: registerActiveModule
        })

    const loadAppModules = () =>
        runModuleConstructors(appModuleConstructors, {
            onFailure: logModuleFailure,
            onReady: registerActiveModule
        })

    const runModules = async (): Promise<void> => {
        const bootstrapModulesPromise = loadBootstrapModules()
        await loadStartupModules()
        await loadAppModules()
        await bootstrapModulesPromise
    }

    function loadModules(): Promise<void> {
        loadModulesPromise ??= runModules()
        return loadModulesPromise
    }

    async function disposeModules(): Promise<void> {
        await loadModulesPromise

        const modulesToDispose = activeModules.splice(0).reverse()
        for (const module of modulesToDispose) {
            try {
                await module.dispose?.()
            } catch (error) {
                logger.warn(`${module.moduleName} 清理失败`, error)
            }
        }
        loadModulesPromise = null
    }

    const persistTextSpamConfig = _.debounce(
        (textSpamConfig: ModuleConfig['textSpam']) =>
            Storage.setModuleConfigSection('textSpam', textSpamConfig),
        350
    )
    const persistEmotionSpamConfig = _.debounce(
        (emotionSpamConfig: ModuleConfig['emotionSpam']) =>
            Storage.setModuleConfigSection('emotionSpam', emotionSpamConfig),
        350
    )
    const persistSettingModulesConfig = _.debounce(
        (settingModulesConfig: ModuleConfig['settings']) =>
            Storage.setModuleConfigSection('settings', settingModulesConfig),
        350
    )

    watch(
        () => moduleConfig.textSpam,
        (textSpamConfig) => persistTextSpamConfig(textSpamConfig),
        { deep: true }
    )
    watch(
        () => moduleConfig.emotionSpam,
        (emotionSpamConfig) => persistEmotionSpamConfig(emotionSpamConfig),
        { deep: true }
    )
    watch(
        () => moduleConfig.settings,
        (settingModulesConfig) => persistSettingModulesConfig(settingModulesConfig),
        { deep: true }
    )

    return { moduleConfig, loadModules, disposeModules, emitter }
})
