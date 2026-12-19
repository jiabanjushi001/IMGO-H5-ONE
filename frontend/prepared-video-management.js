window.imgoPreparedVideoManagement = {
  name: 'ImgoPreparedVideoManagement',
  data: function () {
    return { videos: [], page: 1, count: 0, settings: null, loading: false, saving: false, uploading: false };
  },
  created: function () { this.load(1); },
  methods: {
    request: async function (action, data) {
      var result = await Ti({ url: '/manage/callVideo/' + action, method: 'post', data: data });
      if (!result || Number(result.code) !== 0) throw Error(result && result.msg || '预设视频管理请求失败');
      return result;
    },
    load: async function (page) {
      this.loading = true;
      try {
        var results = await Promise.all([this.request('settings', {}), this.request('index', { page: page, limit: 20 })]);
        this.settings = results[0].data;
        this.videos = results[1].data;
        this.count = Number(results[1].count || 0);
        this.page = page;
      } catch (error) {
        this.$message.error(error.message);
      } finally {
        this.loading = false;
      }
    },
    setPlayback: async function (enabled) {
      if (this.saving) return;
      this.saving = true;
      try {
        await this.request('setPlayback', { enabled: enabled ? 1 : 0 });
        this.settings.oss_enabled = enabled;
      } catch (error) {
        this.$message.error(error.message);
      } finally {
        this.saving = false;
      }
    },
    upload: async function (event) {
      var input = event.target;
      var file = input.files[0];
      input.value = '';
      if (!file || this.uploading) return;
      if (!/\.mp4$/i.test(file.name)) {
        this.$message.error('请选择 MP4 视频');
        return;
      }
      this.uploading = true;
      try {
        var form = new FormData();
        form.append('file', file);
        form.append('ext', 'mp4');
        var result = await this.$api.imApi.sendFileAPI(form);
        if (!result || Number(result.code) !== 0 || !Number(result.data && result.data.file_id)) {
          throw Error(result && result.msg || '视频上传失败');
        }
        await this.load(1);
        this.$message.success('视频上传成功');
      } catch (error) {
        this.$message.error(error.message);
      } finally {
        this.uploading = false;
      }
    }
  },
  render: function (h) {
    var self = this;
    var settings = this.settings;
    return h('el-card', { style: { margin: '16px' } }, [
      h('h2', ['预设视频管理']),
      h('p', ['先上传 MP4，再在拨号时选择。新版 H5 支持接听后从 OSS 边下边播。']),
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' } }, [
        settings && settings.can_set_playback ? h('span', ['OSS 播放']) : null,
        settings && settings.can_set_playback ? h('el-switch', {
          props: { value: Boolean(settings && settings.oss_enabled), disabled: !settings || this.saving || (!settings.upload_to_oss && !settings.oss_enabled) },
          on: { change: this.setPlayback }
        }) : null,
        h('el-button', {
          props: { type: 'primary', loading: this.uploading, disabled: !settings || (settings.oss_enabled && !settings.upload_to_oss) },
          on: { click: function () { self.$refs.file.click(); } }
        }, ['上传视频']),
        h('input', { ref: 'file', attrs: { type: 'file', accept: 'video/mp4,.mp4' }, style: { display: 'none' }, on: { change: this.upload } })
      ]),
      settings && !settings.upload_to_oss ? h('el-alert', { props: { title: '当前使用本地存储。启用 OSS 播放前，请先配置阿里云 OSS。', type: 'warning', closable: false } }) : null,
      h('el-table', { props: { data: this.videos, emptyText: this.loading ? '正在加载…' : '暂无已上传视频' } }, [
        h('el-table-column', { props: { prop: 'name', label: '视频' } }),
        h('el-table-column', { props: { prop: 'ext', label: '格式', width: 90 } }),
        h('el-table-column', { props: { label: 'OSS 状态', width: 130 }, scopedSlots: {
          default: function (scope) { return Number(scope.row.oss_ready) === 1 ? '可播放' : '未就绪'; }
        } })
      ]),
      h('el-pagination', {
        props: { layout: 'prev, pager, next', total: this.count, pageSize: 20, currentPage: this.page },
        on: { 'current-change': this.load }
      })
    ]);
  }
};
