window.imgoDuplicateMemberIPs = {
  name: 'ImgoDuplicateMemberIPs',
  data() {
    return {
      ipFilter: '', appliedIP: '', rows: [], page: 1, total: 0, loading: false,
      detail: null, detailRows: [], detailPage: 1, detailTotal: 0, detailLoading: false
    };
  },
  created() {
    this.loadPage(1);
  },
  methods: {
    search() {
      if (this.loading) return;
      this.appliedIP = this.ipFilter.trim();
      this.loadPage(1);
    },
    async loadPage(page) {
      if (this.loading) return;
      this.loading = true;
      try {
        const response = await Ti({ url: '/manage/user/duplicateIPList', method: 'post', data: { ip: this.appliedIP, page, limit: 20 } });
        if (Number(response?.code) !== 0) throw Error(response?.msg || '查询失败');
        this.rows = response.data || [];
        this.total = Number(response.count || 0);
        this.page = page;
      } catch (error) {
        this.$message.error(error.message);
      } finally {
        this.loading = false;
      }
    },
    showMembers(row) {
      this.detail = { ...row };
      this.detailRows = [];
      this.detailTotal = 0;
      this.detailPage = 1;
      this.detailLoading = false;
      this.loadMembers(1);
    },
    async loadMembers(page) {
      const selected = this.detail;
      if (!selected || this.detailLoading) return;
      this.detailLoading = true;
      try {
        const response = await this.$api.userApi.getUserList({ ip: selected.ip, page, limit: 20 });
        if (this.detail !== selected) return;
        if (Number(response?.code) !== 0) throw Error(response?.msg || '无法读取成员');
        this.detailRows = response.data || [];
        this.detailTotal = Number(response.count || 0);
        this.detailPage = page;
      } catch (error) {
        if (this.detail === selected) this.$message.error(error.message);
      } finally {
        if (this.detail === selected) this.detailLoading = false;
      }
    }
  },
  render(h) {
    const column = (prop, label, options = {}) => h('el-table-column', { props: { prop, label, ...options } });
    const pager = (page, total, loading, change) => h('el-pagination', {
      style: { marginTop: '14px' },
      props: { currentPage: page, total, pageSize: 20, layout: 'total, prev, pager, next', disabled: loading, hideOnSinglePage: true },
      on: { 'current-change': change }
    });
    return h('el-card', [
      h('div', { style: { display: 'flex', gap: '8px', marginBottom: '14px' } }, [
        h('el-input', {
          style: { width: '240px', maxWidth: '100%' },
          props: { value: this.ipFilter, placeholder: '输入 IP 地址', clearable: true, maxlength: 45 },
          on: { input: value => { this.ipFilter = value; }, clear: this.search },
          nativeOn: { keyup: event => { if (event.key === 'Enter') this.search(); } }
        }),
        h('el-button', { props: { loading: this.loading }, on: { click: this.search } }, ['查询'])
      ]),
      h('el-table', { props: { data: this.rows, emptyText: this.loading ? '正在查询…' : '暂无重复 IP' } }, [
        column('ip', 'IP 地址', { minWidth: 180, showOverflowTooltip: true }),
        h('el-table-column', { props: { label: '地区', minWidth: 125 }, scopedSlots: {
          default: ({ row }) => row.region || '未知'
        } }),
        column('member_count', '使用人数', { width: 110 }),
        h('el-table-column', { props: { label: '操作', width: 90 }, scopedSlots: {
          default: ({ row }) => h('el-button', { props: { type: 'text' }, on: { click: () => this.showMembers(row) } }, ['详情'])
        } })
      ]),
      pager(this.page, this.total, this.loading, this.loadPage),
      h('el-dialog', {
        props: { title: this.detail ? this.detail.ip + ' · ' + (this.detail.region || '未知地区') : '使用成员', visible: Boolean(this.detail), appendToBody: true, width: 'min(640px, 94vw)' },
        on: { 'update:visible': visible => { if (!visible) this.detail = null; } }
      }, [
        h('el-table', { props: { data: this.detailRows, emptyText: this.detailLoading ? '正在查询…' : '暂无匹配成员' } }, [
          column('account', '账号', { minWidth: 140, showOverflowTooltip: true }),
          column('realname', '昵称', { minWidth: 125, showOverflowTooltip: true }),
          h('el-table-column', { props: { label: '命中来源', minWidth: 130 }, scopedSlots: {
            default: ({ row }) => {
              const labels = { register_ip: '注册', last_login_ip: '登录', last_chat_ip: '聊天' };
              return (row.ip_matches || []).map(field => labels[field]).filter(Boolean).join('、') || '—';
            }
          } })
        ]),
        pager(this.detailPage, this.detailTotal, this.detailLoading, this.loadMembers)
      ])
    ]);
  }
};
