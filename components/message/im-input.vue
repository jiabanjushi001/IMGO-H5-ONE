<template name="im-input">
	<view id="more-oprate">
		<view class="im-footer bg-gray" :style="[{paddingBottom:paddingB+'px',bottom:InputBottom+'px'}]">
			<view class="im-menus f-28" v-show="!isFocus || !contact.is_group" style="margin-bottom: 8rpx;"  :class="[recShow ? 'cuIcon-keyboard' : 'cuIcon-sound']"  hover-class="tap"  @tap="showRec"></view>
			<view class="im-menus f-24" v-show="isFocus && contact.is_group==1" style="margin-bottom: 13rpx;"  @tap="modelName='userModel'">@</view>
			<view class="im-flex1 im-msgarea">
				<editor id="editor" class="solid-bottom bg-white im-input c-333" :adjust-position="false" maxlength="300" cursor-spacing="10"
				 @tap="activateEditor" @focus="InputFocus" @blur="InputBlur" @input="changeMsgText" @ready="onEditorReady"
				 @compositionstart="composingText = true" @compositionend="composingText = false" :read-only="readOnly" v-if="recShow==false"> </editor>
				 <view class="toolBox" v-show="recShow==true">
					<view class="recorder" :class="{active:isUseRecorder}" @touchstart.prevent="startRecorder"
						@touchend.prevent="endRecorder" @touchmove.prevent="moveRecorder" @touchcancel="cancelRecorder">
						{{isUseRecorder ? '松开结束' : '按住说话'}}
					</view>
				</view>
				<view class='im-flex im-space-between message-quote radius-6 im-align-items-center' v-if="quote">
					<view class='text-overflow'>{{quote.content}}</view>
					<view class="cuIcon-close" @tap="closeQuote"></view>
				</view>
				
			</view>
			<mumu-recorder ref='recorderRef' @success='handlerSuccess' @error='handlerError' v-if="isH5"></mumu-recorder>
			 <view class="im-flex im-justify-content-start im-align-items-center"  style="margin-bottom: 8rpx;" >
				 <view class="im-menus cuIcon-emoji f-28 ml-5" hover-class="tap" @tap="showAppBox(1)"></view>
				 <view class="im-menus cuIcon-roundadd f-28 mr-10" hover-class="tap" v-if="!inputMsg" @tap="showAppBox(2)"></view>
				 <view v-if="inputMsg">
					 <button class="cu-btn bg-green shadow  mr-10" :disabled="sendingText" @tap.stop="sendTextMsg">发送</button>
				 </view>
			 </view>
			 <!-- 表情窗口 -->
			 <view class="im-flex im-columns im-emoji-box" :style="[{height:boxHeight+'px'}]" v-if="appBox==1">
				 <scroll-view scroll-x class="bg-gray nav im-emoji-header" scroll-with-animation :scroll-left="scrollLeft">
					<view class="cu-item" :class="index==TabCur?'text-green':''" v-for="(item,index) in emojiList" :key="index" @tap="tabSelect" :data-id="index" :data-name="item.name">
						<view :class="[item.icon]" class="f-20"></view>
					</view>
				 </scroll-view>
				 <scroll-view scroll-y class="bg-white im-emoji-body">
					 <view class="im-flex im-wrap im-justify-content-start im-align-items-center pd-10" :class="emojiName=='favors'?' cu-list grid col-5':''">
						<view v-if="emojiName=='favors'" class="im-emoji-item">
							<view  class="upload-emoji" @tap="uploadEmoji"><text class="cuIcon-add c-999" style="vertical-align: sub;"></text></view>
						</view>
					 	<view v-for="(item,index) in currentEmojiList" class="im-emoji-item" :key="index">
							<AuthImage :src="item.displaySrc || item.src" style="width:100rpx" mode="widthFix" @tap="chooseDiyEmoji(item)" v-if="emojiName=='favors'"></AuthImage>
							<image :src="item.src" style="width:44rpx" mode="widthFix" lazy-load @tap="chooseEmoji(item)" v-else></image>
						</view>
					 </view>
				 </scroll-view>
			 </view>
			 
			 <!-- 工具栏窗口 -->
			 <view class="im-flex im-app-box im-flex im-justify-content-start im-wrap im-align-content-start pd-20" :style="[{height:boxHeight+'px'}]" v-if="appBox==2">
					 <view class="im-flex im-columns im-align-items-center mt-10 im-app-item" @tap="chooseImg">
						 <view class="bg-white cuIcon-album f-24 radius-10  im-app-item-icon"></view>
						 <view class="mt-5">照片</view>
					 </view>
					 <view class="im-flex im-columns im-align-items-center mt-10 im-app-item" @tap="chooseVideo">
						 <view class="bg-white cuIcon-video f-24 radius-10 im-app-item-icon"></view>
						 <view class="mt-5">视频</view>
					 </view>
					 <view class="im-flex im-columns im-align-items-center mt-10 im-app-item" @tap="chooseFile">
						 <view class="bg-white cuIcon-file f-24 radius-10 im-app-item-icon"></view>
						 <view class="mt-5">文件</view>
					 </view>
					 <view class="im-flex im-columns im-align-items-center mt-10 im-app-item" v-if='!contact.is_group && (isH5 || isApp) &&  parseInt(globalConfig.chatInfo.webrtc)' @tap="calling(0)">
						 <view class="bg-white cuIcon-dianhua f-24 radius-10 im-app-item-icon"></view>
						 <view class="mt-5">语音通话</view>
					 </view>
					 <view class="im-flex im-columns im-align-items-center mt-10 im-app-item" v-if='!contact.is_group && (isH5 || isApp) && parseInt(globalConfig.chatInfo.webrtc)' @tap="calling(1)">
						 <view class="bg-white cuIcon-record f-24 radius-10 im-app-item-icon"></view>
						 <view class="mt-5">视频通话</view>
					 </view>
			 </view>
		</view>
		<view class="voice-model c-white radius-10 im-flex im-columns im-align-items-center pd-10" v-show="isUseRecorder">
			<view class="cuIcon-voicefill mt-15 mb-5 f-28" :class="[isCancel ? 'c-red' : 'voice-icon']"></view>
			<view :class="[isCancel ? 'c-red' : '']">
				{{isCancel ? '松开取消' : '正在录音'}}
			</view>
		</view>

		<CallModePicker
			:visible="modelName === 'callMode'"
			:allow-prepared-video="canUsePreparedVideo"
			:show-voice="false"
			@close="modelName = ''"
			@start="startSelectedCall"
		/>
		
		<view class="cu-modal bottom-modal" :class="modelName=='userModel'?'show':''" @tap="closeModel()">
			<view class="cu-dialog" v-if="modelName=='userModel'">
				<view class="cu-bar bg-white">
					<view class="action text-gray" @tap="closeModel()">取消</view>
					<view class="f-16">选择提醒的人</view>
					<view class="action text-green" @tap="at()">完成</view>
				</view>
				<view class="manage-content" style="height:500px" @tap.stop=''>
					<scroll-view  style="height:500px" scroll-y="true">
						<user-select v-if="contact.is_group==1" :type="4" :contact_id="contact.id" ref="userSelect" @setData="setAtList"></user-select>
					</scroll-view>
				</view>
			</view>
		</view>
		
	</view>
