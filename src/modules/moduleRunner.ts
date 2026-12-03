export type RunnableModule = {
    moduleName: string
    run: () => void | Promise<void>
    start?: () => void | Promise<void>
    dispose?: () => void | Promise<void>
}

export type ModuleConstructor = new (moduleName?: string) => RunnableModule

export type ModuleRunResult = {
    moduleName: string
    status: 'ready' | 'failed'
    attempts: number
    error?: unknown
}

type ModuleRunOptions = {
    maxRetries?: number
    retryDelayMs?: number
    onFailure?: (result: ModuleRunResult, willRetry: boolean) => void
    onReady?: (module: RunnableModule) => void
}

const waitForRetry = (delayMs: number) =>
    delayMs > 0 ? new Promise<void>((resolve) => setTimeout(resolve, delayMs)) : Promise.resolve()

const disposeModule = async (module: RunnableModule) => {
    try {
        await module.dispose?.()
    } catch {
        return
    }
}

const runModuleConstructor = async (
    ModuleCtor: ModuleConstructor,
    { maxRetries = 0, retryDelayMs = 0, onFailure, onReady }: ModuleRunOptions
): Promise<ModuleRunResult> => {
    const module = new ModuleCtor()
    const maxAttempts = Math.max(1, Math.floor(maxRetries) + 1)

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
            if (module.start) {
                await module.start()
            } else {
                await module.run()
            }
            onReady?.(module)
            return {
                moduleName: module.moduleName,
                status: 'ready',
                attempts: attempt
            }
        } catch (error) {
            const result: ModuleRunResult = {
                moduleName: module.moduleName,
                status: 'failed',
                attempts: attempt,
                error
            }
            const willRetry = attempt < maxAttempts
            onFailure?.(result, willRetry)
            await disposeModule(module)
            if (!willRetry) {
                return result
            }
            await waitForRetry(retryDelayMs)
        }
    }

    throw new Error('模块运行状态异常')
}

export const runModuleConstructors = (
    moduleConstructors: readonly ModuleConstructor[],
    options: ModuleRunOptions = {}
): Promise<ModuleRunResult[]> =>
    Promise.all(moduleConstructors.map((ModuleCtor) => runModuleConstructor(ModuleCtor, options)))
