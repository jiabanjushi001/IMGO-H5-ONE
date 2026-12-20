"use strict";(self["webpackChunkRaingad_IM"]=self["webpackChunkRaingad_IM"]||[]).push([[687],{7076:function(e,t,s){s.d(t,{Z:function(){return p}});var a=function(){var e=this,t=e._self._c;return t("div",[t("el-container",[t("el-aside",{attrs:{width:"320px"}},[t("div",{staticClass:"lz-flex group-box"},[e.showSearch?t("div",{staticClass:"group-box-header"},[t("el-input",{staticStyle:{width:"300px"},attrs:{placeholder:"请输入关键字搜索"},nativeOn:{keyup:function(t){return!t.type.indexOf("key")&&e._k(t.keyCode,"enter",13,t.key,"Enter")?null:e.handleChange.apply(null,arguments)}},model:{value:e.params.keywords,callback:function(t){e.$set(e.params,"keywords",t)},expression:"params.keywords"}},[t("el-button",{attrs:{slot:"prepend",icon:"el-icon-back"},on:{click:function(t){e.showSearch=!1}},slot:"prepend"}),t("el-button",{attrs:{slot:"append",icon:"el-icon-search"},on:{click:e.handleChange},slot:"append"})],1)],1):t("div",{staticClass:"group-box-header"},[t("div",[t("el-button",{attrs:{type:"primary",size:"small",plain:""},on:{click:function(t){return e.chooseTab(1)}}},[e._v("TA的会话")]),t("el-button",{staticClass:"ml-10",attrs:{type:"success",size:"small",plain:""},on:{click:function(t){return e.chooseTab(0)}}},[e._v("TA的联系人")])],1),t("div",[t("el-button",{attrs:{plain:"",circle:"",icon:"el-icon-search",title:"搜索"},on:{click:function(t){e.showSearch=!0}}})],1)]),t("div",{staticClass:"group-box-list"},[t("el-scrollbar",e._l(e.list,(function(s){return t("div",{key:s.user_id,staticClass:"chat-item",class:e.active==s.user_id?"active":"",on:{click:function(t){return e.openChat(s)}}},[t("div",{staticClass:"chat-avatar"},[t("img",{attrs:{src:s.avatar,alt:"avatar"}})]),t("div",{staticClass:"chat-content"},[t("span",{staticClass:"chat-name"},[e._v(e._s(s.realname))])])])})),0)],1),t("div",{staticClass:"group-box-page",attrs:{align:"center"}},[t("el-pagination",{attrs:{background:"",total:e.total,"current-page":e.params.page,"page-size":e.params.limit,layout:"total, prev, next , jumper"},on:{"current-change":e.getList,"update:currentPage":function(t){return e.$set(e.params,"page",t)},"update:current-page":function(t){return e.$set(e.params,"page",t)},"update:pageSize":function(t){return e.$set(e.params,"limit",t)},"update:page-size":function(t){return e.$set(e.params,"limit",t)}}})],1)])]),t("el-main",{staticStyle:{padding:"0"}},[t("div",{staticClass:"lz-flex group-box group-user-box"},[t("div",{staticClass:"group-box-header"},[t("div",[e._v("聊天记录")])]),t("div",{staticClass:"group-box-list",staticStyle:{padding:"15px"}},[e.currentChat.user_id?t("ChatRecord",{key:e.componentKey,attrs:{contact:e.currentChat,condition:e.condition,manage:!0}}):e._e()],1)])])],1)],1)},r=[],i=s(284),l=s(8100),o=(s(2325),{components:{Group:i.Z,ChatRecord:l.Z},props:{userInfo:{type:Object,default:{}}},data(){return{componentKey:99,messageBox:!1,isAdd:!0,dialogTitle:"创建群聊",createChatBox:!1,userIds:[],showSearch:!1,value:!1,active:0,currentChat:{},params:{hasConvo:1,user_id:0,page:1,limit:20,keywords:""},total:0,list:[],condition:{}}},created(){this.getList()},methods:{openChat(e){this.active=e.user_id,this.currentChat=e,this.componentKey++,this.condition={user_id:this.userInfo.user_id}},chooseTab(e){this.params.page=1,this.params.hasConvo=e,this.getList()},getList(){this.params.user_id=this.userInfo.user_id,this.$api.messageApi.getContacts(this.params).then((e=>{0==e.code&&(this.list=e.data,this.total=e.count,this.params.page=e.page)}))},handleChange(){this.params.page=1,this.getList()}}}),n=o,d=s(1001),c=(0,d.Z)(n,a,r,!1,null,"61b0eeda",null),p=c.exports},4368:function(e,t,s){/* IMGO_MEMBER_BATCH_CREATE_BEGIN */const ImgoMemberBatchCreateDialog = {
  name: 'ImgoMemberBatchCreateDialog',
  data() {
    return {
      visible: false,
      loading: false,
      submitting: false,
      copying: false,
      polling: false,
      pollTimer: null,
      pollFailures: 0,
      candidates: [],
      inviterOptions: [],
      results: [],
      task: null,
      form: { count: 10, account_prefix: '', password: '123456', parent_invite_code: '', customer_user_id: 0 }
    }
  },
  computed: {
    mentorMode() {
      const user = this.$store.state.userInfo || {}
      return Number(user.user_id) !== 1 && Number(user.agent_mode) === 1
    },
    activeCandidates() {
      return this.candidates.filter(item => Number(item.status) === 1)
    },
    taskActive() {
      return !!this.task && (this.task.status === 'queued' || this.task.status === 'running')
    },
    taskFinished() {
      return !!this.task && (this.task.status === 'completed' || this.task.status === 'failed')
    },
    progressPercent() {
      if (!this.task) return 0
      return Math.max(0, Math.min(100, Number(this.task.percent || 0)))
    },
    taskStatusText() {
      if (!this.task) return ''
      return { queued: '等待开始', running: '正在创建', completed: '创建完成', failed: '创建中断' }[this.task.status] || '处理中'
    },
    accountPrefixHint() {
      const prefix = String(this.form.account_prefix || '').trim()
      if (!prefix) return '不填写前缀时，账号使用随机字符生成'
      return `将按 ${prefix}001、${prefix}002… 的顺序生成；如已有同前缀账号，会自动接续下一编号`
    }
  },
  beforeDestroy() {
    this.stopPolling()
  },
  methods: {
    emptyForm() {
      return { count: 10, account_prefix: '', password: '123456', parent_invite_code: '', customer_user_id: 0 }
    },
    storageKey() {
      const user = this.$store.state.userInfo || {}
      return `imgo:member-batch-task:${Number(user.user_id || 0)}`
    },
    savedTaskID() {
      try {
        return String(window.localStorage.getItem(this.storageKey()) || '')
      } catch (_) {
        return ''
      }
    },
    rememberTask(taskID) {
      try {
        if (taskID) window.localStorage.setItem(this.storageKey(), taskID)
        else window.localStorage.removeItem(this.storageKey())
      } catch (_) {}
    },
    async loadOptions() {
      const user = this.$store.state.userInfo || {}
      const response = await this.$api.userApi.getUserList({ page: 1, limit: 200, keywords: '', referral_scope: this.mentorMode ? 'all' : '' })
      if (Number(response.code) !== 0) throw Error(response.msg || '读取成员列表失败')
      this.candidates = Array.isArray(response.data) ? response.data : []
      if (!this.mentorMode) return
      this.inviterOptions = this.candidates.filter(item => Number(item.status) === 1 && /^\d{6}$/.test(String(item.invite_code || '')))
      const self = this.inviterOptions.find(item => Number(item.user_id) === Number(user.user_id))
      if (!self) throw Error('未读取到导师本人的邀请码，请刷新后重试')
      if (!this.form.parent_invite_code) this.form.parent_invite_code = String(self.invite_code)
    },
    async open() {
      this.stopPolling()
      this.form = this.emptyForm()
      this.results = []
      this.task = null
      this.candidates = []
      this.inviterOptions = []
      this.visible = true
      this.loading = true
      try {
        await Promise.all([this.loadOptions(), this.restoreTask()])
        if (this.task && this.task.status === 'completed' && this.$message.info) this.$message.info('已恢复上次批量创建结果')
      } catch (error) {
        this.$message.error(error.message || '读取批量创建配置失败')
      } finally {
        this.loading = false
      }
    },
    async restoreTask() {
      let taskID = this.savedTaskID()
      let response = await this.$api.userApi.batchStatus(taskID ? { task_id: taskID } : {})
      if (Number(response.code) !== 0) throw Error(response.msg || '读取创建进度失败')
      if ((!response.data || !response.data.found) && taskID) {
        this.rememberTask('')
        taskID = ''
        response = await this.$api.userApi.batchStatus({})
        if (Number(response.code) !== 0) throw Error(response.msg || '读取创建进度失败')
      }
      if (!response.data || !response.data.found) return
      this.applyTask(response.data, false)
      if (this.taskActive) this.startPolling()
    },
    async searchCustomers(keyword) {
      if (this.mentorMode) return
      this.loading = true
      try {
        const response = await this.$api.userApi.getUserList({ page: 1, limit: 200, keywords: String(keyword || '').trim(), referral_scope: '' })
        if (Number(response.code) !== 0) throw Error(response.msg || '搜索客服失败')
        this.candidates = Array.isArray(response.data) ? response.data : []
      } catch (error) {
        this.$message.error(error.message || '搜索客服失败')
      } finally {
        this.loading = false
      }
    },
    optionLabel(item) {
      const name = item.realname || '未命名'
      return `${name}（${item.account || item.user_id}）`
    },
    validate() {
      const count = Number(this.form.count)
      const password = String(this.form.password || '')
      const prefix = String(this.form.account_prefix || '').trim()
      if (!Number.isInteger(count) || count < 1 || count > 100) return '账号个数须为 1–100'
      if (password.length < 6 || password.length > 30) return '统一密码长度须为 6–30 位'
      if (prefix.length > 20 || !/^[A-Za-z0-9_-]*$/.test(prefix)) return '账号前缀只能填写 20 位以内的字母、数字、下划线或短横线'
      if (this.mentorMode && !/^\d{6}$/.test(String(this.form.parent_invite_code || ''))) return '请选择本人或自己团队的上级邀请码'
      if (!this.mentorMode && this.form.parent_invite_code && !/^\d{6}$/.test(String(this.form.parent_invite_code))) return '上级邀请码须为 6 位数字'
      return ''
    },
    async submit() {
      if (this.submitting || this.taskActive) return
      const message = this.validate()
      if (message) return this.$message.error(message)
      this.submitting = true
      try {
        const payload = {
          count: Number(this.form.count),
          account_prefix: String(this.form.account_prefix || '').trim(),
          password: String(this.form.password),
          parent_invite_code: String(this.form.parent_invite_code || '').trim(),
          customer_user_id: this.mentorMode ? 0 : Number(this.form.customer_user_id || 0)
        }
        const response = await this.$api.userApi.batchAdd(payload)
        if (Number(response.code) !== 0) throw Error(response.msg || '批量创建失败')
        this.applyTask(response.data || {}, false)
        if (!this.task || !this.task.task_id) throw Error('服务器未返回任务编号')
        this.$message.success(response.data.resumed ? '已恢复正在执行的创建任务' : '创建任务已提交，可关闭弹窗或刷新页面')
        this.startPolling()
      } catch (error) {
        this.$message.error(error.message || '批量创建失败')
      } finally {
        this.submitting = false
      }
    },
    applyTask(data, announce) {
      const previousStatus = this.task && this.task.status
      this.task = Object.assign({}, data)
      this.results = Array.isArray(data.items) ? data.items : []
      if (data.task_id) this.rememberTask(data.task_id)
      const finishedNow = data.status === 'completed' || data.status === 'failed'
      if (finishedNow) this.stopPolling()
      if (!announce || previousStatus === data.status || !finishedNow) return
      this.$emit('saved')
      if (data.status === 'completed') this.$message.success(`成功创建 ${Number(data.success_count || this.results.length)} 个账号`)
      else this.$message.error(data.error_message || '创建任务已中断，请查看已完成结果')
    },
    async refreshTask(silent) {
      if (!this.task || !this.task.task_id || this.polling) return
      this.polling = true
      try {
        const response = await this.$api.userApi.batchStatus({ task_id: this.task.task_id })
        if (Number(response.code) !== 0 || !response.data || !response.data.found) throw Error(response.msg || '任务记录不存在')
        this.pollFailures = 0
        this.applyTask(response.data, true)
        if (!silent && this.taskActive && this.$message.info) this.$message.info('进度已更新')
      } catch (error) {
        this.pollFailures += 1
        if (!silent || this.pollFailures === 1) this.$message.error(error.message || '刷新创建进度失败')
      } finally {
        this.polling = false
        if (this.taskActive && this.visible) this.schedulePoll()
      }
    },
    schedulePoll() {
      this.stopPollTimer()
      const delay = this.pollFailures > 2 ? 3000 : 1200
      this.pollTimer = setTimeout(() => this.refreshTask(true), delay)
    },
    startPolling() {
      if (!this.taskActive || !this.visible) return
      this.schedulePoll()
    },
    stopPollTimer() {
      if (this.pollTimer) clearTimeout(this.pollTimer)
      this.pollTimer = null
    },
    stopPolling() {
      this.stopPollTimer()
      this.polling = false
    },
    resultText() {
      const header = '账号\t密码\t姓名\t性别\t上级邀请码\t客服'
      const lines = this.results.map(item => [
        item.account || '', item.password || '', item.realname || '', item.sex_label || '',
        item.parent_invite_code || '无', item.customer_account || '未指定'
      ].join('\t'))
      return [header].concat(lines).join('\n')
    },
    async copyResults() {
      if (!this.results.length || this.copying) return
      this.copying = true
      const text = this.resultText()
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text)
        } else {
          const area = document.createElement('textarea')
          area.value = text
          area.style.position = 'fixed'
          area.style.opacity = '0'
          document.body.appendChild(area)
          area.select()
          if (!document.execCommand('copy')) throw Error('浏览器拒绝复制')
          document.body.removeChild(area)
        }
        this.$message.success(`已复制 ${this.results.length} 个账号`)
      } catch (error) {
        this.$message.error('复制失败，请手动选择结果复制')
      } finally {
        this.copying = false
      }
    },
    createAgain() {
      const inviteCode = this.mentorMode ? this.form.parent_invite_code : ''
      this.stopPolling()
      this.rememberTask('')
      this.form = this.emptyForm()
      this.form.parent_invite_code = inviteCode
      this.results = []
      this.task = null
    },
    close(done) {
      if (this.submitting) return
      const wasVisible = this.visible
      if (wasVisible && this.taskActive && this.$message.info) this.$message.info('任务将在后台继续，重新打开可查看进度')
      this.stopPolling()
      this.visible = false
      if (typeof done === 'function') done()
    }
  },
  render(h) {
    const field = (label, child, wide) => h('el-form-item', { class: { 'is-wide': !!wide }, props: { label } }, [child])
    const countControl = h('div', { class: 'imgo-member-batch-count' }, [
      h('el-input-number', { props: { value: this.form.count, min: 1, max: 100, step: 1 }, on: { input: value => { this.form.count = value } } }),
      h('div', { class: 'imgo-member-batch-presets' }, [10, 20, 50, 100].map(value => h('button', { key: value, class: { 'is-active': Number(this.form.count) === value }, attrs: { type: 'button' }, on: { click: () => { this.form.count = value } } }, String(value))))
    ])
    const form = h('div', { class: 'imgo-member-batch-form' }, [
      h('div', { class: 'imgo-member-batch-intro' }, [
        h('div', { class: 'imgo-member-batch-intro-icon' }, [h('i', { class: 'el-icon-user-solid' })]),
        h('div', [h('strong', '批量生成成员账号'), h('p', `本次将创建 ${Number(this.form.count || 0)} 个账号。提交后可关闭弹窗或刷新网页，任务不会中断。`)])
      ]),
      field('账号个数', countControl),
      field('统一密码', h('el-input', { props: { value: this.form.password, showPassword: true, maxlength: 30, placeholder: '6–30 位密码' }, on: { input: value => { this.form.password = value } } })),
      field('账号前缀', h('div', { class: 'imgo-member-batch-prefix' }, [
        h('el-input', { props: { value: this.form.account_prefix, maxlength: 20, clearable: true, placeholder: '选填，例如 wuhu' }, on: { input: value => { this.form.account_prefix = value } } }),
        h('div', { class: 'imgo-member-batch-prefix-hint' }, this.accountPrefixHint)
      ])),
      field('姓名与性别', h('div', { class: 'imgo-member-batch-static' }, '中文姓名随机 2–4 个字，性别随机生成')),
      this.mentorMode
        ? field('上级邀请码', h('el-select', { props: { value: this.form.parent_invite_code, filterable: true, placeholder: '请选择本人或团队成员', loading: this.loading }, on: { input: value => { this.form.parent_invite_code = value } } }, this.inviterOptions.map(item => h('el-option', { key: item.user_id, props: { value: String(item.invite_code), label: `${this.optionLabel(item)} · ${item.invite_code}` } }))), true)
        : field('上级邀请码', h('el-input', { props: { value: this.form.parent_invite_code, maxlength: 6, clearable: true, placeholder: '选填；不填则无上级' }, on: { input: value => { this.form.parent_invite_code = String(value || '').replace(/\D/g, '').slice(0, 6) } } }), true),
      this.mentorMode
        ? field('专属客服', h('div', { class: 'imgo-member-batch-static is-required' }, '由导师设置中的默认客服自动分配，不允许手动修改'), true)
        : field('专属客服', h('el-select', { props: { value: this.form.customer_user_id || '', filterable: true, clearable: true, remote: true, remoteMethod: this.searchCustomers, loading: this.loading, placeholder: '选填；可搜索并指定客服' }, on: { input: value => { this.form.customer_user_id = Number(value || 0) } } }, this.activeCandidates.map(item => h('el-option', { key: item.user_id, props: { value: Number(item.user_id), label: this.optionLabel(item) } }))), true)
    ])
    const resultTable = () => h('div', { class: 'imgo-member-batch-result-scroll' }, [
      h('div', { class: 'imgo-member-batch-result-row is-header' }, ['账号', '密码', '姓名', '性别', '上级邀请码', '客服'].map(text => h('span', text))),
      ...this.results.map(item => h('div', { key: item.user_id, class: 'imgo-member-batch-result-row' }, [
        h('span', { class: 'is-account' }, item.account || '—'), h('span', item.password || '—'),
        h('span', item.realname || '—'), h('span', item.sex_label || '—'),
        h('span', item.parent_invite_code || '无'), h('span', item.customer_account || '未指定')
      ]))
    ])
    const progress = this.task ? h('section', { class: 'imgo-member-batch-progress' }, [
      h('div', { class: 'imgo-member-batch-progress-head' }, [
        h('div', [h('h3', this.taskStatusText), h('p', this.task.status === 'completed' ? '账号已经全部创建，可复制后保存。' : this.task.status === 'failed' ? '任务已停止，已创建的账号仍然有效。' : '正在后台逐个创建账号，请稍候。')]),
        h('el-tag', { props: { type: this.task.status === 'completed' ? 'success' : this.task.status === 'failed' ? 'danger' : 'primary', effect: 'dark' } }, this.taskStatusText)
      ]),
      h('el-progress', { props: { percentage: this.progressPercent, strokeWidth: 14, status: this.task.status === 'completed' ? 'success' : this.task.status === 'failed' ? 'exception' : undefined } }),
      h('div', { class: 'imgo-member-batch-metrics' }, [
        ['计划创建', Number(this.task.total_count || 0), '个'],
        ['已经创建', Number(this.task.success_count || 0), '个'],
        ['剩余数量', Math.max(0, Number(this.task.total_count || 0) - Number(this.task.completed_count || 0)), '个']
      ].map(metric => h('div', [h('span', metric[0]), h('strong', String(metric[1])), h('small', metric[2])]))),
      h('div', { class: 'imgo-member-batch-recovery' }, [
        h('i', { class: 'el-icon-refresh-right' }),
        h('span', '任务已保存到服务器，关闭弹窗或刷新网页后，再次点击“批量创建账号”即可恢复。'),
        h('code', `任务 ${String(this.task.task_id || '').slice(0, 10)}…`)
      ]),
      this.task.status === 'failed' ? h('el-alert', { props: { type: 'error', showIcon: true, closable: false, title: this.task.error_message || '创建任务已中断' } }) : null,
      this.results.length ? h('div', { class: 'imgo-member-batch-created' }, [h('div', { class: 'imgo-member-batch-created-title' }, `已生成账号（${this.results.length}）`), resultTable()]) : null
    ]) : null
    let footer
    if (!this.task) {
      footer = [
        h('el-button', { props: { disabled: this.submitting }, on: { click: () => this.close() } }, '取消'),
        h('el-button', { props: { type: 'primary', loading: this.submitting, disabled: this.loading }, on: { click: this.submit } }, `开始创建 ${Number(this.form.count || 0)} 个账号`)
      ]
    } else if (this.taskActive) {
      footer = [
        h('el-button', { props: { loading: this.polling }, on: { click: () => this.refreshTask(false) } }, '刷新进度'),
        h('el-button', { props: { type: 'primary' }, on: { click: () => this.close() } }, '关闭（后台继续）')
      ]
    } else {
      footer = [
        h('el-button', { on: { click: this.createAgain } }, '继续创建'),
        h('el-button', { props: { type: 'primary', loading: this.copying, disabled: !this.results.length }, on: { click: this.copyResults } }, '一键复制全部'),
        h('el-button', { on: { click: () => this.close() } }, '关闭')
      ]
    }
    return h('el-dialog', {
      class: 'imgo-member-batch-dialog-host',
      props: { title: '批量创建账号', visible: this.visible, width: '820px', appendToBody: true, closeOnClickModal: false, customClass: 'imgo-member-batch-dialog', beforeClose: this.close },
      on: { 'update:visible': value => { if (!value) this.close() } }
    }, [
      this.task ? progress : h('el-form', { directives: [{ name: 'loading', value: this.loading }], props: { labelPosition: 'top' } }, [form]),
      h('span', { slot: 'footer' }, footer)
    ])
  }
}
/* IMGO_MEMBER_BATCH_CREATE_END *//* IMGO_MEMBER_GOOGLE_AUTH_BEGIN */const ImgoMemberGoogleAuthDialog = {
  name: 'ImgoMemberGoogleAuthDialog',
  data() {
    return { visible: false, loading: false, row: {}, detail: {}, code: '' }
  },
  methods: {
    async open(row) {
      this.row = row || {}
      this.detail = {}
      this.code = ''
      this.visible = true
      await this.load(false)
    },
    async load(reset) {
      this.loading = true
      try {
        const response = await this.$api.userApi.googleAuthDetail({ user_id: Number(this.row.user_id), reset: reset ? 1 : 0 })
        if (Number(response.code) === 0) {
          this.detail = response.data || {}
          this.code = ''
        }
      } finally { this.loading = false }
    },
    async bind() {
      if (!/^\d{6}$/.test(String(this.code || ''))) return this.$message.error('请输入 Google Authenticator 中的 6 位验证码')
      this.loading = true
      try {
        const response = await this.$api.userApi.googleAuthBind({ user_id: Number(this.row.user_id), setup_token: this.detail.setup_token, code: this.code })
        if (Number(response.code) === 0) {
          this.detail = { ...this.detail, bound: true, setup: false, secret: '', qr_data: '' }
          this.code = ''
          this.$message.success('谷歌验证绑定成功')
        }
      } finally { this.loading = false }
    },
    async unbind() {
      try {
        await this.$confirm('解除后，该成员在重新绑定前无法通过已开启的后台谷歌验证。', '解除谷歌验证', { type: 'warning', confirmButtonText: '确认解除', cancelButtonText: '取消' })
        this.loading = true
        const response = await this.$api.userApi.googleAuthUnbind({ user_id: Number(this.row.user_id) })
        if (Number(response.code) === 0) {
          this.$message.success('已解除谷歌验证')
          await this.load(false)
        }
      } catch (_) {
      } finally { this.loading = false }
    },
    copySecret() {
      this.$clipboard(this.detail.secret || '')
      this.$message.success('密钥已复制')
    }
  },
  render(h) {
    const setup = !!this.detail.setup
    return h('el-dialog', {
      props: { title: `${this.row.account || this.row.realname || '成员'} · 谷歌设置`, visible: this.visible, width: '520px', appendToBody: true, closeOnClickModal: false },
      on: { 'update:visible': value => { this.visible = value } }
    }, [
      h('div', { class: 'imgo-google-auth-dialog', directives: [{ name: 'loading', value: this.loading }] }, [
        h('el-alert', { props: { type: this.detail.bound && !setup ? 'success' : 'warning', closable: false, title: this.detail.bound && !setup ? '该成员已绑定独立谷歌验证' : '请让该成员使用 Google Authenticator 扫描二维码' } }),
        setup ? h('div', { class: 'imgo-google-auth-setup' }, [
          h('img', { class: 'imgo-google-auth-qr', attrs: { src: this.detail.qr_data, alt: 'Google Authenticator 二维码' } }),
          h('div', { class: 'imgo-google-auth-fields' }, [
            h('p', ['账号：', h('strong', [this.detail.account || this.row.account || '—'])]),
            h('p', ['密钥：']),
            h('div', { class: 'imgo-google-auth-secret' }, [
              h('code', [this.detail.secret || '']),
              h('el-button', { props: { type: 'text' }, on: { click: this.copySecret } }, ['复制'])
            ]),
            h('el-input', { props: { value: this.code, maxlength: 6, placeholder: '输入 6 位验证码完成绑定' }, on: { input: value => { this.code = String(value || '').replace(/\D/g, '').slice(0, 6) }, keyup: event => { if (event.key === 'Enter') this.bind() } } }),
            h('div', { class: 'imgo-google-auth-expire' }, ['二维码和密钥 10 分钟内有效'])
          ])
        ]) : null
      ]),
      h('span', { slot: 'footer' }, setup ? [
        this.detail.bound ? h('el-button', { on: { click: () => this.load(false) } }, ['取消重新绑定']) : null,
        h('el-button', { props: { type: 'primary', loading: this.loading }, on: { click: this.bind } }, ['验证并绑定'])
      ] : [
        h('el-button', { props: { type: 'danger', plain: true }, on: { click: this.unbind } }, ['解除绑定']),
        h('el-button', { props: { type: 'primary' }, on: { click: () => this.load(true) } }, ['重新绑定'])
      ])
    ])
  }
}
/* IMGO_MEMBER_GOOGLE_AUTH_END *//* IMGO_MEMBER_AGENT_SETTING_BEGIN */// Vue 2 dialog injected into the compiled member page.
const ImgoMemberAgentSettingDialog = {
  name: 'ImgoMemberAgentSettingDialog',
  data() {
    return {
      visible: false, row: null, loading: false, saving: false, error: '', serial: 0,
      inheritAutoUser: true, inheritAutoGroup: true,
      identityEnabled: true,
      withdrawalEnabled: true,
      withdrawalEnabledInherited: true,
      withdrawalPasswordRequired: false,
      withdrawalPasswordInherited: true,
      globalWithdrawalPasswordRequired: false,
      withdrawalMethods: { bank: true, alipay: true, wechat: true },
      autoAddUser: { status: 0, user_ids: [], welcome: '' },
      autoAddGroup: { status: 0, mode: 'create', group_id: 0, owner_uid: 0, userMax: 5, name: '' },
      globalAutoUser: {}, globalAutoGroup: {}, options: [], groupOptions: [], groupLoadError: '', unavailableNotice: ''
    }
  },
  computed: {
    isSuperOperator() { return Number((this.$store.state.userInfo || {}).user_id) === 1 }
  },
  methods: {
    canManageRow(row) {
      const user = this.$store.state.userInfo || {}
      return !!row && Number(row.admin_role_agent_mode) === 1 && (Number(user.user_id) === 1 || (Number(user.user_id) === Number(row.user_id) && Number(row.is_self) === 1))
    },
    async open(row) {
      if (!this.canManageRow(row) || this.saving) return
      if (this.visible && this.row && Number(this.row.user_id) === Number(row.user_id) && !this.error) return
      const serial = ++this.serial
      this.row = row
      this.visible = true
      this.loading = true
      this.error = ''
      this.options = []
      this.groupOptions = []
      this.groupLoadError = ''
      this.unavailableNotice = ''
      try {
        const [detail, options, groups] = await Promise.all([
          this.$api.agentSettingApi.detail({ agent_user_id: Number(row.user_id) }),
          this.loadOptions(row),
          this.loadGroupOptions().catch(error => {
            this.groupLoadError = error.message || '读取已有群聊失败'
            return []
          })
        ])
        if (serial !== this.serial) return
        if (Number(detail.code) !== 0) throw Error(detail.msg || '读取导师设置失败')
        this.options = options
        const allowedOwners = new Set(options.map(option => Number(option.user_id)))
        this.groupOptions = this.isSuperOperator ? groups : groups.filter(group => allowedOwners.has(Number(group.owner_id)))
        this.applyDetail(detail.data || {})
      } catch (error) {
        if (serial === this.serial) this.error = error.message || '读取导师设置失败'
      } finally {
        if (serial === this.serial) this.loading = false
      }
    },
    async loadOptions(row) {
      const options = Number(row.status) === 1 ? [{ user_id: Number(row.user_id), account: row.account || String(row.user_id), status: row.status }] : []
      let page = 1, fetched = 0
      while (true) {
        const response = await this.$api.userApi.getUserList({ keywords: this.isSuperOperator ? row.account : '', referral_scope: 'all', page, limit: 200 })
        if (Number(response.code) !== 0) throw Error(response.msg || '读取下级账号失败')
        if (!Array.isArray(response.data)) throw Error('下级账号数据无效')
        fetched += response.data.length
        options.push(...response.data.filter(item => Number(item.status) === 1))
        if (response.data.length < 200 || fetched >= Number(response.count || 0)) break
        page++
      }
      return options.filter((item, index, all) => all.findIndex(candidate => Number(candidate.user_id) === Number(item.user_id)) === index)
    },
    async loadGroupOptions() {
      const groups = []
      let page = 1
      while (page <= 50) {
        const response = await this.$api.groupApi.getGroupList({ page, limit: 200 })
        if (Number(response.code) !== 0) throw Error(response.msg || '读取已有群聊失败')
        if (!Array.isArray(response.data)) throw Error('已有群聊数据无效')
        groups.push(...response.data)
        if (response.data.length < 200 || groups.length >= Number(response.count || 0)) break
        page++
      }
      return groups.filter((item, index, all) => Number(item.group_id) > 0 && all.findIndex(candidate => Number(candidate.group_id) === Number(item.group_id)) === index)
    },
    applyDetail(detail) {
      this.inheritAutoUser = detail.inherit_auto_user === true
      this.inheritAutoGroup = detail.inherit_auto_group === true
      this.identityEnabled = detail.identity_enabled !== false && Number(detail.identity_enabled) !== 0
      this.withdrawalEnabled = detail.withdrawal_enabled !== false && Number(detail.withdrawal_enabled) !== 0
      this.withdrawalEnabledInherited = detail.withdrawal_enabled_inherited === true
      this.withdrawalPasswordRequired = detail.withdrawal_password_required === true || Number(detail.withdrawal_password_required) === 1
      this.withdrawalPasswordInherited = detail.withdrawal_password_required_inherited !== false
      this.globalWithdrawalPasswordRequired = detail.global_withdrawal_password_required === true || Number(detail.global_withdrawal_password_required) === 1
      const withdrawal = detail.withdrawal_methods || {}
      this.withdrawalMethods = {
        bank: withdrawal.bank !== false && Number(withdrawal.bank) !== 0,
        alipay: withdrawal.alipay !== false && Number(withdrawal.alipay) !== 0,
        wechat: withdrawal.wechat !== false && Number(withdrawal.wechat) !== 0
      }
      this.globalAutoUser = detail.global_auto_add_user || {}
      this.globalAutoGroup = detail.global_auto_add_group || {}
      const user = this.inheritAutoUser ? this.globalAutoUser : detail.auto_add_user || {}
      const group = this.inheritAutoGroup ? this.globalAutoGroup : detail.auto_add_group || {}
      const allowed = new Set(this.options.map(option => Number(option.user_id)))
      const userIDs = Array.isArray(user.user_ids) ? user.user_ids.map(Number) : []
      const ownerID = Number(group.owner_uid || 0)
      const mode = group.mode === 'existing' ? 'existing' : 'create'
      const groupID = Number(group.group_id || 0)
      const allowedGroups = new Set(this.groupOptions.map(option => Number(option.group_id)))
      this.unavailableNotice = (!this.inheritAutoUser && userIDs.some(id => !allowed.has(id))) || (!this.inheritAutoGroup && mode === 'create' && ownerID > 0 && !allowed.has(ownerID)) || (!this.inheritAutoGroup && mode === 'existing' && groupID > 0 && !allowedGroups.has(groupID))
        ? '已保存的客服、群主或已有群已停用或不在导师范围，已从可编辑配置移除；请重新选择后保存。' : ''
      this.autoAddUser = { status: Number(user.status) === 1 ? 1 : 0, user_ids: userIDs.filter(id => allowed.has(id)), welcome: user.welcome || '' }
      this.autoAddGroup = { status: Number(group.status) === 1 ? 1 : 0, mode, group_id: allowedGroups.has(groupID) ? groupID : 0, owner_uid: allowed.has(ownerID) ? ownerID : 0, userMax: Number(group.userMax || 5), name: group.name || '' }
      if (this.row) {
        this.$set(this.row, 'agent_setting_inherit_auto_user', this.inheritAutoUser)
        this.$set(this.row, 'agent_setting_inherit_auto_group', this.inheritAutoGroup)
      }
    },
    close() {
      if (this.saving) return
      this.visible = false
      this.row = null
      this.serial++
    },
    async submit() {
      if (!this.row || this.loading || this.saving || this.error || !this.canManageRow(this.row)) return
      if (!this.inheritAutoUser && this.autoAddUser.status === 1 && !this.autoAddUser.user_ids.length) {
        this.$message.error('请选择至少一位自动添加的客服账号')
        return
      }
      if (!this.inheritAutoGroup && this.autoAddGroup.status === 1) {
        if (!Number.isInteger(Number(this.autoAddGroup.userMax)) || Number(this.autoAddGroup.userMax) < 5 || Number(this.autoAddGroup.userMax) > 10000) {
          this.$message.error('请填写 5 到 10000 的成员上限')
          return
        }
        if (this.autoAddGroup.mode === 'existing' && !this.autoAddGroup.group_id) {
          this.$message.error('请选择要自动加入的已有群聊')
          return
        }
        if (this.autoAddGroup.mode !== 'existing' && (!this.autoAddGroup.owner_uid || !this.autoAddGroup.name.trim())) {
          this.$message.error('请选择群主并填写群名称')
          return
        }
      }
      const payload = {
        agent_user_id: Number(this.row.user_id),
        inherit_auto_user: this.inheritAutoUser,
        inherit_auto_group: this.inheritAutoGroup,
        identity_enabled: this.identityEnabled,
        withdrawal_enabled: this.withdrawalEnabled,
        withdrawal_password_required: this.withdrawalPasswordRequired,
        withdrawal_password_required_inherited: this.withdrawalPasswordInherited,
        withdrawal_methods: { ...this.withdrawalMethods },
        auto_add_user: { status: Number(this.autoAddUser.status), user_ids: this.autoAddUser.user_ids.map(Number), welcome: this.autoAddUser.welcome },
        auto_add_group: { status: Number(this.autoAddGroup.status), mode: this.autoAddGroup.mode === 'existing' ? 'existing' : 'create', group_id: Number(this.autoAddGroup.group_id), owner_uid: Number(this.autoAddGroup.owner_uid), userMax: Number(this.autoAddGroup.userMax), name: this.autoAddGroup.name.trim() }
      }
      this.saving = true
      try {
        const response = await this.$api.agentSettingApi.save(payload)
        if (Number(response.code) !== 0) throw Error(response.msg || '保存导师设置失败')
      } catch (error) {
        this.$message.error(error.message || '保存导师设置失败')
        this.saving = false
        return
      }
      this.$set(this.row, 'agent_setting_inherit_auto_user', payload.inherit_auto_user)
      this.$set(this.row, 'agent_setting_inherit_auto_group', payload.inherit_auto_group)
      this.$set(this.row, 'agent_setting_identity_enabled', payload.identity_enabled)
      this.$set(this.row, 'agent_setting_withdrawal_enabled', payload.withdrawal_enabled)
      this.$set(this.row, 'agent_setting_withdrawal_password_required', payload.withdrawal_password_required)
      this.$set(this.row, 'agent_setting_withdrawal_password_required_inherited', payload.withdrawal_password_required_inherited)
      this.$set(this.row, 'agent_setting_withdrawal_methods', payload.withdrawal_methods)
      this.$emit('saved', payload.agent_user_id)
      this.$message.success('导师设置已保存')
      try {
        const fresh = await this.$api.agentSettingApi.detail({ agent_user_id: payload.agent_user_id })
        if (Number(fresh.code) !== 0) throw Error(fresh.msg || '刷新导师设置失败')
        this.applyDetail(fresh.data || {})
      } catch (error) {
        this.$message.warning('导师设置已保存，刷新失败；请重新打开查看最新设置')
        this.visible = false
        this.row = null
        this.serial++
      } finally { this.saving = false }
    }
  },
  render(h) {
    const field = (label, child) => h('el-form-item', { props: { label, labelWidth: '115px' } }, [child])
    const switchField = (value, disabled, change, label) => h('el-switch', {
      props: { value, disabled, activeValue: 1, inactiveValue: 0 }, attrs: { 'aria-label': label }, on: { input: change }
    })
    const inheritSwitch = (value, change) => h('el-switch', {
      props: { value, disabled: this.loading || this.saving }, attrs: { 'aria-label': '继承全局设置' }, on: { input: change }
    })
    const optionNodes = this.options.map(item => h('el-option', { key: item.user_id, props: { value: Number(item.user_id), label: `${item.account || item.user_id}（ID ${item.user_id}）` } }))
    const groupOptionNodes = this.groupOptions.map(item => h('el-option', { key: item.group_id, props: { value: Number(item.group_id), label: `${item.name || '未命名群聊'}（群号 ${item.group_id}，${Number(item.user_count || 0)}人）` } }))
    const inherited = (config, isGroup) => h('div', { class: 'imgo-agent-global-summary' }, [
      h('span', {}, Number(config.status) === 1 ? '全局已开启' : '全局已关闭'),
      isGroup ? h('span', {}, config.mode === 'existing' ? `已有群 · 群号 ${config.group_id || '—'}` : config.name || '未设置群名称') : h('span', {}, (Array.isArray(config.user_ids) ? config.user_ids.length : 0) + ' 位客服'),
      isGroup ? h('span', {}, config.mode === 'existing' ? ` · 人数上限 ${config.userMax || '—'}` : ` · 群主 ID ${config.owner_uid || '—'} · 人数上限 ${config.userMax || '—'}`) : h('span', {}, ` · 欢迎语：${config.welcome || '无'}`)
    ])
    const disabledUser = this.loading || this.saving
    const disabledGroup = this.loading || this.saving
    const userFields = [
      field('自动添加好友', switchField(this.autoAddUser.status, disabledUser, value => { this.inheritAutoUser = false; this.autoAddUser.status = value }, '自动添加好友')),
      field('客服账号', h('el-select', { props: { value: this.autoAddUser.user_ids, multiple: true, filterable: true, disabled: disabledUser || this.autoAddUser.status !== 1, placeholder: '选择导师或下级账号' }, on: { input: value => { this.inheritAutoUser = false; this.autoAddUser.user_ids = value } } }, optionNodes)),
      field('欢迎语', h('el-input', { props: { value: this.autoAddUser.welcome, disabled: disabledUser || this.autoAddUser.status !== 1 }, attrs: { maxlength: 500 }, on: { input: value => { this.inheritAutoUser = false; this.autoAddUser.welcome = value } } }))
    ]
    const groupFields = [
      field('自动加入群聊', switchField(this.autoAddGroup.status, disabledGroup, value => { this.inheritAutoGroup = false; this.autoAddGroup.status = value }, '自动加入群聊')),
      field('加入方式', h('el-radio-group', { props: { value: this.autoAddGroup.mode, disabled: disabledGroup || this.autoAddGroup.status !== 1 }, on: { input: value => { this.inheritAutoGroup = false; this.autoAddGroup.mode = value } } }, [
        h('el-radio-button', { props: { label: 'create' } }, '自动新建群'),
        h('el-radio-button', { props: { label: 'existing' } }, '加入已有群')
      ]))
    ]
    if (this.autoAddGroup.mode === 'existing') {
      groupFields.push(field('已有群聊', h('el-select', { props: { value: this.autoAddGroup.group_id || '', filterable: true, clearable: true, disabled: disabledGroup || this.autoAddGroup.status !== 1, placeholder: '选择已经创建好的群聊' }, on: { input: value => { this.inheritAutoGroup = false; this.autoAddGroup.group_id = Number(value || 0) } } }, groupOptionNodes)))
    } else {
      groupFields.push(field('群主', h('el-select', { props: { value: this.autoAddGroup.owner_uid, filterable: true, disabled: disabledGroup || this.autoAddGroup.status !== 1, placeholder: '选择导师或下级账号' }, on: { input: value => { this.inheritAutoGroup = false; this.autoAddGroup.owner_uid = value } } }, optionNodes)))
      groupFields.push(field('群名称', h('el-input', { props: { value: this.autoAddGroup.name, disabled: disabledGroup || this.autoAddGroup.status !== 1 }, attrs: { maxlength: 100 }, on: { input: value => { this.inheritAutoGroup = false; this.autoAddGroup.name = value } } })))
    }
    groupFields.push(field('人数上限', h('el-input-number', { props: { value: this.autoAddGroup.userMax, min: 5, max: 10000, disabled: disabledGroup || this.autoAddGroup.status !== 1 }, on: { input: value => { this.inheritAutoGroup = false; this.autoAddGroup.userMax = value } } })))
    return h('el-dialog', {
      props: { title: `导师设置 · ${this.row ? this.row.account || this.row.user_id : ''}`, visible: this.visible, width: '680px', appendToBody: true, closeOnClickModal: false, showClose: !this.saving },
      on: { close: this.close }
    }, this.visible ? [
      this.error ? h('el-alert', { props: { title: this.error, type: 'error', showIcon: true, closable: false } }) : null,
      this.error ? h('el-button', { props: { type: 'text' }, on: { click: () => this.open(this.row) } }, '重试') : null,
      this.unavailableNotice ? h('el-alert', { props: { title: this.unavailableNotice, type: 'warning', showIcon: true, closable: false } }) : null,
      h('div', { class: 'imgo-agent-setting-body', directives: [{ name: 'loading', value: this.loading }] }, [
        h('section', { class: 'imgo-agent-setting-section' }, [
          h('h3', {}, 'H5 实名认证'),
          h('el-form', { class: 'imgo-agent-identity-form' }, [
            field('向下级显示', h('el-switch', {
              props: { value: this.identityEnabled, disabled: this.loading || this.saving },
              attrs: { 'aria-label': '下级实名认证' },
              on: { input: value => { this.identityEnabled = Boolean(value) } }
            }))
          ]),
          h('div', { class: 'imgo-agent-setting-hint' }, '开启后，下级 H5 显示实名认证入口和状态；关闭后隐藏相关信息，并禁止直接提交实名认证。')
        ]),
        h('section', { class: 'imgo-agent-setting-section' }, [
          h('h3', {}, '团队提现'),
          h('el-form', { class: 'imgo-agent-withdrawal-form' }, [
            field('允许提现', h('el-switch', {
              props: { value: this.withdrawalEnabled, disabled: this.loading || this.saving },
              attrs: { 'aria-label': '允许团队提现' },
              on: { input: value => { this.withdrawalEnabled = Boolean(value); this.withdrawalEnabledInherited = false } }
            })),
            field('密码规则', h('div', { class: 'imgo-agent-withdrawal-password-rule' }, [
              h('el-switch', {
                props: { value: this.withdrawalPasswordInherited, disabled: this.loading || this.saving },
                attrs: { 'aria-label': '继承全局提现密码' },
                on: { input: value => {
                  this.withdrawalPasswordInherited = Boolean(value)
                  if (this.withdrawalPasswordInherited) this.withdrawalPasswordRequired = this.globalWithdrawalPasswordRequired
                } }
              }),
              h('span', {}, this.withdrawalPasswordInherited ? '继承全局' : '独立设置')
            ])),
            field('要求密码', h('el-switch', {
              props: { value: this.withdrawalPasswordRequired, disabled: this.loading || this.saving || this.withdrawalPasswordInherited || !this.withdrawalEnabled },
              attrs: { 'aria-label': '团队提现密码' },
              on: { input: value => { this.withdrawalPasswordRequired = Boolean(value) } }
            })),
            field('银行卡', h('el-switch', {
              props: { value: this.withdrawalMethods.bank, disabled: this.loading || this.saving || !this.withdrawalEnabled },
              attrs: { 'aria-label': '下级银行卡提现' },
              on: { input: value => { this.withdrawalMethods.bank = Boolean(value) } }
            })),
            field('支付宝收款码', h('el-switch', {
              props: { value: this.withdrawalMethods.alipay, disabled: this.loading || this.saving || !this.withdrawalEnabled },
              attrs: { 'aria-label': '下级支付宝提现' },
              on: { input: value => { this.withdrawalMethods.alipay = Boolean(value) } }
            })),
            field('微信收款码', h('el-switch', {
              props: { value: this.withdrawalMethods.wechat, disabled: this.loading || this.saving || !this.withdrawalEnabled },
              attrs: { 'aria-label': '下级微信提现' },
              on: { input: value => { this.withdrawalMethods.wechat = Boolean(value) } }
            }))
          ]),
          h('div', { class: 'imgo-agent-setting-hint' }, [
            this.withdrawalEnabledInherited
              ? '提现功能当前继承超级管理员的全局开关；保存后将成为本导师团队的独立开关。'
              : '提现功能开关只影响本导师及其团队成员，不影响其他导师团队。',
            h('br'),
            this.withdrawalPasswordInherited
              ? `提现密码当前继承全局设置（${this.globalWithdrawalPasswordRequired ? '必须验证' : '无需验证'}）。`
              : `提现密码已由本导师独立设置为“${this.withdrawalPasswordRequired ? '必须验证' : '无需验证'}”。`
          ])
        ]),
        h('section', { class: 'imgo-agent-setting-section' }, [
          h('h3', {}, '自动添加好友'),
          field('继承全局设置', inheritSwitch(this.inheritAutoUser, value => { this.inheritAutoUser = value })),
          this.inheritAutoUser ? inherited(this.globalAutoUser, false) : null,
          h('el-form', {}, userFields)
        ]),
        h('section', { class: 'imgo-agent-setting-section' }, [
          h('h3', {}, '自动加入群聊'),
          field('继承全局设置', inheritSwitch(this.inheritAutoGroup, value => { this.inheritAutoGroup = value })),
          this.inheritAutoGroup ? inherited(this.globalAutoGroup, true) : null,
          this.groupLoadError ? h('el-alert', { props: { title: this.groupLoadError, type: 'warning', showIcon: true, closable: false } }) : null,
          h('el-form', {}, groupFields)
        ])
      ]),
      h('span', { slot: 'footer' }, [
        h('el-button', { props: { disabled: this.saving }, on: { click: this.close } }, '关闭'),
        h('el-button', { props: { type: 'primary', loading: this.saving, disabled: this.loading || !!this.error }, on: { click: this.submit } }, '保存')
      ])
    ] : [])
  }
}
/* IMGO_MEMBER_AGENT_SETTING_END *//* IMGO_MEMBER_ROLE_BEGIN */const ImgoMemberRoleSelect = {
  name: 'ImgoMemberRoleSelect',
  props: { row: { type: Object, required: true } },
  data() { return { roles: [], saving: false } },
  computed: {
    isSuperOperator() { return Number((this.$store.state.userInfo || {}).user_id) === 1 },
    roleValue() { return Number(this.row.admin_role_id || 0) },
    roleLabel() { return this.row.admin_role_name || (Number(this.row.user_id) === 1 ? '超级管理员' : '普通用户') }
  },
  watch: {
    'row.user_id'() { return this.loadRoles() },
    isSuperOperator() { return this.loadRoles() }
  },
  mounted() {
    this.loadRoles()
  },
  methods: {
    loadRoles() {
      const userID = Number(this.row.user_id)
      if (!this.isSuperOperator || userID === 1) {
        this.roles = []
        return Promise.resolve([])
      }
      if (!window.__imgoRoleOptionsPromise) {
        window.__imgoRoleOptionsPromise = this.$api.roleApi.index({}).then(result => {
          if (result.code !== 0) throw Error(result.msg || '读取角色失败')
          return Array.isArray(result.data) ? result.data.filter(role => !role.builtin && Number(role.role_id) > 0) : []
        }).catch(error => { window.__imgoRoleOptionsPromise = null; throw error })
      }
      return window.__imgoRoleOptionsPromise.then(roles => {
        if (this.isSuperOperator && Number(this.row.user_id) === userID && userID !== 1) this.roles = roles
        return roles
      }).catch(error => {
        if (Number(this.row.user_id) === userID) this.$message.error(error.message || '读取角色失败')
        return []
      })
    },
    async change(adminRoleID) {
      if (this.saving || Number(adminRoleID) === this.roleValue) return
      const previousID = this.roleValue
      const previousName = this.roleLabel
      const previousAgentMode = Number(this.row.admin_role_agent_mode || 0)
      const selected = this.roles.find(role => Number(role.role_id) === Number(adminRoleID))
      this.$set(this.row, 'admin_role_id', Number(adminRoleID))
      this.$set(this.row, 'admin_role_name', selected ? selected.name : '普通用户')
      this.$set(this.row, 'admin_role_agent_mode', selected ? Number(selected.agent_mode || 0) : 0)
      this.saving = true
      try {
        const result = await this.$api.userApi.setRole({ user_id: this.row.user_id, admin_role_id: Number(adminRoleID) })
        if (result.code !== 0) throw Error(result.msg || '角色设置失败')
        this.$message.success('角色已更新')
      } catch (error) {
        this.$set(this.row, 'admin_role_id', previousID)
        this.$set(this.row, 'admin_role_name', previousName)
        this.$set(this.row, 'admin_role_agent_mode', previousAgentMode)
        this.$message.error(error.message || '角色设置失败')
      } finally { this.saving = false }
    }
  },
  render(h) {
    if (!this.isSuperOperator || Number(this.row.user_id) === 1) {
      const tags = [h('el-tag', { props: { size: 'mini', type: Number(this.row.user_id) === 1 ? 'danger' : 'info' } }, this.roleLabel)]
      if (Number(this.row.is_self) === 1) tags.push(h('el-tag', { class: 'imgo-member-self-tag', props: { size: 'mini', type: 'success' } }, '我自己'))
      return h('div', { class: 'imgo-member-role-labels' }, tags)
    }
    const options = [h('el-option', { key: 0, props: { label: '普通用户', value: 0 } })]
    for (const role of this.roles) {
      options.push(h('el-option', { key: role.role_id, props: { label: role.name, value: Number(role.role_id), disabled: Number(role.status) !== 1 } }))
    }
    return h('el-select', {
      class: 'imgo-member-role-select',
      props: { value: this.roleValue, size: 'mini', loading: this.saving, disabled: this.saving },
      on: { input: this.change }
    }, options)
  }
}
/* IMGO_MEMBER_ROLE_END *//* IMGO_INVITE_COPY_BEGIN */// Small Vue 2 cell component: display one invite code and copy it on demand.
const ImgoInviteCodeCopy = {
  name: 'ImgoInviteCodeCopy',
  props: {
    code: { type: [String, Number], default: '' }
  },
  computed: {
    normalizedCode() { return String(this.code || '').trim() }
  },
  methods: {
    copyWithLegacyAPI(text) {
      const input = document.createElement('textarea')
      input.value = text
      input.setAttribute('readonly', '')
      input.style.position = 'fixed'
      input.style.left = '-9999px'
      input.style.opacity = '0'
      document.body.appendChild(input)
      input.select()
      const copied = document.execCommand('copy')
      document.body.removeChild(input)
      if (!copied) throw Error('copy command failed')
    },
    async copy() {
      const text = this.normalizedCode
      if (!text) {
        this.$message.warning('暂无邀请码')
        return
      }
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text)
        } else {
          this.copyWithLegacyAPI(text)
        }
        this.$message.success('邀请码已复制')
      } catch (_) {
        this.$message.error('复制失败，请手动复制')
      }
    }
  },
  render(h) {
    const code = this.normalizedCode
    const children = [h('span', { class: 'imgo-invite-code-value' }, code || '—')]
    if (code) {
      children.push(h('el-button', {
        props: { type: 'text', size: 'mini' },
        attrs: { type: 'button', title: '复制邀请码', 'aria-label': `复制邀请码 ${code}` },
        on: { click: this.copy }
      }, '复制'))
    }
    return h('div', { class: 'imgo-invite-code-copy' }, children)
  }
}
/* IMGO_INVITE_COPY_END *//* IMGO_MEMBER_INVITE_CODE_BEGIN */// Small Vue 2 dialog owned by the existing member list's More menu.
const ImgoMemberInviteCodeDialog = {
  name: 'ImgoMemberInviteCodeDialog',
  data() {
    return { visible: false, member: null, draft: '', saving: false }
  },
  computed: {
    valid() { return /^\d{6}$/.test(this.draft) },
    changed() { return this.member && this.draft !== this.member.invite_code }
  },
  methods: {
    open(row) {
      if (!row || Number(row.user_id) < 1) return
      this.member = row
      this.draft = String(row.invite_code || '')
      this.visible = true
      this.$nextTick(() => this.$refs.codeInput && this.$refs.codeInput.focus())
    },
    close() { if (!this.saving) this.visible = false },
    async save() {
      if (this.saving || !this.member) return
      if (!this.valid) { this.$message.warning('邀请码必须是 6 位纯数字'); return }
      if (!this.changed) { this.close(); return }
      this.saving = true
      try {
        const result = await this.$api.userApi.setInviteCode({ user_id: this.member.user_id, invite_code: this.draft })
        if (Number(result.code) !== 0) throw Error(result.msg || '保存邀请码失败')
        this.$set(this.member, 'invite_code', this.draft)
        this.$message.success('邀请码已修改')
        this.visible = false
      } catch (error) {
        this.$message.error(error.message || '保存邀请码失败')
      } finally {
        this.saving = false
      }
    }
  },
  render(h) {
    const member = this.member || {}
    return h('el-dialog', {
      props: { title: '修改邀请码', visible: this.visible, width: '420px', appendToBody: true, closeOnClickModal: false },
      on: { close: this.close }
    }, this.visible ? [
      h('p', { style: { marginTop: '0', color: '#606266' } }, `成员：${member.account || member.realname || member.user_id}`),
      h('el-input', {
        ref: 'codeInput',
        props: { value: this.draft, maxlength: 6, clearable: true, placeholder: '请输入 6 位数字邀请码', disabled: this.saving },
        attrs: { inputmode: 'numeric' },
        on: { input: value => { this.draft = String(value) }, keyup: event => { if (event.key === 'Enter') this.save() } }
      }),
      h('p', { style: { color: '#909399', fontSize: '12px' } }, '保存前会检查唯一性；已被其他成员使用的邀请码不能保存。'),
      h('span', { slot: 'footer' }, [
        h('el-button', { props: { disabled: this.saving }, on: { click: this.close } }, '取消'),
        h('el-button', { props: { type: 'primary', disabled: !this.valid || !this.changed, loading: this.saving }, on: { click: this.save } }, '保存')
      ])
    ] : [])
  }
}
/* IMGO_MEMBER_INVITE_CODE_END *//* IMGO_MEMBER_REMARK_BEGIN */const ImgoMemberRemark = {
 name: 'ImgoMemberRemark',
 props: {row: {type: Object, required: true}},
 data() { return {editing: false, draft: '', saving: false}; },
 methods: {
  open() { this.draft = this.row.remark || ''; this.editing = true; this.$nextTick(() => this.$refs.input.focus()); },
  async save() {
   if (this.saving) return;
   if (this.draft === (this.row.remark || '')) { this.editing = false; return; }
   this.saving = true;
   try {
    const result = await this.$api.userApi.setRemark({user_id: this.row.user_id, remark: this.draft});
    if (Number(result.code) !== 0) throw new Error(result.msg || '保存失败');
    this.$set(this.row, 'remark', this.draft); this.editing = false; this.$message.success('备注已保存');
   } catch (error) { this.$message.error(error.message || '保存失败，请重试'); }
   finally { this.saving = false; }
  }
 },
 render(h) {
  if (!this.editing) return h('button', {class: 'imgo-inline-remark', attrs: {type: 'button', title: '点击编辑备注'}, on: {click: this.open}}, [
   h('span', this.row.remark || '添加备注'), h('i', {class: 'el-icon-edit'})
  ]);
  return h('div', {class: 'imgo-inline-remark-form'}, [
   h('el-input', {ref: 'input', props: {type: 'textarea', value: this.draft, maxlength: 191, rows: 2, disabled: this.saving, placeholder: '填写备注'}, on: {input: value => {this.draft = value;}}}),
   h('el-button', {props: {type: 'text', size: 'mini', loading: this.saving}, on: {click: this.save}}, '保存'),
   h('el-button', {props: {type: 'text', size: 'mini', disabled: this.saving}, on: {click: () => {this.editing = false;}}}, '取消')
  ]);
 }
};
/* IMGO_MEMBER_REMARK_END *//* IMGO_MEMBER_BROADCAST_DIALOG_BEGIN */// Select recipients and send private bulk messages from configured customer accounts.
const ImgoMemberBroadcastDialog = {
  name: 'ImgoMemberBroadcastDialog',
  data() {
    return {
      visible: false,
      loading: false,
      sending: false,
      keyword: '',
      users: [],
      selectedIds: [],
      content: ''
    };
  },
  computed: {
    filteredUsers() {
      const keyword = String(this.keyword || '').trim().toLowerCase();
      if (!keyword) return this.users;
      return this.users.filter(user =>
        String(user.account || '').toLowerCase().includes(keyword) ||
        String(user.realname || '').toLowerCase().includes(keyword)
      );
    },
    allVisibleSelected() {
      return this.filteredUsers.length > 0 && this.filteredUsers.every(user => this.selectedIds.includes(Number(user.user_id)));
    }
  },
  methods: {
    async open() {
      this.visible = true;
      this.loading = true;
      this.keyword = '';
      this.selectedIds = [];
      this.content = '';
      try {
        const result = await this.$api.userApi.broadcastOptions({});
        if (Number(result.code) !== 0) {
          this.visible = false;
          return;
        }
        this.users = (result.data || []).map(user => Object.assign({}, user, {user_id: Number(user.user_id)}));
      } finally {
        this.loading = false;
      }
    },
    close() {
      if (!this.sending) this.visible = false;
    },
    toggleAll(checked) {
      const visibleIds = this.filteredUsers.map(user => Number(user.user_id));
      if (checked) this.selectedIds = Array.from(new Set(this.selectedIds.concat(visibleIds)));
      else this.selectedIds = this.selectedIds.filter(id => !visibleIds.includes(Number(id)));
    },
    avatar(user) {
      return user.avatar || '/assets/img/imgo-mark.svg';
    },
    async submit() {
      const content = String(this.content || '').trim();
      if (!this.selectedIds.length) {
        this.$message.warning('请选择要群发的用户');
        return;
      }
      if (!content) {
        this.$message.warning('请输入群发内容');
        return;
      }
      if (content.length > 2048 || this.sending) return;
      this.sending = true;
      try {
        const result = await this.$api.userApi.broadcast({user_ids: this.selectedIds, content});
        if (Number(result.code) !== 0) return;
        const data = result.data || {};
        this.$message.success(data.message || ('群发完成：成功 ' + Number(data.sent || 0) + ' 人'));
        this.visible = false;
      } finally {
        this.sending = false;
      }
    }
  },
  render(h) {
    const cards = this.filteredUsers.map(user => h('el-checkbox', {
      key: user.user_id,
      class: 'imgo-broadcast-user',
      props: {label: user.user_id}
    }, [
      h('el-avatar', {props: {size: 42, src: this.avatar(user)}}),
      h('span', {class: 'imgo-broadcast-user-name'}, [user.realname || user.account || ('用户' + user.user_id)]),
      h('small', {class: 'imgo-broadcast-user-account'}, [user.account || ''])
    ]));
    return h('el-dialog', {
      props: {title: '成员群发', visible: this.visible, width: '760px', appendToBody: true, closeOnClickModal: false},
      on: {'update:visible': value => { this.visible = value; }}
    }, [
      h('div', {class: 'imgo-broadcast-toolbar'}, [
        h('el-checkbox', {props: {value: this.allVisibleSelected}, on: {change: this.toggleAll}}, ['全选']),
        h('el-input', {class: 'imgo-broadcast-search', props: {value: this.keyword, clearable: true, prefixIcon: 'el-icon-search', placeholder: '搜索用户名或昵称'}, on: {input: value => { this.keyword = value; }}}),
        h('span', {class: 'imgo-broadcast-count'}, ['已选 ' + this.selectedIds.length + ' 人'])
      ]),
      h('div', {directives: [{name: 'loading', value: this.loading}], class: 'imgo-broadcast-users'}, [
        this.filteredUsers.length ? h('el-checkbox-group', {props: {value: this.selectedIds}, on: {input: value => { this.selectedIds = value.map(Number); }}}, [h('div', {class: 'imgo-broadcast-grid'}, cards)]) : h('el-empty', {props: {description: '没有可选择的成员'}})
      ]),
      h('el-input', {class: 'imgo-broadcast-editor', props: {type: 'textarea', rows: 4, maxlength: 2048, showWordLimit: true, value: this.content, placeholder: '请输入群发内容'}, on: {input: value => { this.content = value; }}}),
      h('span', {slot: 'footer'}, [
        h('el-button', {props: {disabled: this.sending}, on: {click: this.close}}, ['取消']),
        h('el-button', {props: {type: 'primary', loading: this.sending, disabled: !this.selectedIds.length}, on: {click: this.submit}}, ['发送给 ' + this.selectedIds.length + ' 人'])
      ])
    ]);
  }
};
/* IMGO_MEMBER_BROADCAST_DIALOG_END */// Read-only Vue 2 dialog for the existing compiled member page.
const ImgoCheckInHistory = {
  name: 'ImgoCheckInHistory',
  data() {
    return { visible: false, member: null, rows: [], total: 0, totalRewardCents: 0, page: 1, loading: false, requestSerial: 0 }
  },
  methods: {
    open(member) {
      if (!member || Number(member.user_id) < 1) return
      this.member = { user_id: Number(member.user_id), account: member.account || '', realname: member.realname || '' }
      this.page = 1
      this.rows = []
      this.total = Number(member.checkin_days || 0)
      this.totalRewardCents = Number(member.checkin_total_reward_cents || 0)
      this.visible = true
      this.refresh()
    },
    close() {
      this.visible = false
      this.requestSerial++
      this.loading = false
    },
    async refresh() {
      if (!this.member) return
      const serial = ++this.requestSerial
      this.loading = true
      try {
        const res = await this.$api.userApi.checkInHistory({ user_id: this.member.user_id, page: this.page, limit: 20 })
        if (serial !== this.requestSerial) return
        if (res.code !== 0) throw Error(res.msg || '读取签到记录失败')
        this.rows = Array.isArray(res.data) ? res.data : []
        this.total = Number(res.count || 0)
      } catch (error) {
        if (serial !== this.requestSerial) return
        this.rows = []
        this.$message.error(error.message || '读取签到记录失败')
      } finally {
        if (serial === this.requestSerial) this.loading = false
      }
    },
    signedAt(value) {
      const seconds = Number(value)
      return seconds > 0 ? new Date(seconds * 1000).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false }) : '—'
    },
    reward(value) {
      return `¥${(Number(value || 0) / 100).toFixed(2)}`
    }
  },
  render(h) {
    const member = this.member || {}
    return h('el-dialog', {
      props: { title: '每日签到奖励详情', visible: this.visible, width: '720px', appendToBody: true, closeOnClickModal: false },
      on: { close: this.close }
    }, this.visible ? [
      h('div', { class: 'imgo-checkin-history-head' }, [
        h('div', [h('strong', member.realname || member.account || `用户 ${member.user_id}`), h('span', `账号：${member.account || '—'} · ID：${member.user_id}`)]),
        h('div', { class: 'imgo-checkin-history-totals' }, [
          h('div', { class: 'imgo-checkin-history-total' }, [h('strong', String(this.total)), h('span', '累计签到天数')]),
          h('div', { class: 'imgo-checkin-history-total is-reward' }, [h('strong', this.reward(this.totalRewardCents)), h('span', '累计签到奖励')])
        ])
      ]),
      h('el-table', { class: 'imgo-checkin-history-table', props: { data: this.rows, stripe: true, border: true, maxHeight: 420 }, directives: [{ name: 'loading', value: this.loading }] }, [
        h('el-table-column', { props: { label: '签到日期', prop: 'sign_date', minWidth: '160' } }),
        h('el-table-column', { props: { label: '周期天数', minWidth: '100' }, scopedSlots: { default: scope => Number(scope.row.cycle_day) > 0 ? `第 ${scope.row.cycle_day} 天` : '—' } }),
        h('el-table-column', { props: { label: '到账奖励', minWidth: '110' }, scopedSlots: { default: scope => this.reward(scope.row.reward_cents) } }),
        h('el-table-column', { props: { label: '签到时间（北京时间）', minWidth: '220' }, scopedSlots: { default: scope => this.signedAt(scope.row.signed_at) } })
      ]),
      h('el-pagination', {
        class: 'imgo-checkin-history-pagination',
        props: { currentPage: this.page, pageSize: 20, total: this.total, layout: 'total, prev, pager, next' },
        on: { 'current-change': page => { this.page = page; this.refresh() } }
      }),
      h('span', { slot: 'footer' }, [
        h('el-button', { on: { click: this.close } }, '关闭')
      ])
    ] : [])
  }
}

