// Vue 2 components loaded through the existing compiled management shell.
function imgoFinanceMoney(cents) { return '¥' + (Number(cents || 0) / 100).toFixed(2) }
function imgoFinanceOrderNumber(prefix, id) { return prefix + '-' + String(id || 0).padStart(8, '0') }
function imgoFinanceDate(seconds) {
  return Number(seconds) > 0
    ? new Date(Number(seconds) * 1000).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })
    : '—'
}
function imgoWithdrawalStatusName(value) {
  return ({ 0: '待处理', 1: '已打款', 2: '已拒绝', 3: '已冻结' })[Number(value)] || '未知'
}
function imgoWithdrawalStatusColor(value) {
  return ({ 0: 'warning', 1: 'success', 2: 'danger', 3: 'info' })[Number(value)] || 'info'
}
function imgoPaymentTypeName(value) {
  return ({ bank: '银行卡', alipay: '支付宝', wechat: '微信收款码' })[String(value || 'bank')] || '银行卡'
}
function imgoFinanceSearchInput(h, value, onInput, onSearch) {
  return h('el-input', {
    props: { value, placeholder: '搜索成员账号或姓名', clearable: true },
    on: { input: onInput, keyup: event => { if (event.key === 'Enter') onSearch() } }
  })
}
function imgoFinancePagination(h, view) {
  return h('el-pagination', {
    class: 'imgo-finance-pagination',
    props: { currentPage: view.page, pageSize: 20, total: view.total, layout: 'total, prev, pager, next' },
    on: { 'current-change': page => { view.page = page; view.refresh() } }
  })
}

const ImgoRechargeOrders = {
  name: 'ImgoRechargeOrders',
  data() { return { rows: [], total: 0, page: 1, keywords: '', loading: false } },
  mounted() { this.refresh() },
  methods: {
    async refresh() {
      this.loading = true
      try {
        const result = await this.$api.walletApi.recharges({ page: this.page, limit: 20, keywords: this.keywords.trim() })
        if (result.code !== 0) throw Error(result.msg || '读取充值订单失败')
        this.rows = Array.isArray(result.data) ? result.data : []
        this.total = Number(result.count || 0)
      } catch (error) { this.$message.error(error.message || '读取充值订单失败') }
      finally { this.loading = false }
    },
    search() { this.page = 1; this.refresh() },
    statusName(value) { return ({ 0: '待处理', 1: '已到账', 2: '已取消' })[Number(value)] || '未知' },
    statusColor(value) { return ({ 0: 'warning', 1: 'success', 2: 'info' })[Number(value)] || 'info' }
  },
  render(h) {
    const col = (label, prop, width) => h('el-table-column', { props: { label, prop, width } })
    return h('section', { class: 'imgo-finance' }, [
      h('header', { class: 'imgo-finance-heading' }, [
        h('div', [h('h1', '充值订单'), h('p', '成员操作中的充值立即入账；本金和赠送分别记入余额账变。')])
      ]),
      h('div', { class: 'imgo-finance-card' }, [
        h('div', { class: 'imgo-finance-toolbar' }, [
          imgoFinanceSearchInput(h, this.keywords, value => { this.keywords = value }, this.search),
          h('el-button', { props: { type: 'primary' }, on: { click: this.search } }, '查询'),
          h('el-button', { props: { icon: 'el-icon-refresh', loading: this.loading }, on: { click: this.refresh } }, '刷新')
        ]),
        h('el-table', { props: { data: this.rows, border: true, stripe: true }, directives: [{ name: 'loading', value: this.loading }] }, [
          h('el-table-column', { props: { label: '充值订单号', width: '150' }, scopedSlots: { default: scope => imgoFinanceOrderNumber('CZ', scope.row.order_id) } }),
          col('成员账号', 'account', '150'),
          h('el-table-column', { props: { label: '订单金额', width: '135' }, scopedSlots: { default: scope => h('strong', imgoFinanceMoney(scope.row.total_cents)) } }),
          h('el-table-column', { props: { label: '本金', width: '120' }, scopedSlots: { default: scope => imgoFinanceMoney(scope.row.amount_cents) } }),
          h('el-table-column', { props: { label: '赠送', width: '120' }, scopedSlots: { default: scope => imgoFinanceMoney(scope.row.bonus_cents) } }),
          h('el-table-column', { props: { label: '时间', width: '190' }, scopedSlots: { default: scope => imgoFinanceDate(scope.row.created_at) } }),
          h('el-table-column', { props: { label: '状态', width: '105' }, scopedSlots: { default: scope => h('el-tag', { props: { type: this.statusColor(scope.row.status), size: 'small' } }, this.statusName(scope.row.status)) } }),
          col('操作员ID', 'created_by', '110'),
          col('备注', 'note')
        ]),
        imgoFinancePagination(h, this)
      ])
    ])
  }
}

