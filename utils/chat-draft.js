const drafts = new Map()

export function loadChatDraft(key) {
	if (!key) return ''
	if (drafts.has(key)) return drafts.get(key)
	try {
		return window.sessionStorage.getItem(key) || ''
	} catch {
		return ''
	}
}

export function saveChatDraft(key, html) {
	if (!key) return
	drafts.set(key, html)
	try {
		if (html) window.sessionStorage.setItem(key, html)
		else window.sessionStorage.removeItem(key)
	} catch {
		// Some offline WebViews disable sessionStorage. Keep the in-memory draft.
	}
}
