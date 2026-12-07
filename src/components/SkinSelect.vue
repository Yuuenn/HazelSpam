<script setup lang="ts">
import { computed } from 'vue'
import Select from 'primevue/select'
import { APP_DARK_CLASS, APP_SELECT_OVERLAY_CLASS } from '@/constants/brand'
import { useUIStore } from '@/stores/useUIStore'
import { BUILTIN_SKINS } from '@/theme/builtinSkins'

const uiStore = useUIStore()
const skinOptions = Object.values(BUILTIN_SKINS).map(({ id, nameEn, nameZh, previewColors }) => ({
    id,
    label: `${nameEn} - ${nameZh}`,
    swatch: {
        '--hazelspam-skin-swatch-light': previewColors.light,
        '--hazelspam-skin-swatch-dark': previewColors.dark
    }
}))
const selectedOption = computed(
    () => skinOptions.find((option) => option.id === uiStore.uiConfig.skinId) ?? skinOptions[0]
)
const overlayClass = computed(() =>
    uiStore.uiConfig.theme === 'dark'
        ? `${APP_SELECT_OVERLAY_CLASS} ${APP_DARK_CLASS}`
        : APP_SELECT_OVERLAY_CLASS
)
const searchLabel = '搜索配色方案'
const selectPt = {
    pcFilter: { root: { 'aria-label': searchLabel } }
}
</script>

<template>
    <Select
        v-model="uiStore.uiConfig.skinId"
        :options="skinOptions"
        optionLabel="label"
        optionValue="id"
        class="hazelspam-skin-select"
        :overlayClass="overlayClass"
        ariaLabelledby="hazelspam-skin-label"
        size="small"
        filter
        :filterPlaceholder="searchLabel"
        emptyFilterMessage="没有匹配的配色方案"
        filterMessage="找到 {0} 套配色方案"
        scrollHeight="var(--hazelspam-size-select-list-max-height)"
        autoFilterFocus
        resetFilterOnHide
        :pt="selectPt"
    >
        <template #value>
            <span class="hazelspam-skin-select__entry">
                <span
                    class="hazelspam-skin-select__swatch"
                    :style="selectedOption.swatch"
                    aria-hidden="true"
                />
                <span class="hazelspam-skin-select__name">{{ selectedOption.label }}</span>
            </span>
        </template>
        <template #option="{ option, selected }">
            <span class="hazelspam-skin-select__entry">
                <span
                    class="hazelspam-skin-select__swatch"
                    :style="option.swatch"
                    aria-hidden="true"
                />
                <span class="hazelspam-skin-select__name">{{ option.label }}</span>
                <i
                    v-if="selected"
                    class="pi pi-check hazelspam-skin-select__check"
                    aria-hidden="true"
                />
            </span>
        </template>
    </Select>
</template>

<style scoped>
.hazelspam-skin-select {
    --hazelspam-control-font-size: var(--hazelspam-type-size-body-sm);
    --p-select-border-radius: var(--hazelspam-radius-md);
    --p-select-dropdown-width: var(--hazelspam-size-select-trigger-height);
    --p-select-sm-font-size: var(--hazelspam-type-size-body-sm);
    --p-select-sm-padding-x: var(--hazelspam-space-lg);
    --p-select-sm-padding-y: var(--hazelspam-space-0);
    --p-select-focus-ring-width: var(--hazelspam-focus-ring-width);
    --p-select-focus-ring-style: var(--hazelspam-focus-ring-style);
    --p-select-focus-ring-offset: var(--hazelspam-focus-ring-offset);
    --p-select-shadow: none;
    --p-select-transition-duration: var(--hazelspam-motion-duration-fast);
    width: 100%;
    min-height: var(--hazelspam-size-select-trigger-height);
    box-sizing: border-box;
}

.hazelspam-skin-select :deep(.p-select-label) {
    display: flex;
    align-items: center;
}

:global(.hazelspam-select-overlay) {
    --p-select-overlay-border-radius: var(--hazelspam-radius-md);
    --p-select-overlay-shadow: var(--hazelspam-shadow-select-overlay);
    --p-select-list-header-padding: var(--hazelspam-space-md) var(--hazelspam-space-md)
        var(--hazelspam-space-xs);
    --p-select-list-padding: var(--hazelspam-space-xs) var(--hazelspam-space-md)
        var(--hazelspam-space-md);
    --p-select-list-gap: var(--hazelspam-space-2xs);
    --p-select-option-padding: var(--hazelspam-space-xs) var(--hazelspam-space-sm);
    --p-select-option-border-radius: var(--hazelspam-radius-xs);
    --p-select-empty-message-padding: var(--hazelspam-space-sm);
    --p-select-transition-duration: var(--hazelspam-motion-duration-fast);
    font: var(--hazelspam-type-size-body-sm) / var(--hazelspam-line-height)
        var(--hazelspam-font-family);
    box-sizing: border-box;
}

:global(.hazelspam-select-overlay .p-select-filter) {
    --p-inputtext-border-radius: var(--hazelspam-radius-sm);
    --p-inputtext-padding-x: var(--hazelspam-space-md);
    --p-inputtext-padding-y: var(--hazelspam-space-xs);
    --p-inputtext-focus-ring-width: var(--hazelspam-focus-ring-width);
    --p-inputtext-focus-ring-style: var(--hazelspam-focus-ring-style);
    --p-inputtext-focus-ring-offset: var(--hazelspam-focus-ring-offset);
    --p-inputtext-shadow: none;
    --p-inputtext-transition-duration: var(--hazelspam-motion-duration-fast);
    min-height: var(--hazelspam-size-select-search-height);
    font: inherit;
    box-sizing: border-box;
}

:global(.hazelspam-select-overlay .p-inputicon) {
    color: var(--hazelspam-color-field-icon);
    inset-inline-end: var(--hazelspam-space-lg);
}

:global(.hazelspam-select-overlay .p-inputicon svg) {
    width: 1em;
    height: 1em;
}

:global(.hazelspam-select-overlay .p-select-option) {
    min-height: var(--hazelspam-size-select-option-height);
    box-sizing: border-box;
}

:global(.hazelspam-select-overlay .p-select-empty-message) {
    color: var(--hazelspam-color-text-muted);
}

.hazelspam-skin-select__entry {
    display: flex;
    align-items: center;
    gap: var(--hazelspam-space-md);
    width: 100%;
    min-width: 0;
}

.hazelspam-skin-select__swatch {
    flex: 0 0 var(--hazelspam-size-select-swatch-width);
    height: var(--hazelspam-size-select-swatch-height);
    border-radius: var(--hazelspam-radius-xs);
    background: linear-gradient(
        90deg,
        var(--hazelspam-skin-swatch-light) 50%,
        var(--hazelspam-skin-swatch-dark) 50%
    );
    box-shadow: inset 0 0 0 1px
        color-mix(in srgb, var(--hazelspam-color-text-primary) 14%, transparent);
}

.hazelspam-skin-select__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.hazelspam-skin-select__check {
    color: var(--hazelspam-color-accent);
    font-size: inherit;
}
</style>
