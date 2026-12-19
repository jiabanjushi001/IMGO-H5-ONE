// Read the original image through the authenticated media endpoint.
async function imgoClipboardPNG(vm, value) {
  if (!value) throw new Error('图片尚未上传完成');
  const address = new URL(value, window.location.href);
  if (address.origin !== window.location.origin || !/^\/filedown\/[^/]+$/.test(address.pathname)) {
    throw new Error('无法读取图片，请刷新后重试');
  }
  address.searchParams.set('clipboard', '1');
  const options = { credentials: 'same-origin', cache: 'no-store' };
  let response = await fetch(address, options);
  if (response.status === 401) {
    await vm.imgoSyncMediaCookie();
    response = await fetch(address, options);
  }
  if (response.status === 401) throw new Error('请重新登录后再复制');
  if (response.status === 403) throw new Error('当前账号无权读取这张图片');
  if (!response.ok) throw new Error('无法读取图片，请稍后重试');

  const source = URL.createObjectURL(await response.blob());
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('图片无法解码'));
      image.src = source;
    });
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40_000_000) {
      throw new Error('图片尺寸过大或无效');
    }
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('浏览器无法处理图片');
    ctx.drawImage(image, 0, 0);
    return await new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('图片转换失败')), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(source);
  }
}

const imgoCopyImageData = component.data;
component.data = function () {
  const state = imgoCopyImageData.call(this);
  const copy = state.contextmenu.find(item => item.text === '复制图片');
  if (!copy) return state;

  copy.click = async (_event, { message }, close) => {
    close();
    if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof ClipboardItem !== 'function') {
      this.$message.error('当前浏览器或页面环境不支持复制图片');
      return;
    }
    try {
      // Call write during the click. Browsers can expire the activation while fetching.
      const png = imgoClipboardPNG(this, message.clipboardImage || message.download);
      png.catch(() => {}); // Some browsers reject clipboard access before consuming the image.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      this.$message({ type: 'success', message: '图片复制成功!' });
    } catch (error) {
      const reason = error.name === 'NotAllowedError' ? '浏览器未授权访问剪贴板' : error instanceof TypeError ? '无法读取图片，请稍后重试' : error.message;
      this.$message.error('复制图片失败：' + reason);
    }
  };
  return state;
};