const ImgoWithdrawalDetail = {
  name: 'ImgoWithdrawalDetail',
  props: { visible: Boolean, detail: { type: Object, default: () => ({}) }, processing: Boolean, editingCard: Boolean, cardDraft: String },
  render(h) {
    const detail = this.detail || {}
    const status = Number(detail.status)
    const paymentType = String(detail.payment_type || 'bank')
    const info = (label, value) => h('div', [h('span', label), value || '—'])
    const canEditCard = paymentType === 'bank' && (status === 0 || status === 3)
    const editCardButton = canEditCard ? h('el-button', { props: { disabled: this.processing }, on: { click: () => this.$emit('edit-card') } }, '修改卡号') : null
    const paymentRows = paymentType === 'wechat' || paymentType === 'alipay'
      ? [
          info('收款方式', imgoPaymentTypeName(paymentType)),
          info('收款姓名', detail.receipt_name),
          info(paymentType === 'alipay' ? '支付宝收款码' : '微信收款码', detail.payment_qr_image
            ? h('a', { attrs: { href: detail.payment_qr_image, target: '_blank', rel: 'noopener' }, class: 'imgo-finance-qr-link' }, [h('img', { attrs: { src: detail.payment_qr_image, alt: paymentType === 'alipay' ? '支付宝收款码' : '微信收款码' } })])
            : '收款码图片不可用')
        ]
      : [
            info('收款方式', imgoPaymentTypeName(paymentType)),
            info('收款姓名', detail.receipt_name),
            info('收款银行', detail.bank_name),
            info('支行名称', detail.branch_name),
            info('收款卡号', this.editingCard
              ? h('el-input', {
                props: { value: this.cardDraft, disabled: this.processing },
                attrs: { maxlength: 30, inputmode: 'numeric', autocomplete: 'off', 'aria-label': '新银行卡号' },
                on: { input: value => this.$emit('card-change', value) }
              })
              : h('strong', { class: 'imgo-finance-account' }, detail.receipt_account || '—'))
          ]
    return h('el-dialog', {
      props: { title: status === 0 || status === 3 ? '编辑提现订单' : '提现订单详情', visible: this.visible, width: '560px', closeOnClickModal: false, closeOnPressEscape: !this.processing, showClose: !this.processing, appendToBody: true, customClass: 'imgo-finance-withdraw-dialog' },
      on: { close: () => this.$emit('close') }
    }, this.visible ? [
      h('div', { class: 'imgo-finance-detail' }, [
        info('订单号', imgoFinanceOrderNumber('TX', detail.withdrawal_id)),
        info('成员', `${detail.account || '—'}（ID ${detail.user_id || '—'}）`),
        info('金额', h('strong', imgoFinanceMoney(detail.amount_cents))),
        info('申请时间', imgoFinanceDate(detail.created_at)),
        info('状态', imgoWithdrawalStatusName(status)),
        ...paymentRows
      ]),
      h('div', { class: 'imgo-finance-remark' }, [
        h('label', status === 3 ? '冻结原因' : '处理备注 / 冻结或拒绝原因'),
        h('el-input', {
          props: { type: 'textarea', rows: 3, value: detail.remark || '', disabled: status !== 0 || this.editingCard, showWordLimit: true },
          attrs: { maxlength: 500, placeholder: '冻结或拒绝时须填写原因；确认打款可填写转账备注' },
          on: { input: value => this.$emit('remark-change', value) }
        })
      ]),
      h('span', { slot: 'footer', class: 'imgo-finance-dialog-actions' }, this.editingCard ? [
        h('el-button', { props: { disabled: this.processing }, on: { click: () => this.$emit('cancel-card') } }, '取消修改'),
        h('el-button', { props: { type: 'primary', loading: this.processing }, on: { click: () => this.$emit('save-card') } }, '保存卡号')
      ] : status === 0 ? [
        h('el-button', { props: { disabled: this.processing }, on: { click: () => this.$emit('close') } }, '关闭'),
        editCardButton,
        h('el-button', { props: { type: 'warning', plain: true, loading: this.processing }, on: { click: () => this.$emit('freeze', true) } }, '冻结订单'),
        h('el-button', { props: { type: 'danger', loading: this.processing }, on: { click: () => this.$emit('review', 2) } }, '拒绝并退款'),
        h('el-button', { props: { type: 'primary', loading: this.processing }, on: { click: () => this.$emit('review', 1) } }, '确认已线下打款')
      ] : status === 3 ? [
        h('el-button', { props: { disabled: this.processing }, on: { click: () => this.$emit('close') } }, '关闭'),
        editCardButton,
        h('el-button', { props: { type: 'primary', loading: this.processing }, on: { click: () => this.$emit('freeze', false) } }, '解除冻结')
      ] : [h('el-button', { props: { disabled: this.processing }, on: { click: () => this.$emit('close') } }, '关闭')])
    ] : [])
  }
}

