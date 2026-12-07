import { JELLORA_SKIN } from './jelloraSkin'
import { MELOVELY_SKIN } from './melovelySkin'

export const DEFAULT_SKIN = JELLORA_SKIN

export const BUILTIN_SKINS = {
    [JELLORA_SKIN.id]: JELLORA_SKIN,
    [MELOVELY_SKIN.id]: MELOVELY_SKIN
}

export type BuiltinSkinId = keyof typeof BUILTIN_SKINS
