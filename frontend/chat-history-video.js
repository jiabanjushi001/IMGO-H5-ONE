window.imgoChatHistoryVideo = {
  props: { message: { type: Object, required: true } },
  data: function () { return { playing: false }; },
  watch: {
    message: function (next, previous) {
      if (next.content !== previous.content || next.msg_id !== previous.msg_id) this.playing = false;
    }
  },
  render: function (h) {
    var message = this.message;
    if (this.playing) {
      return h('div', { class: 'imgo-history-video' }, [
        h('video', {
          attrs: { src: message.content, controls: true, autoplay: true, playsinline: true, preload: 'none' }
        }),
        h('button', {
          attrs: { type: 'button' },
          on: { click: () => { this.playing = false; } }
        }, ['收起视频'])
      ]);
    }
    var poster = window.imgoMedia.videoPoster(message.extends && message.extends.poster, message.content);
    return h('button', {
      class: 'imgo-history-video-cover',
      attrs: { type: 'button', 'aria-label': '播放视频', disabled: !message.content },
      on: { click: () => { this.playing = true; } }
    }, [
      poster ? h('img', { key: poster, attrs: { src: poster, alt: '', loading: 'lazy', decoding: 'async' },
        on: { error: event => { event.target.hidden = true; } } }) : null,
      h('span', ['▶ 播放视频'])
    ]);
  }
};