const ImgoWithdrawalOrders = {
  name: 'ImgoWithdrawalOrders',
  data() {
    return { rows: [], total: 0, page: 1, keywords: '', status: '', loading: false, visible: false, detail: {}, processing: false, editingCard: false, cardDraft: '' }
  },
  mounted() { this.refresh() },
  methods: {
    statusName(value) { return imgoWithdrawalStatusName(value) },
    async refresh() {
      this.loading = true
      try {
        const result = await this.$api.walletApi.index({ page: this.page, limit: 20, status: this.status, keywords: this.keywords.trim() })
        if (result.code !== 0) throw Error(result.msg || '读取提现订单失败')
        this.rows = Array.isArray(result.data) ? result.data : []
        this.total = Number(result.count || 0)
      } catch (error) { this.$message.error(error.message || '读取提现订单失败') }
      finally { this.loading = false }
    },
    search() { this.page = 1; this.refresh() },
    async open(row) {
      try {
        const result = await this.$api.walletApi.detail({ withdrawal_id: row.withdrawal_id })
        if (result.code !== 0) throw Error(result.msg || '读取提现详情失败')
        this.detail = { ...result.data }
        this.visible = true
      } catch (error) { this.$message.error(error.message || '读取提现详情失败') }
    },
    close() {
      this.visible = false
      this.detail = {}
      this.cancelCardEdit()
    },
    startCardEdit() {
      this.cardDraft = String(this.detail.receipt_account || '')
      this.editingCard = true
    },
    cancelCardEdit() {
      this.editingCard = false
      this.cardDraft = ''
    },
    async saveCardEdit() {
      if (!this.editingCard || this.processing || !this.detail.withdrawal_id) return
      const cardNumber = this.cardDraft.replace(/\s+/g, '')
      if (!/^\d{12,30}$/.test(cardNumber)) { this.$message.warning('卡号须为 12 至 30 位数字'); return }
      this.processing = true
      try {
        const result = await this.$api.walletApi.editCard({
          withdrawal_id: this.detail.withdrawal_id, card_number: cardNumber, card_version: Number(this.detail.card_version || 0)
        })
        if (result.code !== 0) throw Error(result.msg || '保存卡号失败')
        this.close()
        this.$message.success('提现订单卡号已更新')
        await this.refresh()
      } catch (error) { this.$message.error(error.message || '保存卡号失败') }
      finally { this.processing = false }
    },
    async review(status) {
      if (!this.detail.withdrawal_id || this.processing) return
      const remark = String(this.detail.remark || '').trim()
      if (status === 2 && remark.length < 2) { this.$message.warning('拒绝时请填写至少 2 个字的原因'); return }
      if (remark.length > 500) { this.$message.warning('备注不能超过 500 字'); return }
      try {
        await this.$confirm(status === 1
          ? '请先完成线下银行转账，再确认已打款。此操作只记录线下结果，不会自动转账。'
          : '确认拒绝并将冻结金额退回成员钱包？',
        status === 1 ? '确认已打款' : '确认拒绝', { type: 'warning', confirmButtonText: status === 1 ? '已完成打款' : '确认拒绝', cancelButtonText: '取消' })
      } catch (_) { return }
      this.processing = true
      try {
        const result = await this.$api.walletApi.review({ withdrawal_id: this.detail.withdrawal_id, status, remark, card_version: Number(this.detail.card_version || 0) })
        if (result.code !== 0) throw Error(result.msg || '处理失败')
        this.$message.success(status === 1 ? '已记录线下打款' : '已拒绝并退回余额')
        this.close()
        await this.refresh()
      } catch (error) { this.$message.error(error.message || '处理失败，请重试') }
      finally { this.processing = false }
    },
    async freeze(frozen) {
      if (!this.detail.withdrawal_id || this.processing) return
      const remark = String(this.detail.remark || '').trim()
      if (frozen && remark.length < 2) { this.$message.warning('冻结时请填写至少 2 个字的原因'); return }
      if (remark.length > 500) { this.$message.warning('冻结原因不能超过 500 字'); return }
      try {
        await this.$confirm(frozen
          ? '冻结后订单不能打款或拒绝，提现金额仍保留在冻结余额中。'
          : '解除后订单恢复待处理，提现金额仍保持冻结，等待打款或拒绝。',
        frozen ? '确认冻结订单' : '确认解除冻结', { type: 'warning', confirmButtonText: frozen ? '确认冻结' : '解除冻结', cancelButtonText: '取消' })
      } catch (_) { return }
      this.processing = true
      try {
        const result = await this.$api.walletApi.freeze({ withdrawal_id: this.detail.withdrawal_id, frozen: frozen ? 1 : 0, remark: frozen ? remark : '' })
        if (result.code !== 0) throw Error(result.msg || '操作失败')
        this.$message.success(frozen ? '提现订单已冻结' : '提现订单已解除冻结')
        this.close()
        await this.refresh()
      } catch (error) { this.$message.error(error.message || '操作失败，请重试') }
      finally { this.processing = false }
    }
  },
  render(h) {
    const col = (label, prop, width) => h('el-table-column', { props: { label, prop, width } })
    return h('section', { class: 'imgo-finance' }, [
      h('header', { class: 'imgo-finance-heading' }, [
        h('div', [h('h1', '提现订单'), h('p', '核对冻结金额和收款资料，人工线下打款后再确认。')])
      ]),
      h('div', { class: 'imgo-finance-card' }, [
        h('div', { class: 'imgo-finance-toolbar' }, [
          imgoFinanceSearchInput(h, this.keywords, value => { this.keywords = value }, this.search),
          h('el-select', { props: { value: this.status }, on: { input: value => { this.status = value; this.search() } } }, [
            h('el-option', { props: { label: '全部状态', value: '' } }),
            [0, 1, 2, 3].map(value => h('el-option', { key: value, props: { label: this.statusName(value), value: String(value) } }))
          ]),
          h('el-button', { props: { type: 'primary' }, on: { click: this.search } }, '查询'),
          h('el-button', { props: { icon: 'el-icon-refresh', loading: this.loading }, on: { click: this.refresh } }, '刷新')
        ]),
        h('el-table', { props: { data: this.rows, border: true, stripe: true }, directives: [{ name: 'loading', value: this.loading }] }, [
          h('el-table-column', { props: { label: '提现订单号', width: '150' }, scopedSlots: { default: scope => imgoFinanceOrderNumber('TX', scope.row.withdrawal_id) } }),
          col('成员账号', 'account', '145'),
          h('el-table-column', { props: { label: '订单金额', width: '135' }, scopedSlots: { default: scope => h('strong', imgoFinanceMoney(scope.row.amount_cents)) } }),
          h('el-table-column', { props: { label: '收款方式', width: '125' }, scopedSlots: { default: scope => imgoPaymentTypeName(scope.row.payment_type) } }),
          h('el-table-column', { props: { label: '时间', width: '190' }, scopedSlots: { default: scope => imgoFinanceDate(scope.row.created_at) } }),
          h('el-table-column', { props: { label: '状态', width: '105' }, scopedSlots: { default: scope => h('el-tag', { props: { type: imgoWithdrawalStatusColor(scope.row.status), size: 'small' } }, this.statusName(scope.row.status)) } }),
          h('el-table-column', { props: { label: '收款资料', width: '190' }, scopedSlots: { default: scope => ['wechat', 'alipay'].includes(String(scope.row.payment_type || 'bank')) ? '点击详情查看收款码' : `${scope.row.bank_name || imgoPaymentTypeName(scope.row.payment_type)} · ${scope.row.account_last4 || '—'}` } }),
          col('处理备注', 'remark'),
          h('el-table-column', { props: { label: '操作', width: '115', fixed: 'right', align: 'center' }, scopedSlots: { default: scope => h('el-button', { props: { type: 'text' }, on: { click: () => this.open(scope.row) } }, [0, 3].includes(Number(scope.row.status)) ? '编辑处理' : '查看详情') } })
        ]),
        imgoFinancePagination(h, this)
      ]),
      h(ImgoWithdrawalDetail, {
        props: { visible: this.visible, detail: this.detail, processing: this.processing, editingCard: this.editingCard, cardDraft: this.cardDraft },
        on: {
          close: this.close,
          'remark-change': value => { this.$set(this.detail, 'remark', value) },
          'edit-card': this.startCardEdit,
          'cancel-card': this.cancelCardEdit,
          'card-change': value => { this.cardDraft = value },
          'save-card': this.saveCardEdit,
          review: this.review,
          freeze: this.freeze
        }
      })
    ])
  }
}

const ImgoFinanceShell = {
  name: 'ImgoFinanceShell',
  render(h) { return h(this.$route.path === '/manage/finance/recharges' ? ImgoRechargeOrders : ImgoWithdrawalOrders) }
}