// Vue 2 dialog attached to each row's finance buttons on the legacy member page.
function imgoMemberFinanceRequestID() {
  return 'admin-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 15)
}
function imgoMemberFinanceCents(value) {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(String(value).trim())
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : 0
}
const ImgoMemberFinanceDialog = {
  name: 'ImgoMemberFinanceDialog',
  data() {
    return {
      visible: false, mode: 'recharge', member: null, account: null, loading: false, saving: false,
      amount: '', note: '', bonusMode: 'none', bonusValue: '', requestID: imgoMemberFinanceRequestID(),
      entries: [], recharges: [], withdrawals: [], historyLoading: false, serial: 0
    }
  },
  computed: {
    amountCents() { return imgoMemberFinanceCents(this.amount) },
    bonusCents() {
      if (!this.amountCents) return 0
      if (this.bonusMode === 'none') return 0
      if (this.bonusMode === 'fixed') return imgoMemberFinanceCents(this.bonusValue)
      const match = /^(\d{1,4})(?:\.(\d{1,2}))?$/.exec(String(this.bonusValue).trim())
      if (!match) return 0
      const basisPoints = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'))
      return basisPoints > 0 && basisPoints <= 100000 ? Math.floor((this.amountCents * basisPoints + 5000) / 10000) : 0
    }
  },
  methods: {
    money(cents) { return '¥' + (Number(cents || 0) / 100).toFixed(2) },
    date(value) { return value ? new Date(Number(value) * 1000).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false }) : '—' },
    async open(member, mode) {
      if (!member || Number(member.user_id) < 1 || !['recharge', 'debit', 'withdraw'].includes(mode)) return
      this.member = { user_id: Number(member.user_id), account: member.account || '', realname: member.realname || '' }
      this.mode = mode
      this.amount = ''
      this.note = ''
      this.bonusMode = 'none'
      this.bonusValue = ''
      this.requestID = imgoMemberFinanceRequestID()
      this.account = null
      this.entries = []
      this.recharges = []
      this.withdrawals = []
      this.visible = true
      await this.refresh()
    },
    close() { if (!this.saving) { this.visible = false; this.serial++; this.member = null; this.account = null } },
    async refresh() {
      if (!this.member) return
      const serial = ++this.serial, userID = this.member.user_id
      this.loading = true
      this.historyLoading = true
      try {
        const response = await this.$api.walletApi.account({ user_id: userID })
        if (serial !== this.serial) return
        if (response.code !== 0) throw Error(response.msg || '读取钱包失败')
        this.account = response.data
      } catch (error) {
        if (serial === this.serial) this.$message.error(error.message || '读取钱包失败')
      } finally { if (serial === this.serial) this.loading = false }
      try {
        const [entries, recharges, withdrawals] = await Promise.all([
          this.$api.walletApi.entries({ user_id: userID, page: 1, limit: 10 }),
          this.$api.walletApi.recharges({ user_id: userID, page: 1, limit: 10 }),
          this.$api.walletApi.index({ user_id: userID, status: '', page: 1, limit: 10 })
        ])
        if (serial !== this.serial) return
        for (const item of [entries, recharges, withdrawals]) if (item.code !== 0) throw Error(item.msg || '读取资金记录失败')
        this.entries = Array.isArray(entries.data) ? entries.data : []
        this.recharges = Array.isArray(recharges.data) ? recharges.data : []
        this.withdrawals = Array.isArray(withdrawals.data) ? withdrawals.data : []
      } catch (error) {
        if (serial === this.serial) this.$message.error(error.message || '读取资金记录失败')
      } finally { if (serial === this.serial) this.historyLoading = false }
    },
    change(key, value) { this[key] = value; this.requestID = imgoMemberFinanceRequestID() },
    async submit() {
      if (!this.member || this.saving || !this.account) return
      const amount = String(this.amount).trim(), note = String(this.note).trim()
      const recharge = this.mode === 'recharge', debit = this.mode === 'debit'
      if (!this.amountCents || note.length > 500 || ((recharge || debit) && note.length < 2)) {
        this.$message.warning('请输入正确金额；充值或扣款原因至少 2 字，最多 500 字')
        return
      }
      let bonusValue = ''
      if (this.mode === 'recharge' && this.bonusMode !== 'none') {
        bonusValue = String(this.bonusValue).trim()
        const valid = this.bonusMode === 'fixed'
          ? imgoMemberFinanceCents(bonusValue) > 0
          : /^(\d{1,4})(?:\.(\d{1,2}))?$/.test(bonusValue) && Number(bonusValue) > 0 && Number(bonusValue) <= 1000 && this.bonusCents > 0
        if (!valid) { this.$message.warning('请填写有效的赠送金额或百分比（最多 1000%）'); return }
      }
      if (debit && this.amountCents > Number(this.account.available_cents || 0)) {
        this.$message.warning('扣款金额不能超过当前可用余额')
        return
      }
      const title = recharge ? '确认充值并立即到账' : debit ? '确认直接扣减余额' : '确认提现并立即冻结'
      const message = recharge
        ? `将为 ${this.member.account} 充值 ${this.money(this.amountCents)}，赠送 ${this.money(this.bonusCents)}，合计 ${this.money(this.amountCents + this.bonusCents)} 立即增加可用余额。`
        : debit
          ? `将从 ${this.member.account} 的可用余额直接扣减 ${this.money(this.amountCents)}。不会创建提现订单，也不需要绑定银行卡。`
          : `将为 ${this.member.account} 创建提现订单 ${this.money(this.amountCents)}，立即从可用余额冻结，待线下打款审核。`
      try { await this.$confirm(message, title, { type: 'warning', confirmButtonText: '确认操作', cancelButtonText: '取消' }) }
      catch (_) { return }
      this.saving = true
      try {
        const payload = { user_id: this.member.user_id, amount, note, request_id: this.requestID }
        if (recharge) { payload.bonus_mode = this.bonusMode; payload.bonus_value = bonusValue }
        const result = await (recharge ? this.$api.walletApi.recharge(payload) : debit ? this.$api.walletApi.debit(payload) : this.$api.walletApi.withdraw(payload))
        if (result.code !== 0) throw Error(result.msg || '订单提交失败')
        if (debit) this.$message.success(`已扣减 ${this.money(this.amountCents)}，余额账变和操作原因已记录`)
        else {
          const orderID = recharge ? result.data.order_id : result.data.withdrawal_id
          this.$message.success(`${recharge ? '充值' : '提现'}订单 ${recharge ? 'CZ' : 'TX'}-${String(orderID).padStart(8, '0')} 已生成，余额与账变已记录`)
        }
        this.amount = ''
        this.note = ''
        this.bonusMode = 'none'
        this.bonusValue = ''
        this.requestID = imgoMemberFinanceRequestID()
        await this.refresh()
      } catch (error) { this.$message.error(error.message || '提交失败；保留本次请求编号，请核实后重试') }
      finally { this.saving = false }
    },
    eventName(event) {
      return ({ recharge: '充值本金', recharge_bonus: '充值赠送', credit: '人工入账', debit: '人工扣款', withdraw: '提现冻结', refund: '提现退回', paid: '提现打款' })[event] || event
    }
  },
  render(h) {
    const member = this.member || {}, recharge = this.mode === 'recharge', debit = this.mode === 'debit'
    const field = (value, placeholder, change, type = 'text') => h('el-input', {
      props: { value, type, clearable: true, rows: type === 'textarea' ? 2 : undefined },
      attrs: { placeholder, maxlength: type === 'textarea' ? 500 : undefined },
      on: { input: change }
    })
    const formItem = (label, child) => h('el-form-item', { props: { label, labelWidth: '105px' } }, [child])
    const col = (label, prop, width) => h('el-table-column', { props: { label, prop, width } })
    const history = (title, rows, columns) => h('div', { class: 'imgo-member-finance-history' }, [
      h('h3', title),
      h('el-table', { props: { data: rows, border: true, stripe: true, size: 'mini', maxHeight: 210 }, directives: [{ name: 'loading', value: this.historyLoading }] }, columns)
    ])
    return h('el-dialog', {
      props: { title: `${recharge ? '充值' : debit ? '扣款' : '提现'} · ${member.account || ''}（ID ${member.user_id || '—'}）`, visible: this.visible, width: '700px', appendToBody: true, closeOnClickModal: false, closeOnPressEscape: !this.saving, showClose: !this.saving },
      on: { close: this.close }
    }, this.visible ? [
      h('div', { class: 'imgo-member-finance-summary' }, [
        h('span', '可用余额 '), h('strong', this.account ? this.money(this.account.available_cents) : '加载中…'),
        h('span', ' · 冻结中 '), h('strong', this.account ? this.money(this.account.pending_cents) : '—'),
        h('el-button', { props: { type: 'text', loading: this.loading }, on: { click: this.refresh } }, '刷新')
      ]),
      h('el-form', { class: 'imgo-member-finance-form' }, [
        formItem(recharge ? '充值金额' : debit ? '扣款金额' : '提现金额', field(this.amount, '请输入金额（元）', value => this.change('amount', value))),
        recharge ? formItem('赠送方式', h('el-radio-group', { props: { value: this.bonusMode }, on: { input: value => { this.change('bonusMode', value); this.bonusValue = '' } } }, [
          h('el-radio', { props: { label: 'none' } }, '不赠送'),
          h('el-radio', { props: { label: 'percent' } }, '百分比'),
          h('el-radio', { props: { label: 'fixed' } }, '固定金额')
        ])) : null,
        recharge && this.bonusMode !== 'none' ? formItem(this.bonusMode === 'percent' ? '赠送百分比' : '赠送金额', field(this.bonusValue, this.bonusMode === 'percent' ? '如 10 或 2.5（%）' : '固定赠送金额（元）', value => this.change('bonusValue', value))) : null,
        formItem(debit ? '扣款原因' : '备注', field(this.note, recharge ? '必填，至少 2 字；记录本次充值原因' : debit ? '必填，至少 2 字；如：纠正重复充值' : '可选，记录本次提现原因', value => this.change('note', value), 'textarea')),
        h('div', { class: 'imgo-member-finance-preview' }, recharge
          ? `本金 ${this.money(this.amountCents)} + 赠送 ${this.money(this.bonusCents)} = 立即到账 ${this.money(this.amountCents + this.bonusCents)}`
          : debit
            ? `确认后直接扣减 ${this.money(this.amountCents)}；不生成提现订单，不检查银行卡。`
            : `提交后冻结 ${this.money(this.amountCents)}；不会自动向银行卡转账。`)
      ]),
      history('最近充值订单', this.recharges, [
        h('el-table-column', { props: { label: '订单号', width: '145' }, scopedSlots: { default: scope => 'CZ-' + String(scope.row.order_id).padStart(8, '0') } }),
        h('el-table-column', { props: { label: '本金 / 赠送 / 合计', minWidth: '205' }, scopedSlots: { default: scope => `${this.money(scope.row.amount_cents)} / ${this.money(scope.row.bonus_cents)} / ${this.money(scope.row.total_cents)}` } }),
        col('备注', 'note'),
        h('el-table-column', { props: { label: '时间', width: '170' }, scopedSlots: { default: scope => this.date(scope.row.created_at) } })
      ]),
      history('最近提现订单', this.withdrawals, [
        h('el-table-column', { props: { label: '订单号', width: '145' }, scopedSlots: { default: scope => 'TX-' + String(scope.row.withdrawal_id).padStart(8, '0') } }),
        h('el-table-column', { props: { label: '金额', width: '110' }, scopedSlots: { default: scope => this.money(scope.row.amount_cents) } }),
        h('el-table-column', { props: { label: '状态', width: '100' }, scopedSlots: { default: scope => ({ 0: '待处理', 1: '已打款', 2: '已拒绝', 3: '已冻结' })[Number(scope.row.status)] || '未知' } }),
        h('el-table-column', { props: { label: '时间', width: '170' }, scopedSlots: { default: scope => this.date(scope.row.created_at) } })
      ]),
      history('最近余额账变', this.entries, [
        h('el-table-column', { props: { label: '类型', width: '120' }, scopedSlots: { default: scope => this.eventName(scope.row.event) } }),
        h('el-table-column', { props: { label: '可用变化', width: '120' }, scopedSlots: { default: scope => (Number(scope.row.available_delta) >= 0 ? '+' : '-') + this.money(Math.abs(Number(scope.row.available_delta))) } }),
        h('el-table-column', { props: { label: '冻结变化', width: '120' }, scopedSlots: { default: scope => (Number(scope.row.pending_delta) >= 0 ? '+' : '-') + this.money(Math.abs(Number(scope.row.pending_delta))) } }),
        col('备注', 'note'),
        h('el-table-column', { props: { label: '时间', width: '170' }, scopedSlots: { default: scope => this.date(scope.row.created_at) } })
      ]),
      h('span', { slot: 'footer' }, [
        h('el-button', { props: { disabled: this.saving }, on: { click: this.close } }, '关闭'),
        h('el-button', { props: { type: recharge ? 'primary' : debit ? 'danger' : 'warning', disabled: !this.account, loading: this.saving }, on: { click: this.submit } }, recharge ? '确认充值并到账' : debit ? '确认直接扣款' : '确认提现并冻结')
      ])
    ] : [])
  }
}

