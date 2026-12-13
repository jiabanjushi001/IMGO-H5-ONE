const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { runInNewContext } = require('node:vm')
const { setImmediate: flush } = require('node:timers/promises')
const { initPreContext, preJs } = require('@dcloudio/uni-cli-shared')
const { transformSync } = require('esbuild')

const root = path.resolve(__dirname, '..')
const filename = path.join(root, 'components/message/im-input.vue')
const input = fs.readFileSync(filename, 'utf8')

function openComposer(submitText) {
	initPreContext('h5')
	const script = input.match(/<script>([\s\S]*?)<\/script>/)[1]
	const code = transformSync(preJs(script, filename), { format: 'cjs', logLevel: 'silent' }).code
	const drafts = new Map()
	const notices = []
	const imports = {
		'@/store/message': { useMsgStore: () => ({}) },
		'@/store/login': { useloginStore: () => ({ userInfo: { user_id: 7 } }) },
		'@/utils/chat-draft.js': { saveChatDraft: (key, value) => drafts.set(key, value) },
	}
	const module = { exports: {} }
	runInNewContext(code, {
		module, require: id => imports[id] || {}, setTimeout, clearTimeout,
		uni: { showToast: toast => notices.push(toast.title) },
	})
	const component = module.exports.default
	const composer = { ...component.data(), ...component.methods, submitText, draftStorageKey: 'account:chat' }
	let clearCount = 0
	let id = 0
	composer.msgItem = () => ({ id: ++id, type: 'text' })
	composer.editorCtx = {
		getContents({ success }) { success({ html: composer.inputMsg, delta: { ops: [] } }) },
		clear() { clearCount++ },
	}
	return { composer, notices, drafts, get clearCount() { return clearCount } }
}

test('聊天输入框从语音模式返回时重新挂载并恢复焦点', () => {
	assert.match(input, /v-if="recShow==false"/)
	assert.match(input, /shouldFocusEditor=true/)
	assert.match(input, /setTimeout\(\(\)=>this\.focusEditorDom\(\),30\)/)
})

test('表情插入失败或回调丢失时解除只读状态', () => {
	assert.match(input, /fail:\s*releaseReadOnly/)
	assert.match(input, /editorRestoreTimer=setTimeout\(releaseReadOnly,1200\)/)
	assert.match(input, /this\.readOnly=false/)
})

test('玩家点击输入框时主动恢复可编辑状态', () => {
	assert.match(input, /@tap="activateEditor"/)
	assert.match(input, /setAttribute\('contenteditable','true'\)/)
})

test('读不到编辑器内容时保留草稿，且可以重试', async () => {
	const editor = openComposer(() => assert.fail('should not send without editor contents'))
	const { composer } = editor
	composer.editorCtx.getContents = ({ fail }) => fail()
	composer.setDraftHtml('<p>还没发出的文字</p>')
	await composer.sendTextMsg()
	assert.equal(composer.inputMsg, '<p>还没发出的文字</p>')
	assert.equal(editor.drafts.get('account:chat'), composer.inputMsg)
	assert.equal(editor.clearCount, 0)
	assert.equal(composer.sendingText, false)
})

test('断线发送失败保留正文和消息 ID，收到成功回执才清除', async () => {
	const sent = []
	const editor = openComposer(message => { sent.push(message); return sent.length > 1 })
	const { composer } = editor
	composer.setDraftHtml('<p>等网络恢复</p>')
	await composer.sendTextMsg()
	assert.equal(composer.inputMsg, '<p>等网络恢复</p>')
	await composer.sendTextMsg()
	assert.equal(sent[0].id, sent[1].id)
	assert.equal(editor.clearCount, 1)
	assert.equal(composer.inputMsg, '')
})

test('迟到的成功回执不会清空发送后继续输入的文字', async () => {
	let acknowledge
	const editor = openComposer(() => new Promise(resolve => { acknowledge = resolve }))
	const { composer } = editor
	composer.setDraftHtml('<p>第一条</p>')
	const send = composer.sendTextMsg()
	await flush()
	composer.setDraftHtml('<p>接着输入</p>')
	acknowledge(true)
	await send
	assert.equal(composer.inputMsg, '<p>接着输入</p>')
	assert.equal(editor.drafts.get('account:chat'), composer.inputMsg)
	assert.equal(editor.clearCount, 0)
})

test('H5 插入表情后关闭面板并让现有编辑器继续接收输入', () => {
	const { composer } = openComposer(() => assert.fail('emoji insertion should not send'))
	let focused = 0
	composer.appBox = 1
	composer.InputBottom = 300
	composer.editorCtx.blur = () => assert.fail('emoji insertion should not blur the editor')
	composer.editorCtx.insertImage = ({ complete }) => complete()
	composer.focusEditorDom = () => focused++
	composer.chooseEmoji({ src: '/static/emoji/smile.png', title: '微笑' })
	assert.equal(composer.appBox, 0)
	assert.equal(composer.InputBottom, 0)
	assert.equal(focused, 1)
})

test('输入法结束事件缺失时，失焦后可再次发送', async () => {
	let sent = 0
	const { composer } = openComposer(() => { sent++; return true })
	composer.setDraftHtml('<p>已输入文字</p>')
	composer.composingText = true
	await composer.sendTextMsg()
	assert.equal(sent, 0)
	composer.InputBlur()
	await composer.sendTextMsg()
	assert.equal(sent, 1)
})
