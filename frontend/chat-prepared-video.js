function imgoCanUsePreparedVideo(userInfo) {
  userInfo = userInfo || {};
  var userId = Number(userInfo.user_id || userInfo.id || 0);
  return userId === 1 || Number(userInfo.agent_mode || 0) === 1;
}

component.components = Object.assign({}, component.components, {
  ImgoPreparedVideoDialog: {
    name: 'ImgoPreparedVideoDialog',
    props: {
      visible: { type: Boolean, default: false }
    },
    data: function () {
      return { loading: false, videos: [], page: 1, total: 0 };
    },
    watch: {
      visible: function (value) {
        if (value) this.load(1);
      }
    },
    methods: {
      close: function () {
        this.$emit('update:visible', false);
      },
      load: async function (page) {
        if (this.loading) return;
        this.loading = true;
        try {
          var result = await this.$api.imApi.getCallVideosAPI({ page: page, limit: 20, oss_capable: 1 });
          this.videos = Number(result && result.code) === 0 && Array.isArray(result.data) ? result.data : [];
          this.page = page;
          this.total = Number(result && result.count || 0);
        } catch (error) {
          this.videos = [];
          this.total = 0;
          this.$message.error('预设视频加载失败');
        } finally {
          this.loading = false;
        }
      },
      chooseLive: function () {
        this.$emit('select', { mode: 'live', video: null });
      },
      choosePrepared: function (video) {
        this.$emit('select', { mode: 'recorded', video: video });
      },
      formatSize: function (value) {
        var size = Number(value || 0);
        if (size < 1024 * 1024) return Math.max(1, Math.round(size / 1024)) + ' KB';
        return (size / 1024 / 1024).toFixed(1) + ' MB';
      }
    },
    render: function (h) {
      var self = this;
      var list = this.loading
        ? h('div', { class: 'imgo-prepared-video-empty' }, ['正在加载…'])
        : this.videos.length
          ? h('div', { class: 'imgo-prepared-video-list' }, this.videos.map(function (video) {
              return h('button', {
                key: video.file_id,
                class: 'imgo-prepared-video-row',
                attrs: { type: 'button' },
                on: { click: function () { self.choosePrepared(video); } }
              }, [
                h('i', { class: 'el-icon-video-play' }),
                h('span', { class: 'imgo-prepared-video-name' }, [video.name || '未命名视频']),
                h('small', [self.formatSize(video.size)]),
                h('strong', ['选择'])
              ]);
            }))
          : h('div', { class: 'imgo-prepared-video-empty' }, ['暂无可用预设视频']);
      return h('el-dialog', {
        class: 'imgo-prepared-video-shell',
        props: {
          visible: this.visible,
          title: '选择视频通话方式',
          width: '520px',
          appendToBody: true,
          closeOnClickModal: false
        },
        on: {
          'update:visible': function (value) { self.$emit('update:visible', value); },
          close: this.close
        }
      }, [
        h('button', {
          class: 'imgo-prepared-video-live',
          attrs: { type: 'button' },
          on: { click: this.chooseLive }
        }, [
          h('i', { class: 'el-icon-video-camera' }),
          h('span', [h('strong', ['普通视频']), h('small', ['使用实时摄像头'])]),
          h('b', ['开始'])
        ]),
        h('div', { class: 'imgo-prepared-video-heading' }, [
          h('div', [h('strong', ['预设视频']), h('small', ['选择已上传的视频进行通话'])]),
          imgoCanUsePreparedVideo(this.$store.state.userInfo) ? h('el-button', {
            props: { size: 'small' },
            on: { click: function () { self.close(); self.$router.push('/manage/call-video'); } }
          }, ['预设视频管理']) : null
        ]),
        list,
        this.total > 20 ? h('el-pagination', {
          props: { layout: 'prev, pager, next', total: this.total, pageSize: 20, currentPage: this.page, disabled: this.loading },
          on: { 'current-change': this.load }
        }) : null
      ]);
    }
  }
});

var imgoPreparedVideoBaseData = component.data;
component.data = function () {
  return Object.assign(imgoPreparedVideoBaseData.call(this), {
    preparedVideoDialog: false,
    preparedVideoMode: '',
    preparedVideoFileId: 0,
    preparedVideoUrl: '',
    preparedVideoOSS: false
  });
};

var imgoPreparedVideoBaseCalled = component.methods.called;
component.methods.called = function (type) {
  if (Number(type) === 1 && imgoCanUsePreparedVideo(this.userInfo)) {
    this.preparedVideoDialog = true;
    return;
  }
  this.preparedVideoMode = Number(type) === 1 ? 'live' : '';
  this.preparedVideoFileId = 0;
  this.preparedVideoUrl = '';
  this.preparedVideoOSS = false;
  return imgoPreparedVideoBaseCalled.call(this, type);
};

component.methods.imgoStartVideoMode = function (selection) {
  selection = selection || {};
  var video = selection.video || {};
  if (selection.mode === 'recorded' && (!Number(video.file_id) || !video.url)) {
    this.$message.error('请选择有效的预设视频');
    return;
  }
  this.preparedVideoMode = selection.mode === 'recorded' ? 'recorded' : 'live';
  this.preparedVideoFileId = this.preparedVideoMode === 'recorded' ? Number(video.file_id) : 0;
  this.preparedVideoUrl = this.preparedVideoMode === 'recorded' ? String(video.url) : '';
  this.preparedVideoOSS = this.preparedVideoMode === 'recorded' && video.oss_playback === true;
  this.preparedVideoDialog = false;
  this.$nextTick(function () {
    imgoPreparedVideoBaseCalled.call(this, 1);
  }.bind(this));
};