/* IMGO_REFERRAL_FILTER_BEGIN */
// Vue 2 component embedded in the existing compiled member page.
// The parent owns query state; this toolbar only emits filter changes and searches.
const ImgoMemberReferralFilter = {
  name: 'ImgoMemberReferralFilter',
  props: {
    scope: { type: String, default: '' },
    agentMode: { type: Boolean, default: false },
    referrerAccount: { type: String, default: '' },
    mentorOnly: { type: Boolean, default: false }
  },
  render(h) {
    return h('div', { class: 'imgo-member-referral-filter' }, [
      h('span', { class: 'imgo-member-referral-label' }, '层级'),
      h('el-select', {
        props: { value: this.scope, clearable: !this.agentMode, placeholder: this.agentMode ? '全部下级' : '不选则查用户本人' },
        on: {
          input: value => this.$emit('update:scope', value),
          change: () => this.$emit('search')
        }
      }, [
        h('el-option', { props: { label: '直属下级', value: 'direct' } }),
        h('el-option', { props: { label: '全部下级', value: 'all' } })
      ]),
      h('el-checkbox', {
        class: 'imgo-member-mentor-only',
        props: { value: this.mentorOnly },
        on: {
          input: value => this.$emit('update:mentor-only', Boolean(value)),
          change: () => this.$emit('search')
        }
      }, '只看导师账号'),
      h('el-button', {
        props: { type: 'primary', icon: 'el-icon-search' },
        on: { click: () => this.$emit('search') }
      }, '查询')
    ])
  }
};