</template>
<script>
import MumuRecorder from '@/uni_modules/mumu-recorder/components/mumu-recorder/mumu-recorder.vue'
import userSelect from '@/components/message/user-select.vue';
import CallModePicker from '@/components/call/CallModePicker.vue'
import Edit from '@/utils/edit.js'
import emoji from '@/utils/emoji.js'
import { useMsgStore } from '@/store/message';
import { useloginStore } from '@/store/login';
import { normalizeMediaUrl } from '@/utils/avatar.js'
import { createAndUploadVideoPoster } from '@/utils/video-cover.js'
import { canUsePreparedVideo } from '@/utils/call-video-permission.js'
import { loadChatDraft, saveChatDraft } from '@/utils/chat-draft.js'
import pinia from '@/store/index'
const msgStore = useMsgStore(pinia);
const userStore = useloginStore(pinia);
	export default {
	name  : "im-input",
	emits: ['send', 'setPad', 'layout-change'],
	components: { MumuRecorder,userSelect,CallModePicker },
	props : { 
		boxStatus:{type:Number, default:0},
		contact:{type:Object, default: () => ({})},
		submitText: { type: Function, required: true }
	},
	data() {
		return {
			editorCtx:null,
			InputBottom     : 0,
			paddingB        : 0,
			footerHeight    : 50,
			boxHeight       : 300,
			uploading       : false,
			recShow         : false,
			inputMsg        : "",
			draftRevision: 0,
			pendingText: null,
			sendingText: false,
			composingText: false,
			voiceDraftCaret: null,
			composerActive: true,
			recorderManager : null,
			recing          : false,
			recLength       : 1,
			recTimer        : null,
			tmpVoice        : '',
			isUseRecorder: false,
			playItemIndex: -1,
			currentAudio: '',
			mainHeight:0,
			isCancel:false,
			isH5:false,
			isApp:false,
			appBox:0,
			TabCur: 0,
			emojiName:'',
			scrollLeft: 0,
			emojiList:[],
			currentEmojiList:[],
			isFocus:false,
			globalConfig:userStore.globalConfig,
			userInfo:userStore.userInfo,
			readOnly:false,
				editorRestoreTimer:null,
				shouldFocusEditor:false,
			edit: null,
			modelName:false,
			isAt:false,
			quote:'',
			boardHeight:0,
		}
	},
	watch:{
		boxStatus(val){
			this.appBox=0;
			this.InputBottom=0;
		},
		appBox(val){
			// 如果没有打开应用盒子,输入框的高度设置为0;
			if(val==0 && !this.isFocus){
				this.InputBottom=0;
			}
		},
		InputBottom(val){
			this.$emit('setPad',val);
		}
	},
	computed: {
		draftStorageKey() {
			const userId = userStore.userInfo?.user_id;
			if (!userId || !this.contact.id) return '';
			// #ifdef H5
			const server = window.apiServers?.[0]?.httpUrl || window.httpUrl || '';
			return `imgo-chat-draft:${server}:${userId}:${this.contact.id}`;
			// #endif
			// #ifndef H5
			return `imgo-chat-draft:${userId}:${this.contact.id}`;
			// #endif
		},
		canUsePreparedVideo() {
			return canUsePreparedVideo(this.userInfo)
		}
	},
	created : function(){
		// #ifdef H5
		this.inputMsg = loadChatDraft(this.draftStorageKey);
		// #endif
		// #ifndef H5
		// 监听键盘高度
		uni.onKeyboardHeightChange(res => {
			if(this.appBox==0 || res.height>0){
				this.boardHeight=res.height;
			}
		})
		// #endif
		uni.$on('updateEmoji',(res) => {
			this.getEmojiList()
		})
		this.currentEmojiList=emoji[0]['children'];
		this.getEmojiList();
		
		uni.getSystemInfo({
			success: res => {
				let windowHeight = res.windowHeight;
				this.mainHeight=windowHeight;
			}
		});
		// #ifdef H5
		this.isH5=true;
		// #endif
		// #ifdef APP-PLUS
		this.isApp=true;
		// #endif
		// #ifndef H5
		this.isH5=false;
		this.recorderManager = uni.getRecorderManager();
		this.recorderManager.onStop((res) => {
			this.tmpVoice    = res.tempFilePath;
			this.recing      = false;
			if(this.recLengt<1){
				// 检测录音是否大于1秒
				return this.checkRecorder(this.recLength);
			}else{
				// 发送语音消息
				this.sendVoiceMsg();
			}
		});
		this.recorderManager.onError(() => {
			uni.showToast({ title: '录音失败', icon: 'none' });
			this.recing = false;
		});
		// #endif
		// #ifdef MP
		try {
		    var res = uni.getSystemInfoSync();
			res.model = res.model.replace(' ', '');
			res.model = res.model.toLowerCase();
			var res1  = res.model.indexOf('iphonex');
			if(res1 > 5){res1 = -1;}
			var res2   = res.model.indexOf('iphone1');
			if(res2 > 5){res2 = -1;}
			if(res1 != -1 || res2 != -1){
				let paddingB = uni.upx2px(50);
				this.paddingB =paddingB;
				this.footerHeight=55+paddingB;
			}
		} catch (e){return null;}
		// #endif
		
	},
		beforeUnmount(){
			this.composerActive = false;
			clearTimeout(this.editorRestoreTimer);
			this.editorRestoreTimer=null;
		},
		methods:{
		msgItem(){
			return {
				id:this.$util.getUuid(),
				sendTime:new Date().getTime(),
				status: "going",
				type: "text",
				content: "",
				is_read: 0,
				is_group: 0,
				file_id: 0,
				file_cate: 0,
				fileName: "",
				fileSize: 0,
				extends: null
			}
		},
		// 设置@提醒的人
		at(){
			this.isAt=true;
			let data=this.$refs.userSelect.selectUser;
			this.closeModel();
			this.edit.addLink({
				prefix: '@',
				data:data
			})
			setTimeout(()=>{
				this.getFocus();
			},100)
		},
		// 关闭弹窗
		closeModel(){
			if(this.modelName=="userModel"){
				this.$refs.userSelect.selectUser=[];
				this.$refs.userSelect.changeUser=[];
			}
			this.modelName='';
		},
		setAtList(item){
			this.isAt=true;
			this.closeModel();
			this.edit.addLink({
				prefix: '@',
				data: item
			})
		},
		// 编辑器获得焦点
		getFocus(){
				this.activateEditor();
				if(this.editorCtx && typeof this.editorCtx.format === 'function'){
					this.editorCtx.format('fontFamily', 'inherit');
				}
			this.isFocus=true;
		},
			releaseEditorLock(){
				clearTimeout(this.editorRestoreTimer);
				this.editorRestoreTimer=null;
				this.readOnly=false;
			},
			// #ifdef H5
			getH5Editor() {
				return this.$el?.querySelector?.('.ql-editor');
			},
			focusH5Editor() {
				const editor = this.getH5Editor();
				if (!editor) return false;
				if (!editor.isContentEditable) editor.setAttribute('contenteditable','true');
				if (document.activeElement !== editor) {
					try { editor.focus({preventScroll:true}); } catch (error) { editor.focus(); }
				}
				if (this.voiceDraftCaret !== null) {
					const quill = window.Quill?.find(editor.parentElement);
					quill?.setSelection(Math.min(this.voiceDraftCaret, quill.getLength() - 1), 0, 'silent');
					this.voiceDraftCaret = null;
				}
				return true;
			},
			// #endif
			focusEditorDom(){
				this.releaseEditorLock();
				// #ifdef H5
				// Focus within the tap when Quill is already mounted.
				if (this.focusH5Editor()) return;
				// #endif
				this.$nextTick(()=>{
					// #ifdef H5
					if (this.focusH5Editor()) return;
					// #endif
					if(this.editorCtx && typeof this.editorCtx.focus === 'function'){
						try { this.editorCtx.focus(); } catch (error) {}
					}
				});
			},
			activateEditor(){
				if(this.recShow){return;}
				this.focusEditorDom();
			},
		chooseDiyEmoji(item){
			let message={
				type:'emoji',
				content:item.src,
				file_id:item.file_id,
				status:'going'
			}
			this.$emit('send',Object.assign(this.msgItem(), message),false);
		},
		// 选择表情
		chooseEmoji(item){
			// #ifdef H5
				const editor = this.editorCtx;
				if (!editor || this.recShow) return;
				editor.insertImage({
					src: item.src,
					alt: item.title,
					width: 18,
					height: 18,
					nowrap:true, 
					extClass:'emoji-image',
					complete: ()=> {
						if (this.editorCtx !== editor || this.recShow) return;
						this.appBox = 0;
						this.InputBottom = 0;
						this.focusEditorDom();
					},
				});
			// #endif
			// #ifndef H5
					this.readOnly=true;
					const releaseReadOnly=()=>this.releaseEditorLock();
					clearTimeout(this.editorRestoreTimer);
					// 某些 Android WebView 不触发 insertImage.complete，必须超时解除只读。
					this.editorRestoreTimer=setTimeout(releaseReadOnly,1200);
				setTimeout(()=>{
						if(!this.editorCtx || typeof this.editorCtx.insertImage !== 'function'){
							releaseReadOnly();
							return;
						}
						try {
						this.editorCtx.insertImage({
						src: item.src,
						alt: item.title,
						width: 18,
						height: 18,
						nowrap:true, 
						extClass:'emoji-image',
						success: function() {
						},
							fail: releaseReadOnly,
							complete: releaseReadOnly,
					});
						} catch (error) {
							releaseReadOnly();
							console.warn('插入表情失败，已恢复输入框',error);
						}
				},10);
			// #endif
		},
		tabSelect(e) {
			this.TabCur = e.currentTarget.dataset.id;
			this.emojiName = e.currentTarget.dataset.name;
			this.scrollLeft = (e.currentTarget.dataset.id - 1) * 60;
			this.currentEmojiList=this.emojiList[this.TabCur]['children'];
		},
		showAppBox(val){
			if(this.appBox==val){
				this.appBox=0;
				this.InputBottom=0;
			}else{
				this.appBox=val;
				this.InputBottom=this.boxHeight;
				this.recShow  = false;
			}
		},
		// 展示录音界面
		showRec : function(){
			this.InputBottom=0;
			this.appBox=0;
			this.composingText = false;
				if(this.recShow){
					// 原生 editor 经 display:none 后可能无法再次获得焦点，重新挂载并恢复草稿。
					this.releaseEditorLock();
					this.shouldFocusEditor=true;
					this.recShow=false;
					return;
				}
				// #ifdef H5
				const element = this.getH5Editor();
				const quill = element && window.Quill?.find(element.parentElement);
				this.voiceDraftCaret = quill ? (quill.getSelection()?.index ?? quill.getLength() - 1) : null;
				// #endif
				this.shouldFocusEditor=false;
				this.releaseEditorLock();
				this.recShow=true;
				this.isFocus=false;
				this.editorCtx=null;
				this.edit=null;
		},
		// 发送录音
		sendVoiceMsg: function(){
			if (this.tmpVoice == '') {
				uni.showToast({ title: "录制已取消", icon: "none" });
				return;
			}
			let res={
				localUrl:this.tmpVoice,
				duration:this.recLength
			}
			this.handlerSuccess(res);
			this.tmpVoice  = '';
			this.recLength = 0;
		},
		setDraftHtml(html) {
			const value = !html || html === '<p><br></p>' ? '' : html;
			if (value === this.inputMsg) return;
			this.inputMsg = value;
			this.draftRevision++;
			// #ifdef H5
			saveChatDraft(this.draftStorageKey, value);
			// #endif
		},
		editDraft(html) {
			this.setDraftHtml(html);
			this.editorCtx?.setContents({ html: this.inputMsg });
			this.activateEditor();
		},
		readEditorContents(editor) {
			return new Promise((resolve) => {
				const timer = setTimeout(() => resolve(null), 1200);
				const finish = (contents) => {
					clearTimeout(timer);
					resolve(contents);
				};
				try {
					editor.getContents({ success: finish, fail: () => finish(null) });
				} catch {
					finish(null);
				}
			});
		},
		async sendTextMsg() {
			if (this.sendingText || this.composingText) return;
			const editor = this.editorCtx;
			if (!editor || typeof editor.getContents !== 'function') return;
			this.sendingText = true;
			try {
				const revision = this.draftRevision;
				const contents = await this.readEditorContents(editor);
				if (!this.composerActive || this.editorCtx !== editor || this.draftRevision !== revision) return;
				if (!contents) {
					uni.showToast({ title: '暂时无法读取输入内容，请重试', icon: 'none' });
					return;
				}
				if (!contents.html || contents.html === '<p><br></p>') return;
				this.setDraftHtml(contents.html);
				const quote = this.quote;
				const draftRevision = this.draftRevision;
				const draftKey = this.draftStorageKey;
				const previous = this.pendingText;
				const at = (contents.delta?.ops || []).map(op => Number.parseInt(op.attributes?.link, 10)).filter(id => id > 0);
				const message = {
					...this.msgItem(),
					content: contents.html,
					extends: quote,
					at: [...new Set(at)]
				};
				if (quote?.msg_id) message.pid = quote.msg_id;
				if (previous?.draftRevision === draftRevision && previous.quote === quote) message.id = previous.id;
				this.pendingText = { id: message.id, draftRevision, quote };
				if (!await this.submitText(message)) return;
				this.pendingText = null;
				if (!this.composerActive || this.composingText || this.draftStorageKey !== draftKey ||
					this.draftRevision !== draftRevision || this.quote !== quote) return;
				this.setDraftHtml('');
				this.closeQuote();
				this.editorCtx?.clear();
			} catch {
				uni.showToast({ title: '发送失败，内容已保留', icon: 'none' });
			} finally {
				this.sendingText = false;
			}
		},
		uploadEmoji(){
			uni.navigateTo({
			  url: '/pages/message/emoji'
			})
			return;
		},
		// 选择图片
		chooseImg(){
			let message={
				type:'image',
				status:'going'
			};
			uni.chooseImage({
				count      : 9,
				sizeType   : ['compressed'],
				sourceType : ['album', 'camera'],
				success    : (res)=>{
					const tempFiles = res.tempFiles;
					tempFiles.forEach((item) => {
					    message.content=item.path;
					    message.fileName=item.name;
					    message.fileSize=item.size;
						this.$emit('send',Object.assign(this.msgItem(), message),item.path);
				    })
					
				}
			});
		},
		// 选择视频
		chooseVideo: function () {
			let message={
				type:'video',
				status:'going'
			};
			uni.chooseVideo({
				sourceType: ['camera', 'album'],
				success: async (res) => {
					if(res.duration>60){
						return uni.showToast({
							title: '视频长度不能超过60秒',
							icon:'error'
						})
					}
					const tempFilePaths = res.tempFilePath;
					let poster='';
					try {
						uni.showLoading({ title: '正在生成封面', mask: true });
						poster=await createAndUploadVideoPoster(res);
					} catch (error) {
						console.warn('[IMGO] 视频封面生成失败，改用视频首帧', error);
					} finally {
						uni.hideLoading();
					}
					let arr={
						duration:res.duration,
						width:res.width,
						height:res.height,
						poster
					};
					message.fileName=res.name;
					message.fileSize=res.size;
					message.extends=arr;
					message.content=tempFilePaths;
					this.$emit('send',Object.assign(this.msgItem(), message),tempFilePaths);
				}
			});
		},
		// 选择文件
		chooseFile:function(){
			let self=this;
			// #ifdef H5
				uni.chooseFile({
				    count: 5, //默认100
				    success: function (res) {
						self.appendFile(res);
				    }
				});
			// #endif
			// #ifdef MP
				wx.chooseMessageFile({
				    count: 5, //默认100
					success: function (res) {
						self.appendFile(res);
					}
				});
			// #endif
			
			// #ifdef APP-PLUS
				const lemonjkFileSelect = uni.requireNativePlugin('lemonjk-FileSelect');
				lemonjkFileSelect.showPicker({
				    pathScope: "/Download",  // 各属性配置见下方【showPicker可配置参数说明】
				    mimeType: "*/*",
				    utisType:"public.data",
				    multi:'yes',
				    }, result => {
				    // 未授权文件读取权限,可以提示用户未打开读取文件权限（仅安卓）
				    if(result.code==1001){
				        uni.showModal({
				            title:"需要文件访问权限",
				            content:"您还未授权本应用读取文件。为保证您可以正常上传文件，请在权限设置页面打开文件访问权限（不同手机厂商表述可能略有差异）请根据自己手机品牌设置",
				            confirmText:"去授权",
				            cancelText:"算了",
				            success(e) {
				                if(e.confirm){
				                    // 跳转到应用设置页
				                    lemonjkFileSelect.gotoSetting();        
				                }
				            }
				        })
				    }
					let type='file';
					let imageExts=['jpg','jpeg','png','bmp','gif'];
					let videoExts=['mp4','3gp','avi','m2v','mkv','mov'];
					result.files.forEach((item)=>{
						if(imageExts.includes(item.fileExtension)){
							type='image';
						}else if(videoExts.includes(item.fileExtension)){
							type='video';
						}else{
							type='file';
						}
						let filePath='file://'+item.filePath;
						const message={
							type:type,
							status:'going',
							fileName:item.FileName,
							fileSize:item.fileSize,
							content:filePath
						};
						this.$emit('send',Object.assign(this.msgItem(), message),filePath);
					})
				})
			// #endif
			
		},
		// 写入文件
		appendFile(res){
			const tempFiles=res.tempFiles;
			tempFiles.forEach((item) => {
				let path=item.path;
				// #ifdef APP-PLUS
					path='file://'+ item.path;
				// #endif
				let message={
					type:'file',
					status:'going',
					fileName:item.name,
					fileSize:item.size,
					content:path
				};
				// #ifdef H5
				let type=item.type;
				if(type.indexOf("image/")!=-1){
					message.type="image";
				}
				if(type.indexOf("video/")!=-1){
					message.type="video";
				}
				// #endif
				this.$emit('send',Object.assign(this.msgItem(), message),path);
			})
			
		},
		startSelectedCall(selection) {
			this.calling(selection.type, selection.videoMode, selection.video)
		},
		calling(is_video, videoMode = '', video = null){
			// #ifdef MP
				return uni.showToast({
					title:'小程序暂不支持',
					icon:'none'
				})
			// #endif
			if(!parseInt(this.globalConfig.chatInfo.webrtc)){
				return uni.showToast({
					title:'未开启音视频通话',
					icon:'none'
				})
			}
			if(!parseInt(this.globalConfig.chatInfo.simpleChat)){
				return uni.showToast({
					title:'系统已关闭私聊',
					icon:'none'
				})
			}
			if(msgStore.webrtcLock){
				return uni.showToast({
					title:'其他终端正在通话中',
					icon:'none'
				})
			}
			if (is_video && !videoMode && this.canUsePreparedVideo) {
				this.appBox = 0
				this.InputBottom = 0
				this.modelName = 'callMode'
				return
			}
			this.modelName = ''
			let msg_id=this.$util.getUuid();
			const mode = is_video ? (videoMode || 'live') : ''
			const videoFileId = Number(video && video.file_id || 0)
			const videoUrl = video ? normalizeMediaUrl(video.url || '') : ''
			uni.navigateTo({
			  url: '/pages/message/call?msg_id='+msg_id+'&type='+is_video+'&status=1&id='+this.contact.id+'&name='+encodeURIComponent(this.contact.displayName || '')+'&avatar='+encodeURIComponent(this.contact.avatar || '')+'&token='+encodeURIComponent(uni.getStorageSync('authToken') || '')+'&video_mode='+mode+'&video_file_id='+videoFileId+'&video_url='+encodeURIComponent(videoUrl)
			})
			
		},
		changeMsgText(e){
			// 只有设置过@后才回去检查@时间
			if(this.isAt && this.edit){
				this.edit.eventLink(e.detail);
				if(this.edit.isSetContents){
					setTimeout(()=>{
						this.getFocus()
					},200);
				}
			}
			this.setDraftHtml(e.detail.html);
		},
		preserveDraftDuringImageUpdate(updateImage){
			const draft = this.inputMsg;
			const editor = this.editorCtx;
			updateImage();
			// #ifdef H5
			if (!draft || !editor || typeof editor.setContents !== 'function') return;
			this.$nextTick(() => {
				if (this.recShow || this.editorCtx !== editor || (this.inputMsg && this.inputMsg !== draft)) return;
				const editable = this.$el?.querySelector('.ql-editor');
				if (!editable || !editable.classList.contains('ql-blank')) return;
				this.inputMsg = draft;
				editor.setContents({ html: draft });
			});
			// #endif
		},
		onEditorReady() {
			// #ifdef MP-BAIDU
			this.editorCtx = requireDynamicLib('editorLib').createEditorContext('editor');
			// #endif

			// #ifdef APP-PLUS || MP-WEIXIN || H5
			const query = uni.createSelectorQuery().in(this);
			query.select('#editor').context((res) => {
					if(!res || !res.context){
						this.releaseEditorLock();
						return;
					}
					this.edit = new Edit({context: res.context,maxCount: 300});
					this.editorCtx = res.context;
					this.releaseEditorLock();
					const finishReady=()=>{
						if(this.shouldFocusEditor){
							this.shouldFocusEditor=false;
							setTimeout(()=>this.focusEditorDom(),30);
						}
					};
					if(this.inputMsg && typeof this.editorCtx.setContents === 'function'){
						let finished=false;
						const finishOnce=()=>{
							if(finished){return;}
							finished=true;
							finishReady();
						};
						try {
							this.editorCtx.setContents({html:this.inputMsg,success:finishOnce,fail:finishOnce,complete:finishOnce});
							setTimeout(finishOnce,300);
						} catch (error) {
							finishOnce();
						}
					}else{
						finishReady();
					}
			}).exec(() => this.$emit('layout-change'))
			// #endif
		},
		InputFocus(e) {
				this.releaseEditorLock();
			this.isFocus=true;
			if(this.appBox>0){
				// 关闭表情盒子和更多盒子
				this.appBox=0;
			}
			this.InputBottom = 0;
			this.getInputTop();
		},
		getInputTop(){
			const query=this.$util.getQuery();
			setTimeout(()=>{
				query.select('#editor').boundingClientRect();
				query.exec(data =>{
					if(this.boardHeight>0){
					//如果editord的top,还没屏幕减去键盘高度大，说明editor还在下面，给InputBottom增加一个键盘高度
						if((this.mainHeight-this.boardHeight)>data[0].top){
							this.InputBottom = 0;
						}else{
							this.InputBottom =this.boardHeight;
						}
					}
				})
			},10)
		},
		InputBlur() {
			this.composingText = false;
			this.isFocus = false;
			if (!this.appBox) {
				this.InputBottom = 0;
			}
		},
		// 开始录音
		startRecorder() {
			console.log('录音开始...')
			// #ifdef H5
			this.$refs.recorderRef.start()
			// #endif
			
			// #ifndef H5
			this.recorderManager.start({duration:60000, format:'mp3' });
			this.recLength  = 0;
			this.recTimer   = setInterval(()=>{this.recLength++;}, 1000);
			// #endif
			
			this.isUseRecorder = true
		},
		// 结束录音
		endRecorder() {
			console.log('录音结束')
			// #ifdef H5
			this.$refs.recorderRef.stop()
			// #endif
			
			// #ifndef H5
			this.recorderManager.stop();
			clearInterval(this.recTimer);
			// #endif
			
			this.isUseRecorder = false
		},
		//中断录音
		cancelRecorder(){
			this.endRecorder();
			this.isCancel=true;
		},
		// 移除录音按钮
		moveRecorder(e){
			let touch=e.touches[0];
			if(touch.clientY<this.mainHeight-80){
				this.isCancel=true;
			}else{
				this.isCancel=false;
			}
		},
		handlerSuccess(res) {
			this.checkRecorder(res.duration);
			if(this.isCancel){
				this.isCancel=false;
				return console.log('录音已取消');
			}
			let message={
				type:'voice',
				content:res.localUrl,
				fileName:this.$util.getUuid()+'.mp3',
				extends:{
					duration: res.duration
				}
			}
			this.$emit('send',Object.assign(this.msgItem(), message));
		},
		// 检测录音是否合格
		checkRecorder(duration){
			if(duration<1 || isNaN(duration) || !duration){
				this.recLength  = 0;
				this.tmpVoice  = '';
				this.recing  = false;
				this.isCancel=true;
				return uni.showToast({
					title: '录音时间太短',
					icon: 'error'
				})
			}
		},
		handlerError(code) {
			switch (code) {
				case '201':
					uni.showModal({
						content: '麦克风权限被拒绝，请刷新页面后授权麦克风权限。'
					})
					break
				default:
					console.log('录音功能受限，请知晓！')
					break
			}
		},
		closeQuote(){
			this.quote='';
		},
		// 引用消息
		quoteMessage(quote){
			this.quote=quote;
			// 如果是群聊.需要@人员
			if(this.contact.is_group==1 && quote.user_id!=this.userInfo.user_id){
				this.setAtList({
					user_id:quote.user_id,
					realname:quote.realname,
				})
			}
		},
		getEmojiList(){
			this.$api.emojiApi.emojiList({}).then(async (res)=>{
				if(res.code==0){
					const { mapAuthDisplayField } = await import('@/utils/avatar.js')
					await mapAuthDisplayField(res.data, 'src', 'displaySrc')
					emoji[1]['children']=res.data;
					if(this.TabCur==1){
						this.currentEmojiList=res.data;
					}
				}
				this.emojiList=emoji;
			})
			
		}
	}
}
</script>
<style lang="scss" scoped>
.im-footer{padding:0; width:100%; position:fixed; left:0; bottom:0;min-height:100rpx;display:flex; flex-wrap:nowrap; overflow:hidden; box-shadow:1px 1px 6px #999999; align-items:flex-end;z-index:1100}
.im-footer .items{width:auto; line-height:88rpx; flex-shrink:0; font-size:28rpx; color:#2B2E3D;}
.im-menus{width:80rpx; height:80rpx; flex-shrink:0; line-height:80rpx; text-align:center;}
.im-input{padding:14rpx 14rpx; border-radius:10rpx;margin:0 8rpx !important;height:auto;min-height:44rpx;max-height: 300rpx;font-size: 28rpx;}
.im-msgarea{padding:12rpx 10rpx 12rpx 0;}
.im-record{width:100%; position:fixed; left:0; bottom:0; background:#FFFFFF; padding:30px 0; padding-bottom:100rpx; z-index:11; box-shadow:1px 1px 6px #999999;}
.im-record-close{width:100rpx; height:100rpx; position:absolute; top:0px; right:0px; z-index:100; text-align:center; line-height:100rpx; color:#888888; font-size:38rpx !important;}
.im-record-txt{text-align:center; font-size:26rpx; line-height:30px; padding-bottom:10px; color:#CCCCCC;}
.im-record-btn{width:60px; height:60px; margin:0 auto; border:5px solid #F1F2F3; border-radius:100%; background:#00B26A;}
.im-recording{background:#FF0000; animation:fade linear 2s infinite;}
@keyframes fade{from{opacity:0.1;} 50%{opacity:1;} to{opacity:0.1;}}
.im-record-txt text{color:#00B26A; padding:0 12px;}
.im-send-voice{margin-top:12px; font-size:28rpx; color:#00BA62; text-align:center;}
.im-send-voice text{margin:0 15px; color:#00BA62;}
.toolBox {
	height:72rpx;
	margin-bottom:3rpx;
	.recorder{
	display: flex;
	align-items: center;
	justify-content: center;
	background-color: #fff;
	padding: 14rpx;
	border-radius: 10rpx;
	font-size: 28rpx;
	box-shadow: 2rpx 2rpx 6rpx rgba(0, 0, 0, 0.2);
	position: relative;
	margin: 0 6rpx !important;
	height:100%;
	&.active {
		background-color: #67C23A;;
		color:#fff;
	}
}
}
.voice-model{
	width:240rpx;
	height:180rpx;
	position: fixed;
	top: 50%;
	z-index: 2;
	transform: translate(-50%, -50%);
	left: 50%;
	padding: 0 4rpx 0 6rpx;
	background-color: #363636b3;
}
.im-emoji-box{
	position:fixed;bottom:0;width:100%;background-color: #F1F2F3;z-index:3;
	.im-emoji-header{
		height:90rpx;
	}
	.im-emoji-body{
		height:100%;padding-bottom: 100rpx;
		.im-emoji-item{
			padding:22rpx;
		}
	}
}
.im-app-box{
	position:fixed;bottom:0;width:100%;background-color: #F1F2F3;z-index:3;
	.im-app-item{
		width:160rpx;height:160rpx;
		.im-app-item-icon{
			padding:20rpx 25rpx;
		}
	}
}

.message-quote{
	padding:8rpx;
	font-size:24rpx;
	margin:16rpx -10rpx 0 10rpx;
	background-color: #e3e3e3;
	.text-overflow{
		overflow: hidden !important;
		text-overflow: ellipsis;
		white-space: nowrap !important;
		width:380rpx;
	}
}
.voice-icon{
  animation: twinkle 0.5s infinite alternate;
}
@keyframes twinkle {
      0%{
          opacity:0.9;
      }
      100%{
          opacity:0.3;
      }
}

.upload-emoji{
	width:90rpx;
	height:90rpx;
	border:dashed 1px #999;
	font-size:50rpx;
	text-align: center;
	border-radius: 6rpx;
}
</style>
<style>
	.im-input /deep/ .ql-editor{
		max-height:300rpx;
		line-height: 1.5;
		font-size: 30rpx !important;
		word-break: break-all;
		word-wrap: break-word;
		padding-left: 3px;
	}

	
	.im-input /deep/ .ql-editor p img{
		vertical-align: text-top;
	}
</style>
