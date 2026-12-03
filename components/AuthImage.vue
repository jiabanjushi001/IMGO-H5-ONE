<script setup>
/**
 * 带鉴权的图片组件：/storage、群头像等自动转 blob 后再显示。
 */
import { computed, shallowRef, watch } from 'vue'
import {
	getDefaultAvatarUrl,
	resolveMediaDisplayUrl,
	resolveAvatarDisplayUrl
} from '@/utils/avatar.js'

const props = defineProps({
	src: { type: String, default: '' },
	mode: { type: String, default: 'aspectFill' },
	/** 按头像规则解析（空值可回退默认字母头像） */
	avatar: { type: Boolean, default: false },
	info: { type: Object, default: null }
})

const displaySrc = shallowRef('')
const fallbackSrc = computed(() => props.avatar ? getDefaultAvatarUrl(props.info || {}) : '')

watch([() => props.src, () => props.avatar, fallbackSrc], async ([raw, avatar, fallback], _, onCleanup) => {
	let active = true
	onCleanup(() => { active = false })
	displaySrc.value = fallback
	const value = typeof raw === 'string' ? raw.trim() : ''
	if (!value) return

	try {
		const url = avatar
			? await resolveAvatarDisplayUrl(value, props.info || {}, { thumbnail: true })
			: await resolveMediaDisplayUrl(value)
		if (active) displaySrc.value = url || fallback
	} catch {
		// 请求失败时继续显示占位图。
	}
}, { immediate: true })

function onImageError(event) {
	if (props.avatar && event.currentTarget?.dataset?.displaySrc === displaySrc.value) {
		displaySrc.value = fallbackSrc.value
	}
}
</script>

<template>
	<image
		v-if="displaySrc"
		:key="displaySrc"
		class="auth-image"
		:src="displaySrc"
		:data-display-src="displaySrc"
		:mode="mode"
		v-bind="$attrs"
		@error="onImageError"
	/>
</template>

<style scoped>
.auth-image {
	display: block;
}
</style>