/* IMGO_REFERRAL_FILTER_END */
s.r(t),s.d(t,{default:function(){return u}});var a=function(){var e=this,t=e._self._c;return t("div",{staticClass:"m-20"},[t("div",{staticClass:"mb-15 lz-flex lz-space-between"},[t("div",[t("el-button",{attrs:{type:"primary",plain:""},staticClass:"mr-15",on:{click:function(){return e.$refs.memberBroadcast.open()}}},[e._v("群发")]),t("el-button",{attrs:{type:"success",plain:""},staticClass:"mr-15",on:{click:function(){return e.$refs.memberBatchCreate.open()}}},[e._v("批量创建账号")]),t("el-button",{staticClass:"mr-15",on:{click:e.addUser}},[e._v("添加成员")]),t("el-input",{staticStyle:{width:"210px",maxWidth:"100%"},attrs:{placeholder:"输入 IP 地址",clearable:!0,maxlength:45,"aria-label":"成员 IP 搜索"},nativeOn:{keyup:function(t){if(t.key==="Enter")e.handleChange()}},on:{clear:function(){e.handleChange()}},model:{value:e.params.ip,callback:function(t){e.params.ip=t},expression:"params.ip"}},[t("el-button",{attrs:{slot:"append",icon:"el-icon-search","aria-label":"搜索 IP"},slot:"append",on:{click:e.handleChange}})],1),t("imgo-member-referral-filter",{attrs:{scope:e.params.referral_scope,"agent-mode":Number((e.$store.state.userInfo||{}).agent_mode)===1,"referrer-account":e.params.referrer_account,"mentor-only":Number(e.params.mentor_only)===1},on:{"update:scope":function(t){e.$set(e.params,"referral_scope",t)},"update:referrer-account":function(t){e.$set(e.params,"referrer_account",t)},"update:mentor-only":function(t){e.$set(e.params,"mentor_only",t?1:0)},search:function(){return e.handleChange()}}})],1),t("div",[t("el-input",{staticStyle:{width:"300px"},attrs:{placeholder:"请输入关键字搜索","prefix-icon":"el-icon-search"},nativeOn:{keyup:function(t){return!t.type.indexOf("key")&&e._k(t.keyCode,"enter",13,t.key,"Enter")?null:e.handleChange.apply(null,arguments)}},model:{value:e.params.keywords,callback:function(t){e.$set(e.params,"keywords",t)},expression:"params.keywords"}},[t("el-button",{attrs:{slot:"append",icon:"el-icon-search"},on:{click:e.handleChange},slot:"append"})],1)],1)]),t("el-table",{staticStyle:{width:"100%",border:"solid 1px #e3e3e3"},attrs:{data:e.userList,stripe:"",height:"calc(100vh - 200px)","header-cell-style":{"background-color":"#f5f7fa",color:"#909399"}},on:{"sort-change":e.sortChange,"row-dblclick":e.handleClick}},[t("el-table-column",{attrs:{fixed:"",prop:"user_id",label:"ID",sortable:"custom",width:"52"}}),t("el-table-column",{attrs:{prop:"realname",label:"姓名",width:"78"}}),t("el-table-column",{attrs:{prop:"account",label:"账号",width:"100"}}),t("el-table-column",{attrs:{prop:"sex",label:"性别",sortable:"custom",width:"68"},scopedSlots:e._u([{key:"default",fn:function(s){return[0==s.row.sex?t("span",{staticClass:"el-dropdown-link"},[e._v("女")]):e._e(),1==s.row.sex?t("span",{staticClass:"el-dropdown-link"},[e._v("男")]):e._e(),2==s.row.sex?t("span",{staticClass:"el-dropdown-link"},[e._v("未知")]):e._e()]}}])}),t("el-table-column",{attrs:{label:"角色",width:"132"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("imgo-member-role-select",{attrs:{row:s.row}})]}}])}),t("el-table-column",{attrs:{label:"导师",width:"170"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("div",{staticClass:"imgo-member-mentor"},[s.row.mentor_account?t("span",[e._v(e._s(s.row.mentor_account)+(s.row.mentor_name?" ("+e._s(s.row.mentor_name)+")":""))]):t("span",{staticClass:"is-unassigned"},[e._v("未分配")])])]}}])}),t("el-table-column",{attrs:{label:"直属上级",width:"170"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("div",{staticClass:"imgo-member-parent"},[s.row.parent_account?t("span",[e._v(e._s(s.row.parent_account)+(s.row.parent_name?" ("+e._s(s.row.parent_name)+")":""))]):t("span",{staticClass:"is-unassigned"},[e._v("无上级")])])]}}])}),t("el-table-column",{attrs:{label:"余额",width:"108"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("span",{staticClass:"imgo-member-money is-balance"},[e._v("¥"+e._s((Number(s.row.balance_cents||0)/100).toFixed(2)))])]}}])}),t("el-table-column",{attrs:{label:"今日签到奖励",width:"118"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("span",{staticClass:"imgo-member-money",class:s.row.checkin_today?"is-today":"is-unsigned"},[e._v(s.row.checkin_today?"¥"+e._s((Number(s.row.checkin_today_reward_cents||0)/100).toFixed(2)):"未签到")])]}}])}),t("el-table-column",{attrs:{label:"累计签到奖励",width:"118"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("span",{staticClass:"imgo-member-money is-total"},[e._v("¥"+e._s((Number(s.row.checkin_total_reward_cents||0)/100).toFixed(2)))])]}}])}),t("el-table-column",{attrs:{label:"签到信息",width:"136"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("div",{staticClass:"imgo-checkin-summary"},[t("span",{staticClass:"imgo-checkin-days"},[e._v("累计 "+e._s(s.row.checkin_days||0)+" 天")]),t("span",{staticClass:"imgo-checkin-status",class:s.row.checkin_today?"is-signed":"is-unsigned"},[e._v(s.row.checkin_today?"今日已签到":"今日未签到")])]),t("div",{staticClass:"imgo-checkin-last"},[e._v("最近："+e._s(s.row.checkin_last_date||"—"))]),t("el-button",{staticClass:"imgo-checkin-open",attrs:{type:"text",size:"mini"},on:{click:function(){return e.$refs.checkinHistory.open(s.row)}}},[e._v("每日奖励详情")])]}}])}),t("el-table-column",{attrs:{label:"邀请码",width:"118"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("imgo-invite-code-copy",{attrs:{code:s.row.invite_code}})]}}])}),t("el-table-column",{attrs:{prop:"direct_invite_count",label:"直属下级人数",width:"92"}}),t("el-table-column",{attrs:{prop:"team_count",label:"团队人数",width:"76"}}),t("el-table-column",{attrs:{prop:"create_time",label:"注册时间",width:"132"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("el-popover",{attrs:{placement:"top-start",title:"位置信息",width:"250",trigger:"hover"}},[e._v(" IP: "+e._s(s.row.register_ip)+" "),t("br"),e._v(" 位置："+e._s(s.row.reg_location||"--")+" "),t("span",{attrs:{slot:"reference"},slot:"reference"},[e._v(e._s((v=>!v?'—':/^\d+$/.test(String(v))?new Date(Number(v)*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):v)(s.row.create_time)))])])]}}])}),t("el-table-column",{attrs:{label:"IP 地址","min-width":"220"},scopedSlots:e._u([{key:"default",fn:function(s){const addresses=new Map();for(const [field,label] of [["register_ip","注册"],["last_login_ip","登录"],["last_chat_ip","聊天"]]){const ip=String(s.row[field]||"").trim();if(!ip)continue;if(!addresses.has(ip))addresses.set(ip,[]);addresses.get(ip).push(label)}return addresses.size?Array.from(addresses,([ip,labels])=>t("div",{key:ip,staticStyle:{display:"flex",alignItems:"baseline",flexWrap:"wrap",gap:"0 8px",lineHeight:"18px"}},[t("span",{staticStyle:{color:"#64748b",fontSize:"11px"}},[e._v(labels.join(" / "))]),t("span",{attrs:{title:ip},staticStyle:{fontFamily:"monospace",overflowWrap:"anywhere"}},[e._v(ip)])])):[e._v("—")]}}])}),e.params.ip?t("el-table-column",{attrs:{label:"匹配 IP",width:"155"},scopedSlots:e._u([{key:"default",fn:function(s){const labels={register_ip:"注册",last_login_ip:"登录",last_chat_ip:"聊天"};return[e._v((s.row.ip_matches||[]).map(key=>labels[key]).filter(Boolean).join("、")||"—")]}}])}):e._e(),t("el-table-column",{attrs:{prop:"last_login_time",label:"最后登录时间",width:"132"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("el-popover",{attrs:{placement:"top-start",title:"位置信息",width:"250",trigger:"hover"}},[e._v(" IP: "+e._s(s.row.last_login_ip)+" "),t("br"),e._v(" 位置："+e._s(s.row.location||"--")+" "),t("span",{attrs:{slot:"reference"},slot:"reference"},[e._v(e._s((v=>!v?'—':/^\d+$/.test(String(v))?new Date(Number(v)*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):v)(s.row.last_login_time)))])])]}}])}),t("el-table-column",{attrs:{prop:"remark",label:"备注","min-width":"120"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("imgo-member-remark",{key:s.row.user_id,attrs:{row:s.row}})]}}])}),t("el-table-column",{attrs:{prop:"status",label:"状态",width:"70"},scopedSlots:e._u([{key:"default",fn:function(s){return[1!=s.row.user_id?t("el-switch",{attrs:{"active-value":1,"inactive-value":0},on:{change:function(t){return e.setStatus(s.row)}},model:{value:s.row.status,callback:function(t){e.$set(s.row,"status",t)},expression:"scope.row.status"}}):t("span",[e._v("--")])]}}])}),t("el-table-column",{attrs:{fixed:"right",label:"操作",width:"210"},scopedSlots:e._u([{key:"default",fn:function(s){return[ t("div",{staticClass:"imgo-member-actions-inline"},[
  t("el-button",{attrs:{type:"text",size:"small",disabled:true,title:"功能暂未开放"}},[e._v("会话")]),
  (Number((e.$store.state.userInfo||{}).user_id)===1||(Number((e.$store.state.userInfo||{}).agent_mode)===1&&Number((e.$store.state.userInfo||{}).user_id)!==Number(s.row.user_id)))?t("el-button",{attrs:{type:"text",size:"small"},on:{click:function(){return e.$refs.memberFinance.open(s.row,"recharge")}}},[e._v("充值")]):e._e(),
	  (Number((e.$store.state.userInfo||{}).user_id)===1||(Number((e.$store.state.userInfo||{}).agent_mode)===1&&Number((e.$store.state.userInfo||{}).user_id)!==Number(s.row.user_id)))?t("el-button",{attrs:{type:"text",size:"small"},on:{click:function(){return e.$refs.memberFinance.open(s.row,"debit")}}},[e._v("扣款")]):e._e(),
  (Number((e.$store.state.userInfo||{}).user_id)===1||(Number((e.$store.state.userInfo||{}).agent_mode)===1&&Number((e.$store.state.userInfo||{}).user_id)!==Number(s.row.user_id)))?t("el-button",{attrs:{type:"text",size:"small"},on:{click:function(){return e.$refs.memberFinance.open(s.row,"withdraw")}}},[e._v("提现")]):e._e(),
  t("el-dropdown",{attrs:{trigger:"click",placement:"bottom-end"},on:{command:function(command){
   if(command==="googleAuth"&&Number((e.$store.state.userInfo||{}).user_id)===1)return e.$refs.memberGoogleAuth.open(s.row);
   if(Number(s.row.is_self)===1&&Number((e.$store.state.userInfo||{}).user_id)===Number(s.row.user_id)){
    if(command==="agentSetting"&&Number(s.row.admin_role_agent_mode)===1)return e.$refs.memberAgentSetting.open(s.row);
    return;
   }
   if(command==="dialogue")return e.openDialogue(s.row);
   if(command==="view")return e.handleClick(s.row);
   if(command==="edit")return e.editUser(s.row);
   if(command==="password")return e.editPass(s.row);
   if(command==="inviteCode")return e.$refs.memberInviteCode.open(s.row);
   if(command==="withdrawalEnable"||command==="withdrawalDisable"||command==="withdrawalInherit"){
    const mode=command==="withdrawalEnable"?"enabled":command==="withdrawalDisable"?"disabled":"inherit";
    const actionText=mode==="enabled"?"开启此人提现":mode==="disabled"?"关闭此人提现":"恢复继承团队提现";
    const detail=mode==="enabled"?"该成员将可以提现，即使其导师团队已关闭提现。":mode==="disabled"?"该成员将不能提交新的提现申请，即使其导师团队已开启提现。":"该成员不再使用个人开关，之后跟随导师团队或系统总开关。";
    return e.$confirm(detail,actionText,{confirmButtonText:"确定",cancelButtonText:"取消",type:mode==="disabled"?"warning":"info"}).then(function(){
     return e.$api.userApi.setWithdrawal({user_id:s.row.user_id,mode:mode});
    }).then(function(result){
     if(!result||Number(result.code)!==0)throw Error(result&&result.msg||"设置失败");
     e.$set(s.row,"withdrawal_enabled",result.data?result.data.withdrawal_enabled:null);
     e.$message.success(actionText+"成功");
    }).catch(function(error){if(error&&error!=="cancel"&&error!=="close")e.$message.error(error.msg||error.message||"设置失败");});
   }
   if(command==="groupFriendAdd"){
    const enabled=Number(s.row.group_friend_add)===1,next=enabled?0:1;
    return e.$confirm(enabled?"关闭后，该账号将不能绕过群成员隐私添加群友，确定关闭吗？":"开启后，该账号可在群内查看成员资料并添加为好友，但不会获得拉人进群或群管理权限，确定开启吗？","群添加权限",{confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"}).then(function(){
     return e.$api.userApi.setGroupFriendAdd({user_id:s.row.user_id,group_friend_add:next});
    }).then(function(result){
     if(result&&Number(result.code)===0){e.$set(s.row,"group_friend_add",next);e.$message.success(next?"已开启群添加权限":"已关闭群添加权限");}
    }).catch(function(error){if(error&&error!=="cancel"&&error!=="close")e.$message.error(error.msg||error.message||"设置失败");});
   }
   if(command==="agentSetting"&&Number(s.row.admin_role_agent_mode)===1&&(Number((e.$store.state.userInfo||{}).user_id)===1||(Number((e.$store.state.userInfo||{}).user_id)===Number(s.row.user_id)&&Number(s.row.is_self)===1)))return e.$refs.memberAgentSetting.open(s.row);
  }}},[
   t("el-button",{attrs:{type:"text",size:"small"}},[e._v("更多"),t("i",{staticClass:"el-icon-arrow-down"})]),
   t("el-dropdown-menu",{slot:"dropdown"},[
    Number(s.row.is_self)===1&&Number((e.$store.state.userInfo||{}).user_id)===Number(s.row.user_id)?e._e():t("el-dropdown-item",{attrs:{command:"dialogue"}},[e._v("会话列表")]),
    Number(s.row.is_self)===1&&Number((e.$store.state.userInfo||{}).user_id)===Number(s.row.user_id)?e._e():t("el-dropdown-item",{attrs:{command:"view"}},[e._v("查看")]),
    Number(s.row.is_self)!==1&&s.row.user_id>1?t("el-dropdown-item",{attrs:{command:"edit"}},[e._v("编辑")]):e._e(),
    Number(s.row.is_self)===1&&Number((e.$store.state.userInfo||{}).user_id)===Number(s.row.user_id)?e._e():t("el-dropdown-item",{attrs:{command:"password"}},[e._v("改密")]),
    Number(s.row.is_self)===1&&Number((e.$store.state.userInfo||{}).user_id)===Number(s.row.user_id)?e._e():t("el-dropdown-item",{attrs:{command:"inviteCode"}},[e._v("修改邀请码")]),
    (Number((e.$store.state.userInfo||{}).user_id)===1||Number((e.$store.state.userInfo||{}).agent_mode)===1)&&Number(s.row.is_self)!==1&&Number(s.row.user_id)>1&&Number(s.row.withdrawal_enabled)!==1?t("el-dropdown-item",{attrs:{command:"withdrawalEnable"}},[e._v("个人开启提现")]):e._e(),
    (Number((e.$store.state.userInfo||{}).user_id)===1||Number((e.$store.state.userInfo||{}).agent_mode)===1)&&Number(s.row.is_self)!==1&&Number(s.row.user_id)>1&&(null==s.row.withdrawal_enabled||Number(s.row.withdrawal_enabled)!==0)?t("el-dropdown-item",{attrs:{command:"withdrawalDisable"}},[e._v("个人关闭提现")]):e._e(),
    (Number((e.$store.state.userInfo||{}).user_id)===1||Number((e.$store.state.userInfo||{}).agent_mode)===1)&&Number(s.row.is_self)!==1&&Number(s.row.user_id)>1&&null!=s.row.withdrawal_enabled?t("el-dropdown-item",{attrs:{command:"withdrawalInherit"}},[e._v("恢复团队提现设置")]):e._e(),
    Number(s.row.is_self)!==1&&Number(s.row.user_id)>1?t("el-dropdown-item",{attrs:{command:"groupFriendAdd"}},[e._v(Number(s.row.group_friend_add)===1?"关闭群添加":"开启群添加")]):e._e(),
    Number((e.$store.state.userInfo||{}).user_id)===1?t("el-dropdown-item",{attrs:{command:"googleAuth"}},[e._v("谷歌设置")]):e._e(),
    Number(s.row.admin_role_agent_mode)===1&&(Number((e.$store.state.userInfo||{}).user_id)===1||(Number((e.$store.state.userInfo||{}).user_id)===Number(s.row.user_id)&&Number(s.row.is_self)===1))?t("el-dropdown-item",{attrs:{command:"agentSetting"}},[e._v("导师设置")]):e._e()
   ],1)
  ],1)
 ],1)
]}}])})],1),t("div",{staticClass:"mt-15"},[t("el-pagination",{attrs:{background:"","current-page":e.params.page,"page-sizes":[20,50,100,200,300,400,500],"page-size":e.params.limit,layout:"total, sizes, prev, pager, next, jumper",total:e.total},on:{"size-change":e.handleChange,"current-change":e.getUserList,"update:currentPage":function(t){return e.$set(e.params,"page",t)},"update:current-page":function(t){return e.$set(e.params,"page",t)},"update:pageSize":function(t){return e.$set(e.params,"limit",t)},"update:page-size":function(t){return e.$set(e.params,"limit",t)}}})],1),t("imgo-check-in-history",{ref:"checkinHistory"}),t("imgo-member-finance-dialog",{ref:"memberFinance"}),t("imgo-member-invite-code-dialog",{ref:"memberInviteCode"}),t("imgo-member-google-auth-dialog",{ref:"memberGoogleAuth"}),t("imgo-member-batch-create-dialog",{ref:"memberBatchCreate",on:{saved:e.handleChange}}),t("imgo-member-agent-setting-dialog",{ref:"memberAgentSetting",on:{saved:e.handleChange}}),t("imgo-member-broadcast-dialog",{ref:"memberBroadcast"}),t("el-dialog",{attrs:{title:e.currentUser.realname+" 的会话管理",visible:e.dialogueBox,modal:!0,width:"80%","append-to-body":""},on:{"update:visible":function(t){e.dialogueBox=t},close:function(t){e.dialogueBox=!1}}},[t("dialogue",{key:e.componentKey,attrs:{userInfo:e.currentUser}})],1),t("el-dialog",{attrs:{title:e.formTitle,visible:e.dialogVisible,modal:!0,width:"500px","append-to-body":""},on:{"update:visible":function(t){e.dialogVisible=t},close:function(t){e.dialogVisible=!1}}},[t("el-form",{ref:"userinfo",attrs:{model:e.detail,rules:e.rules,"label-width":"100px"}},[t("el-form-item",{attrs:{label:"账号",prop:"account"}},[t("el-input",{attrs:{placeholder:"请输入邮箱或者手机号"},model:{value:e.detail.account,callback:function(t){e.$set(e.detail,"account",t)},expression:"detail.account"}})],1),t("el-form-item",{directives:[{name:"show",rawName:"v-show",value:"add"==e.formType,expression:"formType=='add'"}],attrs:{label:"密码",prop:"password"}},[t("el-input",{attrs:{"show-password":"",placeholder:"请输入密码"},model:{value:e.detail.password,callback:function(t){e.$set(e.detail,"password",t)},expression:"detail.password"}})],1),t("el-form-item",{attrs:{label:"姓名",prop:"realname"}},[t("el-input",{attrs:{placeholder:"请输入用户名称"},model:{value:e.detail.realname,callback:function(t){e.$set(e.detail,"realname",t)},expression:"detail.realname"}})],1),t("el-form-item",{attrs:{label:"e-mail",prop:"email"}},[t("el-input",{attrs:{placeholder:"请输入邮箱地址"},model:{value:e.detail.email,callback:function(t){e.$set(e.detail,"email",t)},expression:"detail.email"}})],1),t("el-form-item",{attrs:{label:"专属客服",prop:"cs_uid"}},[t("user-select",{attrs:{width:"180px",radio:!0},model:{value:e.detail.cs_uid,callback:function(t){e.$set(e.detail,"cs_uid",t)},expression:"detail.cs_uid"}})],1),t("el-form-item",{attrs:{label:"性别",prop:"sex"}},[t("el-radio-group",{model:{value:e.detail.sex,callback:function(t){e.$set(e.detail,"sex",t)},expression:"detail.sex"}},[t("el-radio",{attrs:{label:2,border:""}},[e._v("未知")]),t("el-radio",{attrs:{label:1,border:""}},[e._v("男")]),t("el-radio",{attrs:{label:0,border:""}},[e._v("女")])],1)],1),t("el-form-item",{attrs:{label:"状态",prop:"status"}},[t("el-radio-group",{model:{value:e.detail.status,callback:function(t){e.$set(e.detail,"status",t)},expression:"detail.status"}},[t("el-radio",{attrs:{label:1,border:""}},[e._v("正常")]),t("el-radio",{attrs:{label:0,border:""}},[e._v("禁用")])],1)],1),t("el-form-item",{attrs:{label:"好友上限",prop:"friend_limit"}},[t("el-input-number",{staticClass:"ml-10",attrs:{min:-1,max:1e3},model:{value:e.detail.friend_limit,callback:function(t){e.$set(e.detail,"friend_limit",t)},expression:"detail.friend_limit"}}),t("span",{staticClass:"ml-10 c-999 f-12"},[e._v("个，0表示不限制，-1表示禁止创建")])],1),t("el-form-item",{attrs:{label:"群聊上限",prop:"group_limit"}},[t("el-input-number",{staticClass:"ml-10",attrs:{min:-1,max:1e3},model:{value:e.detail.group_limit,callback:function(t){e.$set(e.detail,"group_limit",t)},expression:"detail.group_limit"}}),t("span",{staticClass:"ml-10 c-999 f-12"},[e._v("个，0表示不限制-1表示禁止创建")])],1),"add"==e.formType?t("el-form-item",{attrs:{label:"上级邀请码",prop:"parent_invite_code"}},[t("el-input",{attrs:{maxlength:6,placeholder:"选填，填写后将验证上级是否存在",disabled:Number((e.$store.state.userInfo||{}).user_id)!==1&&Number((e.$store.state.userInfo||{}).agent_mode)===1},model:{value:e.detail.parent_invite_code,callback:function(t){e.$set(e.detail,"parent_invite_code",t)},expression:"detail.parent_invite_code"}})]):e._e(),"edit"==e.formType?t("el-form-item",{attrs:{label:"签到信息"}},[t("div",{staticClass:"imgo-checkin-detail"},[e._v("累计 "+e._s(e.detail.checkin_days||0)+" 天 · "+(e.detail.checkin_today?"今日已签到":"今日未签到")+" · 今日奖励 ¥"+e._s((Number(e.detail.checkin_today_reward_cents||0)/100).toFixed(2))+" · 累计奖励 ¥"+e._s((Number(e.detail.checkin_total_reward_cents||0)/100).toFixed(2)))]),t("div",{staticClass:"imgo-checkin-last"},[e._v("最近签到："+e._s(e.detail.checkin_last_date||"—"))])]):e._e(),"edit"==e.formType?t("el-form-item",{attrs:{label:"邀请关系"}},[t("div",{staticClass:"imgo-referral-detail"},[e._v("邀请码："+e._s(e.detail.invite_code||"—")+" · 直属下级："+e._s(e.detail.direct_invite_count||0)+" 人 · 团队："+e._s(e.detail.team_count||0)+" 人")])]):e._e(),t("el-form-item",{attrs:{label:"备注",prop:"remark"}},[t("el-input",{attrs:{type:"textarea",rows:2},model:{value:e.detail.remark,callback:function(t){e.$set(e.detail,"remark",t)},expression:"detail.remark"}})],1),t("el-form-item",[t("el-button",{attrs:{type:"primary"},on:{click:function(t){return e.submitForm("userinfo")}}},[e._v("保存")])],1)],1)],1),t("el-dialog",{attrs:{title:"修改密码",visible:e.dialogPass,modal:!0,width:"400px","append-to-body":""},on:{"update:visible":function(t){e.dialogPass=t}}},[t("el-form",{attrs:{"label-width":"100px"}},[t("el-form-item",{attrs:{label:"新密码"}},[t("el-input",{attrs:{"show-password":"",placeholder:"请输入密码"},model:{value:e.password,callback:function(t){e.password=t},expression:"password"}})],1),t("el-form-item",{attrs:{label:"重复密码"}},[t("el-input",{attrs:{"show-password":"",placeholder:"请输入重复输入密码"},model:{value:e.repass,callback:function(t){e.repass=t},expression:"repass"}})],1),t("el-form-item",[t("el-button",{attrs:{type:"primary"},on:{click:function(t){return e.editPassword()}}},[e._v("保存")])],1)],1)],1)],1)},r=[],i=(s(7658),s(3822)),l=s(6647),o=s(7076),n={components:{userSelect:l.Z,dialogue:o.Z,ImgoCheckInHistory,ImgoMemberFinanceDialog,ImgoMemberReferralFilter,ImgoMemberRemark,ImgoMemberInviteCodeDialog,ImgoInviteCodeCopy,ImgoMemberRoleSelect,ImgoMemberAgentSettingDialog,ImgoMemberBroadcastDialog,ImgoMemberGoogleAuthDialog,ImgoMemberBatchCreateDialog},data(){return{componentKey:0,total:0,params:{page:1,limit:20,keywords:"",ip:"",order_field:"",order_type:1,referral_scope:Number((this.$store.state.userInfo||{}).agent_mode)===1?"all":"",referrer_account:"",mentor_only:0},userList:[],formTitle:"添加成员",formType:"add",dialogVisible:!1,dialogueBox:!1,detail:{},originDetail:{realname:"",password:"123456",email:"",sex:2,role:0,friend_limit:0,group_limit:0,remark:"",status:1},rules:{account:[{min:4,max:32,message:"长度在 4 到 32 个字符",trigger:"blur"}],realname:[{required:!0,message:"请输入用户名称",trigger:"blur"},{min:2,max:16,message:"长度在 2 到 16 个字符",trigger:"blur"}],email:[{type:"email",message:"请输入正确的邮箱地址",trigger:["blur","change"]}],password:[{required:!0,message:"请输入密码",trigger:"blur"},{min:6,max:30,message:"长度在 6 到 30 个字符",trigger:"blur"}]},dialogPass:!1,password:"",repass:"",currentUser:{}}},computed:{...(0,i.rn)({globalConfig:e=>e.globalConfig})},watch:{dialogVisible(e){e||(this.detail=this.originDetail)}},mounted(){this.detail=this.originDetail,this.getUserList();let e=this.globalConfig.sysInfo.regauth??0,t="请输入账号：4-32个字符";switch(parseInt(e)){case 1:t="请输入正确的手机号";break;case 2:t="请输入正确的邮箱";break;case 3:t="请输入正确的手机号或者邮箱";break;default:t="请输入正确的账号";break}let s={required:!0,message:t,trigger:"blur"};this.rules.account.push(s);let a={type:"email",message:t,trigger:"blur",validator:this.validateContact},r={type:"phone",message:t,trigger:"blur",validator:this.validateContact};1==e?this.rules.account.push(r):2==e?this.rules.account.push(a):3==e&&(this.rules.account.push(a),this.rules.account.push(r))},methods:{getUserList(){this.$api.userApi.getUserList(this.params).then((e=>{0==e.code&&(this.userList=e.data,this.total=e.count,this.params.page=e.page)}))},sortChange(e){this.params.order_field=e.prop,null==e.order&&(this.params.order_field=null),this.params.order_type="ascending"==e.order?1:2,this.getUserList()},handleClick(e){this.$user(e.user_id,{isManage:!0,editDataCallbak:e=>{this.editUser(e)}})},openDialogue(e){this.currentUser=e,this.componentKey++,this.dialogueBox=!0},handleChange(){this.params.page=1,this.getUserList()},async addUser(){
  const user=this.$store.state.userInfo||{};
  const locked=Number(user.user_id)!==1&&Number(user.agent_mode)===1;
  let code='';
  if(locked){
    try{
      const response=await this.$api.userApi.getUserList({page:1,limit:20,keywords:user.account||'',referral_scope:''});
      const self=Number(response.code)===0&&(response.data||[]).find(row=>Number(row.user_id)===Number(user.user_id));
      if(!self||!/^\d{6}$/.test(String(self.invite_code||'')))throw Error('获取本人邀请码失败，请刷新后重试');
      code=String(self.invite_code);
    }catch(error){this.$message.error(error.message||'获取本人邀请码失败');return;}
  }
  this.detail=Object.assign({},this.originDetail,{account:'',realname:'',parent_invite_code:code});
  this.formTitle='添加成员';this.formType='add';this.dialogVisible=true;
},editUser(e){let t=e;this.formTitle="修改成员",this.formType="edit",this.dialogVisible=!0,t.password="rainagd",this.detail=t},validateContact(e,t,s){t?/^1[3456789]\d{9}$/.test(t)||/^\w+([-+.]\w+)*@\w+([-.]\w+)*\.\w+([-.]\w+)*$/.test(t)?s():s(new Error("请输入正确的手机号或邮箱")):s()},submitForm(e){this.$refs[e].validate((e=>{if(!e)return console.log("error submit!!"),!1;if("add"==this.formType)this.$api.userApi.addUser(this.detail).then((e=>{0==e.code&&(this.dialogVisible=!1,this.getUserList(),this.$message({message:e.msg,type:"success"}))}));else{let e=JSON.parse(JSON.stringify(this.detail));delete e.password,this.$api.userApi.editUser(e).then((e=>{0==e.code&&(this.dialogVisible=!1,this.getUserList(),this.$message({message:e.msg,type:"success"}))}))}}))},editPass(e){this.currentUser=e,this.dialogPass=!0},editPassword(){if(""==this.password||this.password.length<6||this.password.length>30)return this.$message({message:"请输入6-30位密码",type:"warning"}),!1;if(this.password!=this.repass)return this.$message({message:"两次密码不一致",type:"warning"}),!1;let e={user_id:this.currentUser.user_id,password:this.password};this.$api.userApi.editPassword(e).then((e=>{0==e.code&&(this.dialogPass=!1,this.password="",this.repass="",this.$message({message:e.msg,type:"success"}))}))},setStatus(e){let t={user_id:e.user_id,status:e.status};this.$api.userApi.setStatus(t).then((e=>{0==e.code&&this.$message({message:e.msg,type:"success"})}))},handleCommand(e,t){let s={user_id:e.user_id,role:t};this.$api.userApi.setRole(s).then((s=>{0==s.code&&(e.role=t,this.$message({message:s.msg,type:"success"}))}))},delUser(e){this.$confirm("此操作将永久删除该用户, 是否继续?","提示",{confirmButtonText:"确定",cancelButtonText:"取消",type:"warning"}).then((()=>{let t={user_id:e.user_id};this.$api.userApi.delUser(t).then((e=>{0==e.code&&(this.$message({message:e.msg,type:"success"}),this.getUserList())}))})).catch((()=>{this.$message({type:"info",message:"已取消删除"})}))}}},d=n,c=s(1001),p=(0,c.Z)(d,a,r,!1,null,"e0b9ac40",null),u=p.exports}}]);