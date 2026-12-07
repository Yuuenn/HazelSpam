import Logger from '@/utils/logger'
import { useModuleStore } from '@/stores/useModuleStore'

class BaseModule {
    public moduleName: string

    protected logger: Logger

    constructor(moduleName?: string) {
        this.moduleName = moduleName ?? new.target.name
        this.logger = new Logger(this.moduleName)
    }

    protected moduleStore = useModuleStore()

    public run(): void | Promise<void> {
        throw new Error('Method not implemented.')
    }

    public start(): void | Promise<void> {
        return this.run()
    }

    public dispose(): void | Promise<void> {
        return undefined
    }
}

export default BaseModule
