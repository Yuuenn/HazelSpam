<script setup lang="ts">
import ToggleSwitch from 'primevue/toggleswitch'
import { useUIStore } from '@/stores/useUIStore'

const uiStore = useUIStore()
</script>

<template>
    <label for="hazelspam-preview-kuon-rei" class="setting-control-label">
        久远澪 V3（开发预览）
    </label>
    <ToggleSwitch v-model="uiStore.previewKuonRei" inputId="hazelspam-preview-kuon-rei" />
</template>
