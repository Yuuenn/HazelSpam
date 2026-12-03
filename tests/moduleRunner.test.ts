import { describe, expect, it, vi } from 'vitest'
import { runModuleConstructors } from '@/modules/moduleRunner'

describe('runModuleConstructors', () => {
    it('isolates failures so other modules still start', async () => {
        const readyRun = vi.fn()

        class FailedModule {
            moduleName = 'FailedModule'
            run() {
                throw new Error('startup failed')
            }
        }

        class ReadyModule {
            moduleName = 'ReadyModule'
            run = readyRun
        }

        const results = await runModuleConstructors([FailedModule, ReadyModule])

        expect(readyRun).toHaveBeenCalledOnce()
        expect(results).toEqual([
            expect.objectContaining({ moduleName: 'FailedModule', status: 'failed', attempts: 1 }),
            { moduleName: 'ReadyModule', status: 'ready', attempts: 1 }
        ])
    })

    it('retries only the failed module instance', async () => {
        const readyRun = vi.fn()
        const disposeSpy = vi.fn()
        let failingAttempts = 0

        class RetriedModule {
            moduleName = 'RetriedModule'
            run() {
                failingAttempts += 1
                if (failingAttempts === 1) {
                    throw new Error('temporary failure')
                }
            }
            dispose = disposeSpy
        }

        class ReadyModule {
            moduleName = 'ReadyModule'
            run = readyRun
        }

        const results = await runModuleConstructors([RetriedModule, ReadyModule], {
            maxRetries: 1
        })

        expect(failingAttempts).toBe(2)
        expect(disposeSpy).toHaveBeenCalledOnce()
        expect(readyRun).toHaveBeenCalledOnce()
        expect(results).toEqual([
            { moduleName: 'RetriedModule', status: 'ready', attempts: 2 },
            { moduleName: 'ReadyModule', status: 'ready', attempts: 1 }
        ])
    })

    it('uses the lifecycle start hook and reports the ready instance', async () => {
        const run = vi.fn()
        const start = vi.fn()
        const onReady = vi.fn()

        class LifecycleModule {
            moduleName = 'LifecycleModule'
            run = run
            start = start
        }

        await runModuleConstructors([LifecycleModule], { onReady })

        expect(start).toHaveBeenCalledOnce()
        expect(run).not.toHaveBeenCalled()
        expect(onReady).toHaveBeenCalledWith(expect.any(LifecycleModule))
    })
})
