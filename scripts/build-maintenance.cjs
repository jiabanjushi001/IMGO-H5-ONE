// Reproducible adapter for the supplied Vue 2 webpack distribution.
// Preserve all original routes and notice-management components.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const write = (p, v) => fs.writeFileSync(path.join(root, p), v);
const panel = read('frontend/maintenance-panel.js').replace('export default', 'const ImgoMaintenancePanel =');
const chunk = 'public/assets/js/585.dea7864f.js';
let text = read(chunk);
const begin = '/* IMGO_MAINTENANCE_BEGIN */', end = '/* IMGO_MAINTENANCE_END */';
if (text.includes(begin)) text = text.slice(0, text.indexOf(begin) - 1) + text.slice(text.indexOf(end) + end.length);
text = text.replace(/d=r\.exports;*(?=},5080:)/, 'd=r.exports');
// Notice rows keep their editor click target; deletion is a separate button.
const noticeTime = 'a("div",{staticClass:"c-999"},[t._v(t._s(s.create_time))])';
const noticeActions = 'a("div",{staticClass:"imgo-notice-actions"},[a("span",{staticClass:"c-999"},[t._v(t._s(s.create_time))]),a("el-button",{attrs:{type:"text",size:"small"},staticClass:"imgo-notice-delete",on:{click:function(e){e.stopPropagation();return t.imgoDeleteNotice(s)}}},[t._v("删除")])],1)';
if (!text.includes(noticeActions)) {
 if (!text.includes(noticeTime)) throw Error('Notice row changed; review delete adapter');
 text = text.replace(noticeTime, noticeActions);
}
const anchor = 'd=r.exports';
if (!text.includes(anchor)) throw Error('Management chunk changed; review adapter before rebuilding');
const overview = read('frontend/overview-chart.js') + '\n' + read('frontend/overview-panel.js');
const bankPanel = read('frontend/bank-panel.js');
const identityPanel = read('frontend/identity-panel.js');
const financeOrders = read('frontend/finance-orders.js');
const rolePanel = read('frontend/role-panel.js');
const auditPanel = read('frontend/audit-panel.js');

// The management group picker must send the selected group id so existing
// members are excluded while an agent adds people from their own team.
let managementGroups = read('public/assets/js/173.9e08cf23.js');
const managementGroupPlainMemberName = 'e("span",{staticClass:"member-name"},[t._v(t._s(s.userInfo.displayName))])';
const managementGroupAccountMemberName = 'e("span",{staticClass:"member-name"},[t._v(t._s(s.userInfo.displayName)+(s.userInfo.account?"（"+t._s(s.userInfo.account)+"）":""))])';
if (!managementGroups.includes(managementGroupAccountMemberName)) {
 if (!managementGroups.includes(managementGroupPlainMemberName)) throw Error('Management group member name anchor changed');
 managementGroups = managementGroups.replace(managementGroupPlainMemberName, managementGroupAccountMemberName);
}
const managementGroupMemberTitle = 'e("div",[t._v("群成员")])';
const managementGroupMemberSearch = 'e("div",{staticClass:"imgo-group-member-heading"},[e("span",[t._v("群成员")]),0!=t.active?e("el-input",{staticStyle:{width:"220px"},attrs:{size:"small",clearable:"",placeholder:"搜索昵称或账号","prefix-icon":"el-icon-search"},on:{input:t.searchGroupMembers},model:{value:t.memberKeywords,callback:function(e){t.memberKeywords=e},expression:"memberKeywords"}}):t._e()],1)';
if (!managementGroups.includes(managementGroupMemberSearch)) {
 if (!managementGroups.includes(managementGroupMemberTitle)) throw Error('Management group member title anchor changed');
 managementGroups = managementGroups.replace(managementGroupMemberTitle, managementGroupMemberSearch);
}
const managementGroupData = 'members:[]}},mounted(){this.getGroupList()}';
const managementGroupSearchData = 'members:[],memberKeywords:"",memberSearchTimer:null}},mounted(){this.getGroupList()}';
if (!managementGroups.includes(managementGroupSearchData)) {
 if (!managementGroups.includes(managementGroupData)) throw Error('Management group search data anchor changed');
 managementGroups = managementGroups.replace(managementGroupData, managementGroupSearchData);
}
const managementGroupOpen = 'openGroup(t){this.active=t.group_id,t.id="group-"+t.group_id,t.is_group=1,this.currentChat=t,this.getGroupUser(t.group_id)}';
const managementGroupSearchOpen = 'openGroup(t){this.active=t.group_id,this.memberKeywords="",t.id="group-"+t.group_id,t.is_group=1,this.currentChat=t,this.getGroupUser(t.group_id)}';
if (!managementGroups.includes(managementGroupSearchOpen)) {
 if (!managementGroups.includes(managementGroupOpen)) throw Error('Management group open anchor changed');
 managementGroups = managementGroups.replace(managementGroupOpen, managementGroupSearchOpen);
}
const managementGroupGetUsers = 'getGroupUser(t){this.$api.imApi.groupUserListAPI({group_id:"group-"+t}).then((t=>{0==t.code&&(this.members=t.data)}))}';
const managementGroupSearchUsers = 'getGroupUser(t){this.$api.imApi.groupUserListAPI({group_id:"group-"+t,keywords:this.memberKeywords}).then((t=>{0==t.code&&(this.members=t.data)}))},searchGroupMembers(){clearTimeout(this.memberSearchTimer),this.memberSearchTimer=setTimeout((()=>{this.active&&this.getGroupUser(this.active)}),250)}';
if (!managementGroups.includes(managementGroupSearchUsers)) {
 if (!managementGroups.includes(managementGroupGetUsers)) throw Error('Management group member request anchor changed');
 managementGroups = managementGroups.replace(managementGroupGetUsers, managementGroupSearchUsers);
}
const managementGroupOwner = 'e("p",{staticClass:"chat-message c-999"},[t._v(" 创建人："+t._s(s.owner_id_info.realname))])';
const managementGroupNumber = 'e("p",{staticClass:"chat-message c-999"},[t._v("群号："+t._s(s.group_id)+" · 创建人："+t._s(s.owner_id_info.realname))])';
if (!managementGroups.includes(managementGroupNumber)) {
 if (!managementGroups.includes(managementGroupOwner)) throw Error('Management group list metadata anchor changed');
 managementGroups = managementGroups.replace(managementGroupOwner, managementGroupNumber);
}
const managementGroupNumberSwitch = 'e("div",{staticClass:"imgo-group-number-join",on:{click:function(t){t.stopPropagation()}}},[e("div",{staticClass:"imgo-group-number-join-copy"},[e("span",[t._v("群号加入")]),e("small",[t._v("输入群号即可加入私有群")])]),e("el-switch",{attrs:{value:1==s.number_join,disabled:!s.can_set_number_join},on:{change:function(e){return t.setNumberJoin(s,e)}}})],1)';
if (!managementGroups.includes(managementGroupNumberSwitch)) {
 if (!managementGroups.includes(managementGroupNumber)) throw Error('Management group number switch anchor changed');
 managementGroups = managementGroups.replace(managementGroupNumber, managementGroupNumber + ',' + managementGroupNumberSwitch);
}
const managementGroupDialog = 'attrs:{visible:t.createChatBox,title:t.dialogTitle,isAdd:t.isAdd,userIds:t.userIds}';
const scopedManagementGroupDialog = 'attrs:{visible:t.createChatBox,title:t.dialogTitle,isAdd:t.isAdd,userIds:t.userIds,groupId:t.active}';
if (!managementGroups.includes(scopedManagementGroupDialog)) {
 if (!managementGroups.includes(managementGroupDialog)) throw Error('Management group picker anchor changed');
 managementGroups = managementGroups.replace(managementGroupDialog, scopedManagementGroupDialog);
}
const addGroupMemberButton = 'e("el-button",{attrs:{plain:"",round:""},on:{click:t.openAddUser}},[t._v("添加成员")])';
const broadcastGroupButton = 'e("el-button",{attrs:{type:"primary",plain:"",round:""},on:{click:t.openBroadcast}},[t._v("群发")])';
if (!managementGroups.includes(broadcastGroupButton)) {
 if (!managementGroups.includes(addGroupMemberButton)) throw Error('Management group member button changed');
 managementGroups = managementGroups.replace(addGroupMemberButton, broadcastGroupButton+','+addGroupMemberButton);
}
// Group monitoring is an administrative view. Without this prop ChatRecord
// calls the ordinary member history endpoint, which rejects administrators who
// are not members of the selected group (including the system super admin).
const ordinaryGroupMonitor = 'e("ChatRecord",{key:t.componentKey,attrs:{contact:t.currentChat}})';
const managedGroupMonitor = 'e("ChatRecord",{key:t.componentKey,attrs:{contact:t.currentChat,manage:!0}})';
if (!managementGroups.includes(managedGroupMonitor)) {
 if (!managementGroups.includes(ordinaryGroupMonitor)) throw Error('Management group monitor anchor changed');
 managementGroups = managementGroups.replace(ordinaryGroupMonitor, managedGroupMonitor);
}
const groupDialogAnchor = 'e("Group",{attrs:{visible:t.createChatBox,title:t.dialogTitle,isAdd:t.isAdd,userIds:t.userIds,groupId:t.active}';
const broadcastDialog = 'e("el-dialog",{attrs:{title:"群发消息",visible:t.broadcastVisible,width:"520px","append-to-body":"","close-on-click-modal":!1},on:{"update:visible":function(e){t.broadcastVisible=e}}},[e("div",{staticClass:"imgo-broadcast-hint"},[t._v("由导师设置的客服向当前群成员发送私聊；超级管理员会按成员所属导师分别发送。")]),e("el-input",{attrs:{type:"textarea",rows:6,maxlength:2048,"show-word-limit":"",placeholder:"请输入群发内容"},model:{value:t.broadcastContent,callback:function(e){t.broadcastContent=e},expression:"broadcastContent"}}),e("span",{attrs:{slot:"footer"},slot:"footer"},[e("el-button",{attrs:{disabled:t.broadcastSending},on:{click:t.closeBroadcast}},[t._v("取消")]),e("el-button",{attrs:{type:"primary",loading:t.broadcastSending},on:{click:t.submitBroadcast}},[t._v("确认群发")])],1)],1),';
if (!managementGroups.includes('staticClass:"imgo-broadcast-hint"')) {
 if (!managementGroups.includes(groupDialogAnchor)) throw Error('Management group dialog anchor changed');
 managementGroups = managementGroups.replace(groupDialogAnchor, broadcastDialog+groupDialogAnchor);
}
const groupBroadcastComponentAnchor = 'p=c,d=s(1001)';
if (!managementGroups.includes('/* IMGO_GROUP_BROADCAST_BEGIN */')) {
 if (!managementGroups.includes(groupBroadcastComponentAnchor)) throw Error('Management group component anchor changed');
 managementGroups = managementGroups.replace(groupBroadcastComponentAnchor, 'p=(function(component){/* IMGO_GROUP_BROADCAST_BEGIN */'+read('frontend/group-broadcast.js')+'/* IMGO_GROUP_BROADCAST_END */return component;})(c),d=s(1001)');
}
const managementGroupsHash = crypto.createHash('sha256').update(managementGroups).digest('hex').slice(0,12);
write(`public/assets/js/173.imgo${managementGroupsHash}.js`, managementGroups);
const extension = `;${begin}\n${read('frontend/notice-actions.js')};\n${panel};\n${overview};\n${bankPanel};\n${identityPanel};\n${financeOrders};\n${rolePanel};\n${auditPanel};\nconst LegacyManagement = d; d = { name: 'ImgoManagement', render(h) { const bank = this.$route.path === '/manage/bank', identity = this.$route.path === '/manage/identity', finance = this.$route.path.startsWith('/manage/finance/'), role = this.$route.path === '/manage/role', audit = this.$route.path === '/manage/audit', superAdmin=Number((this.$store.state.userInfo||{}).user_id)===1; return h('div', {class: 'imgo-management'}, [audit ? h(ImgoAuditPanel) : role ? h(ImgoRolePanel) : finance ? h(ImgoFinanceShell) : identity ? h(ImgoIdentityPanel) : bank ? h(ImgoBankPanel) : h(ImgoOverview, superAdmin?[h(LegacyManagement),h(ImgoMaintenancePanel)]:[])]); } };\n${end}`;
text = text.replace(anchor, anchor + extension);
write(chunk, text);
let app = read('public/assets/js/app.85372e4e.js');
const jsonResponse = 'Si.interceptors.response.use((t=>{const e=t.data;';
const mediaResponse = jsonResponse + 'if(e&&e.code===0)window.imgoMedia.applyResponse(e.data,t.config.url);';
if (!app.includes(mediaResponse)) {
 if (!app.includes(jsonResponse)) throw Error('JSON response anchor changed');
 app = app.replace(jsonResponse, mediaResponse);
}

// Apply lazy loading before Vue assigns src. Only sidebar avatars opt in;
// avatars in the open conversation and the account menu load normally.
const sidebarAvatarPatches = [
 ['staticStyle:{width:"40px",height:"40px","line-height":"40px","font-size":"20px"}},[e("img",{attrs:{src:i.avatar}})]),i.is_online',
  'staticStyle:{width:"40px",height:"40px","line-height":"40px","font-size":"20px"}},[e("img",{attrs:{loading:"lazy",decoding:"async",src:i.avatar}})]),i.is_online'],
 ['props:{src:String,icon:{type:String,default:"lemon-icon-people"}',
  'props:{src:String,lazy:Boolean,icon:{type:String,default:"lemon-icon-people"}'],
 ['e("img",{attrs:{src:this.src},on:{load:this._handleLoad}})',
  'e("img",{attrs:{loading:this.lazy?"lazy":void 0,decoding:this.lazy?"async":void 0,src:this.src},on:{load:this._handleLoad}})'],
 ['t("lemon-avatar",{attrs:{size:40,src:e.avatar}})',
  't("lemon-avatar",{attrs:{size:40,lazy:!0,src:e.avatar}})']
];
for (const [original, updated] of sidebarAvatarPatches) {
 const thumbnail = updated.replace('src:i.avatar', 'src:imgoMedia.thumbnail(i.avatar,"avatar")').replace('src:e.avatar', 'src:imgoMedia.thumbnail(e.avatar,"avatar")');
 if (app.includes(updated) || app.includes(thumbnail) || app.includes(thumbnail.replace('imgoMedia.thumbnail', 'window.imgoMedia.thumbnail'))) continue;
 if (!app.includes(original)) throw Error('Sidebar avatar render anchor changed: ' + original);
 app = app.replace(original, updated);
}
const imageDisplayPatches = [
 ['loading:"lazy",decoding:"async",src:i.avatar', 'loading:"lazy",decoding:"async",src:imgoMedia.thumbnail(i.avatar,"avatar")'],
 ['size:40,lazy:!0,src:e.avatar', 'size:40,lazy:!0,src:imgoMedia.thumbnail(e.avatar,"avatar")'],
 ['size:36,shape:"square",src:s.avatar', 'size:36,shape:"square",src:imgoMedia.thumbnail(s.avatar,"avatar")'],
 ['class:"lemon-menu__avatar",attrs:{src:this.user.avatar}', 'class:"lemon-menu__avatar",attrs:{src:imgoMedia.thumbnail(this.user.avatar,"avatar")}'],
 ['attrs:{src:n.avatar,size:90}', 'attrs:{src:imgoMedia.thumbnail(n.avatar,"avatar"),size:90}'],
 ['e("img",{attrs:{src:i.avatar,alt:"avatar"}})', 'e("img",{attrs:{src:imgoMedia.thumbnail(i.avatar,"avatar"),alt:"avatar"}})'],
 ['return t("img",{attrs:{src:e.content}})', 'return t("img",{attrs:{decoding:"async",src:imgoMedia.thumbnail(e.content,"chat")}})']
];
for (const [original, updated] of imageDisplayPatches) {
 const global = updated.replace('imgoMedia.thumbnail', 'window.imgoMedia.thumbnail');
 if (app.includes(global)) continue;
 if (app.includes(updated)) app = app.replace(updated, global);
 else if (app.includes(original)) app = app.replace(original, global);
 else throw Error('Media display anchor changed: ' + original);
}
// The editor builds hidden @member lists as soon as group data arrives.
// Set loading before src so those detached/hidden images don't start requests.
const groupAvatarViews = [
 ['e("el-avatar",{attrs:{size:20,src:i.userInfo.avatar}})',
  'e("lemon-avatar",{attrs:{size:20,circle:!0,lazy:!0,src:window.imgoMedia.thumbnail(i.userInfo.avatar,"avatar")}})'],
 ['const t=new Image;t.alt="";const s=this.base64Images[e.id];s?t.src=s:(t.src=String(e.avatar),t.setAttribute("crossOrigin","Anonymous"),t.onload=()=>{const i=document.createElement("canvas");i.width=48,i.height=48;const s=i.getContext("2d");s&&(s.drawImage(t,0,0,i.width,i.height),this.base64Images[e.id]=i.toDataURL("image/png",1))}),i.appendChild(t)',
  'const t=new Image;t.alt="",t.loading="lazy",t.decoding="async",t.src=window.imgoMedia.thumbnail(String(e.avatar),"avatar"),i.appendChild(t)']
];
for (const [original, updated] of groupAvatarViews) {
 if (app.includes(updated)) continue;
 if (!app.includes(original)) throw Error('Group member avatar anchor changed: ' + original);
 app = app.replace(original, updated);
}
app = app.replace('n(this,"base64Images",{}),', '').replace('e||(this.base64Images={}),this.needDialog', 'this.needDialog');
// Mount the file browser once it is first selected. Keeping it after that
// preserves its search, pagination and selected tab across menu changes.
const existingLibraryDownload = 'downloadFile(t){t.download&&(window.location=t.download)}';
const publicLibraryDownload = 'downloadFile(t){return window.imgoMedia.downloadPublic(t.download,t.name)}';
if (!app.includes(publicLibraryDownload)) {
 if (!app.includes(existingLibraryDownload)) throw Error('File library download anchor changed');
 app = app.replace(existingLibraryDownload, publicLibraryDownload);
}
const eagerFileMenu = 'for(var l in this.CacheMenuContainer.get())i.push(e("div",{class:s,directives:[{name:"show",value:this.activeSidebar==l&&!this.currentIsDefSidebar}]},[this.CacheMenuContainer.get(l)]));';
const deferredFileMenu = 'for(var l in this.CacheMenuContainer.get()){var fileMenuVisible=this.activeSidebar==l&&!this.currentIsDefSidebar;if("files"===l){if(!fileMenuVisible&&!this._imgoFilesOpened)continue;if(fileMenuVisible)this._imgoFilesOpened=!0}i.push(e("div",{key:"menu-"+l,class:s,directives:[{name:"show",value:fileMenuVisible}]},[this.CacheMenuContainer.get(l)]))}';
const eagerFileThumbnail = 'e("el-image",{staticClass:"img",attrs:{fit:"contain",src:i.extUrl}})';
const lazyFileThumbnail = 'e("el-image",{staticClass:"img",attrs:{fit:"contain",lazy:!0,src:window.imgoMedia.thumbnail(i.extUrl,"chat")}})';
for (const [original, updated] of [[eagerFileMenu, deferredFileMenu], [eagerFileThumbnail, lazyFileThumbnail]]) {
 if (app.includes(updated)) continue;
 if (!app.includes(original)) throw Error('File browser render anchor changed: ' + original);
 app = app.replace(original, updated);
}
const eagerHistoryVideo = 'e("video",{staticStyle:{"max-width":"300px"},attrs:{src:t.data.content,controls:""}})';
const lazyHistoryVideo = 'e(window.imgoChatHistoryVideo,{attrs:{message:t.data}})';
const chatVideoPoster = 'attrs:{src:e.extends.poster,fit:"cover"}';
const lazyChatVideoPoster = 'attrs:{src:window.imgoMedia.videoPoster(e.extends&&e.extends.poster,e.content),fit:"cover",lazy:!0}';
for (const [original, updated] of [[eagerHistoryVideo, lazyHistoryVideo], [chatVideoPoster, lazyChatVideoPoster]]) {
 if (app.includes(updated)) continue;
 if (!app.includes(original)) throw Error('Chat video render anchor changed: ' + original);
 app = app.replace(original, updated);
}
app = app.replace(/\/\* IMGO_ADMIN_DIRECT_UPLOAD_BEGIN \*\/[\s\S]*?\/\* IMGO_ADMIN_DIRECT_UPLOAD_END \*\//, '');
app = app.replace('uploadAvatar:t=>imgoAdminUpload(t,"uploadAvatar",()=>Ti({url:"common/upload/uploadAvatar",method:"post",data:t,headers:{"Content-Type":"multipart/form-data"}}))', 'uploadAvatar:t=>Ti({url:"common/upload/uploadAvatar",method:"post",data:t,headers:{"Content-Type":"multipart/form-data"}})');
app = app.replace('Rs.sendFileAPI=t=>imgoAdminUpload(t,"uploadFile",()=>Ti({url:"common/upload/uploadFile",method:"post",data:t,timeout:0,headers:{"Content-Type":"multipart/form-data"}}))', 'Rs.sendFileAPI=t=>Ti({url:"common/upload/uploadFile",method:"post",data:t,timeout:0,headers:{"Content-Type":"multipart/form-data"}})');
const directUploadAPIAnchor = /var Ti=Si;\s*const Ni=/;
if (!directUploadAPIAnchor.test(app)) throw Error('Admin direct upload API anchor changed');
app = app.replace(directUploadAPIAnchor, 'var Ti=Si;'+read('frontend/admin-direct-upload.js').replace('/* IMGO_ADMIN_DIRECT_UPLOAD_BEGIN */', '/* IMGO_ADMIN_DIRECT_UPLOAD_BEGIN */\n'+read('frontend/media-optimization.js')+'\nwindow.imgoMedia=imgoMedia;\n'+read('frontend/chat-history-video.js')+'\n')+'const Ni=');
const legacyAdminAvatarUpload = 'uploadAvatar:t=>Ti({url:"common/upload/uploadAvatar",method:"post",data:t,headers:{"Content-Type":"multipart/form-data"}})';
const directAdminAvatarUpload = 'uploadAvatar:t=>imgoAdminUpload(t,"uploadAvatar",()=>Ti({url:"common/upload/uploadAvatar",method:"post",data:t,headers:{"Content-Type":"multipart/form-data"}}))';
if (!app.includes(legacyAdminAvatarUpload)) throw Error('Admin avatar upload API anchor changed');
app = app.replace(legacyAdminAvatarUpload, directAdminAvatarUpload);
const accountLoginSave = ',window.ImgoAccountVault&&window.ImgoAccountVault.save({authToken:i.authToken,sessionId:i.sessionId,userInfo:i.userInfo})';
app = app.replaceAll(accountLoginSave, '');
const accountLoginAnchor = 't("SET_AUTH",i),t("SET_USERINFO",i.userInfo)';
if (!app.includes(accountLoginAnchor)) throw Error('Account vault login anchor changed');
app = app.replace(accountLoginAnchor, accountLoginAnchor + accountLoginSave);
const accountLogoutRemove = 'window.ImgoAccountVault&&window.ImgoAccountVault.removeCurrent(),';
app = app.replaceAll(accountLogoutRemove, '');
const accountLogoutAnchor = 'Mi.logoutAPI().then((()=>{o().rm("authToken")';
if (!app.includes(accountLogoutAnchor)) throw Error('Account vault logout anchor changed');
app = app.replace(accountLogoutAnchor, 'Mi.logoutAPI().then((()=>{' + accountLogoutRemove + 'o().rm("authToken")');
// Lemon IMUI stores address-book selection in a separate id but then reads the
// message-list id. When no recent chat is active it returns before emitting the
// selected group. Opening a contact is a chat action, so switch channels first.
const addressBookContactSwitch = 'this.activeSidebar==ke?this.currentContactIdSidebarContact=e:this.currentContactId=e,this.currentContactId';
const messageContactSwitch = 'this.activeSidebar==ke&&this.changeMenu(we),this.currentContactId=e,this.currentContactId';
if (!app.includes(messageContactSwitch)) {
 if (!app.includes(addressBookContactSwitch)) throw Error('Lemon IMUI contact switch changed');
 app = app.replace(addressBookContactSwitch, messageContactSwitch);
}
// LemonEditor creates exactly one mention picker for the current device. Its
// upstream initializer always customizes the desktop picker, which is absent
// on H5 and crashes while reading checkboxElm.querySelector().
const unsafeMentionDialogLabels = 't.chatArea.revisePCCheckDialogLabel({title:"选择要@的人",searchPlaceholder:"搜素人员名称",searchEmptyLabel:"没有匹配到任何结果",userTagTitle:"成员列表",checkAllLabel:"全选",confirmLabel:"确定",cancelLabel:"取消"})';
const responsiveMentionDialogLabels = 't.chatArea.checkboxElm?t.chatArea.revisePCCheckDialogLabel({title:"选择要@的人",searchPlaceholder:"搜素人员名称",searchEmptyLabel:"没有匹配到任何结果",userTagTitle:"成员列表",checkAllLabel:"全选",confirmLabel:"确定",cancelLabel:"取消"}):t.chatArea.dialogH5Elm&&t.chatArea.reviseH5DialogLabel({title:"选择要@的人",searchPlaceholder:"搜素人员名称",confirmLabel:"确定",cancelLabel:"收起"})';
if (!app.includes(responsiveMentionDialogLabels)) {
 if (!app.includes(unsafeMentionDialogLabels)) throw Error('LemonEditor mention-dialog initializer changed');
 app = app.replace(unsafeMentionDialogLabels, responsiveMentionDialogLabels);
}
// Quick replies belong to the chat composer, not the member broadcast dialog.
app = app.replace('saveQuickReplies:t=>Ti({url:"/manage/User/saveQuickReplies",method:"post",data:t}),quickReplies:t=>Ti({url:"/manage/User/quickReplies",method:"post",data:t}),', '');
if (!app.includes('broadcast:t=>Ti({url:"/manage/User/broadcast"')) {
 const userAPIAnchor = 'const Os={setInviteCode:';
 if (!app.includes(userAPIAnchor)) throw Error('Management user API anchor changed');
 app = app.replace(userAPIAnchor, 'const Os={broadcast:t=>Ti({url:"/manage/User/broadcast",method:"post",data:t}),setInviteCode:');
}
if (!app.includes('broadcastOptions:t=>Ti({url:"/manage/User/broadcastOptions"')) {
 const userAPIAnchor = 'const Os={broadcast:';
 if (!app.includes(userAPIAnchor)) throw Error('Management user broadcast API anchor changed');
 app = app.replace(userAPIAnchor, 'const Os={broadcastOptions:t=>Ti({url:"/manage/User/broadcastOptions",method:"post",data:t}),broadcast:');
}
if (!app.includes('broadcast:t=>Ti({url:"/manage/Group/broadcast"')) {
 const groupAPIAnchor = 'const Ps={getGroupList:';
 if (!app.includes(groupAPIAnchor)) throw Error('Management group API anchor changed');
 app = app.replace(groupAPIAnchor, 'const Ps={broadcast:t=>Ti({url:"/manage/Group/broadcast",method:"post",data:t}),getGroupList:');
}
if (!app.includes('setNumberJoin:t=>Ti({url:"/manage/Group/setNumberJoin"')) {
 const groupAPIAnchor = 'const Ps={broadcast:';
 if (!app.includes(groupAPIAnchor)) throw Error('Management group number-join API anchor changed');
 app = app.replace(groupAPIAnchor, 'const Ps={setNumberJoin:t=>Ti({url:"/manage/Group/setNumberJoin",method:"post",data:t}),broadcast:');
}
if (!/173:"(?:9e08cf23|imgo[a-f0-9]+)"/.test(app)) throw Error('Management group chunk hash map changed');
app = app.replace(/173:"(?:9e08cf23|imgo[a-f0-9]+)"/, `173:"imgo${managementGroupsHash}"`);
const groupPickerTarget = 'this.groupId&&2==this.isAdd&&(t.group_id=this.groupId)';
const scopedGroupPickerTarget = 'this.groupId&&(0==this.isAdd||2==this.isAdd)&&(t.group_id=this.groupId)';
if (!app.includes(scopedGroupPickerTarget)) {
 if (!app.includes(groupPickerTarget)) throw Error('Group picker target anchor changed');
 app = app.replace(groupPickerTarget, scopedGroupPickerTarget);
}
const ordinaryManageGuard = 'p.Message.error("您没有权限访问该页面"),i(!1),Fi().done()';
if (app.includes(ordinaryManageGuard)) {
 app = app.replace(ordinaryManageGuard, 'p.Message.error("您没有权限访问该页面"),i("/chat"),Fi().done()');
}
// Install invitation adapters before Vue normalizes the component options.
for (const [name, variable, source] of [
 ['CHAT', 'Ae', 'frontend/friend-realtime.js'],
 ['LIST', 've', 'frontend/friend-apply-realtime.js']
]) {
 const start = '/* IMGO_FRIEND_' + name + '_BEGIN */';
 const end = '/* IMGO_FRIEND_' + name + '_END */';
 const generated = '(function(component){' + start;
 if (app.includes(generated)) {
  const from = app.indexOf(generated), to = app.indexOf(end, from);
  if (to < 0) throw Error('Incomplete invitation adapter');
  app = app.slice(0, from) + variable + app.slice(to + end.length + ('})(' + variable + ')').length);
 }
 const anchor = name === 'CHAT' ? '_e=Ae,' : 'be=ve,';
 if (!app.includes(anchor)) throw Error('Invitation component anchor changed: ' + name);
 app = app.replace(anchor, anchor.split('=')[0] + '=(function(component){' + start + '\n' + read(source) + (name === 'CHAT' ? '\n' + read('frontend/chat-profile.js') + '\n' + read('frontend/chat-context-remark.js') + '\n' + read('frontend/chat-copy-image.js') + '\n' + read('frontend/group-avatar-chat.js') + '\n' + read('frontend/chat-quick-replies.js') + '\n' + read('frontend/chat-prepared-video.js') + '\n' + read('frontend/chat-rtc-reliability.js') + '\n' + read('frontend/chat-video-poster.js') + '\n' + read('frontend/chat-join-group.js') + '\n' + read('frontend/chat-account-switcher.js') + '\n' + read('frontend/contact-search.js') + '\n' + read('frontend/group-member-search.js') + '\n' + read('frontend/group-mute-chat.js') + '\n' + read('frontend/group-invite-permission.js') + '\n' + read('frontend/mobile-chat.js') + '\n' + read('frontend/media-auth-recovery.js') + '\n' + read('frontend/chat-message-state.js') + '\n' + read('frontend/socket-recovery.js') : '') +
  '\nreturn component;' + end + '})(' + variable + '),');
}
// Add a compact search field to the chat group-member panel and render only
// matching members. Normalize previous output first so repeated builds remain
// deterministic when starting from an already generated bundle.
const groupMemberSearchControl = 'e("div",{staticClass:"imgo-group-member-search"},[e("el-input",{attrs:{size:"small",clearable:"",placeholder:"搜索群成员昵称或账号","prefix-icon":"el-icon-search"},model:{value:t.imgoGroupMemberKeyword,callback:function(e){t.imgoGroupMemberKeyword=e},expression:"imgoGroupMemberKeyword"}})],1),';
const groupMemberHeading = 'e("div",{staticClass:"group-side-title"},[e("h4",[t._v("群成员")]),e("div",[1==i.role||2==i.role&&1==i.setting.manager_invite?e("span",{staticClass:"el-icon-circle-plus-outline f-18 cur-handle",on:{click:t.openAddGroupUser}}):t._e()])]),';
const groupMemberList = 'e("el-scrollbar",{staticStyle:{height:"100%"}},t._l(t.groupUser,(function(i,s){';
const filteredGroupMemberList = 'e("el-scrollbar",{staticStyle:{height:"100%"}},t._l(t.imgoFilteredGroupUsers,(function(i,s){';
const groupMemberEmptyState = 't.imgoGroupMemberKeyword&&0===t.imgoFilteredGroupUsers.length?e("div",{staticClass:"imgo-group-member-empty"},[t._v("未找到群成员")]):t._e(),';
const groupMemberBodyHeight = 'e("div",{staticClass:"group-user-body",style:[{height:"calc("+t.curHeight+" - 230px)"';
const searchedGroupMemberBodyHeight = 'e("div",{staticClass:"group-user-body",style:[{height:"calc("+t.curHeight+" - 274px)"';
app = app.replaceAll(groupMemberSearchControl, '');
app = app.replaceAll(groupMemberEmptyState, '');
app = app.replaceAll(filteredGroupMemberList, groupMemberList);
app = app.replaceAll(searchedGroupMemberBodyHeight, groupMemberBodyHeight);
if (!app.includes(groupMemberHeading + 'e("hr"),')) throw Error('Chat group-member heading anchor changed');
if (!app.includes(groupMemberList)) throw Error('Chat group-member list anchor changed');
if (!app.includes(groupMemberBodyHeight)) throw Error('Chat group-member body-height anchor changed');
app = app.replace(groupMemberHeading + 'e("hr"),', groupMemberHeading + groupMemberSearchControl + 'e("hr"),');
app = app.replace(groupMemberList, groupMemberEmptyState + filteredGroupMemberList);
app = app.replace(groupMemberBodyHeight, searchedGroupMemberBodyHeight);
const legacyUploadLimit = 'if(i.size>1024*this.globalConfig.fileUpload.size*1024)return s.removeMessage(t.id),this.$message.error("上传的内容不等大于"+this.globalConfig.fileUpload.size+"MB！");';
const mediaUploadLimit = 'if(i.size>1024*imgoUploadLimitMB(t,this.globalConfig.fileUpload)*1024)return s.removeMessage(t.id),this.$message.error("上传的内容不能大于"+imgoUploadLimitMB(t,this.globalConfig.fileUpload)+"MB！");';
if (!app.includes(mediaUploadLimit)) {
 if (!app.includes(legacyUploadLimit)) throw Error('Chat upload-size guard changed');
 app = app.replace(legacyUploadLimit, mediaUploadLimit);
}
const videoPosterUpload = 'n.append("file",i),n.append("message",JSON.stringify(t)),i.__imgoPoster&&n.append("poster",i.__imgoPoster,"video-cover.jpg"),this.$api.imApi.sendFileAPI(n)';
if (!app.includes(videoPosterUpload)) {
 const uploadWithoutVideoPoster = 'n.append("file",i),n.append("message",JSON.stringify(t)),this.$api.imApi.sendFileAPI(n)';
 if (!app.includes(uploadWithoutVideoPoster)) throw Error('Chat video-poster upload anchor changed');
 app = app.replace(uploadWithoutVideoPoster, videoPosterUpload);
}
// Ordinary API calls keep the global 60-second timeout. File and video uploads
// must not inherit it: on slower connections a valid 200 MB upload can easily
// take longer than one minute. Nginx and the Go handler still enforce request
// timeouts and the configured size ceiling.
const legacySendFileAPI = 'Rs.sendFileAPI=t=>Ti({url:"common/upload/uploadFile",method:"post",data:t,headers:{"Content-Type":"multipart/form-data"}})';
const resilientSendFileAPI = 'Rs.sendFileAPI=t=>Ti({url:"common/upload/uploadFile",method:"post",data:t,timeout:0,headers:{"Content-Type":"multipart/form-data"}})';
if (!app.includes(resilientSendFileAPI)) {
 if (!app.includes(legacySendFileAPI)) throw Error('Chat file-upload API anchor changed');
 app = app.replace(legacySendFileAPI, resilientSendFileAPI);
}
const directAdminFileUpload = 'Rs.sendFileAPI=t=>imgoAdminUpload(t,"uploadFile",()=>Ti({url:"common/upload/uploadFile",method:"post",data:t,timeout:0,headers:{"Content-Type":"multipart/form-data"}}))';
if (!app.includes(resilientSendFileAPI)) throw Error('Admin file upload API anchor changed');
app = app.replace(resilientSendFileAPI, directAdminFileUpload);
// Axios previously stayed silent when an upload was rejected by Nginx, timed
// out, or lost its network connection before a JSON response arrived.
const silentNetworkError = '(t=>{if(t.response){const e=t.response;500==e.status?Ai("服务器返回错误，请检查！"):e.data&&e.data.msg&&Ai(e.data.msg)}return Promise.reject(t)}));';
const visibleNetworkError = '(t=>{const e=t&&t.response,i=t&&t.config,s=!!(i&&i.data&&"undefined"!=typeof FormData&&i.data instanceof FormData),r=e&&e.data&&e.data.request_id||e&&e.headers&&e.headers["x-request-id"]||"";let o=e&&e.data&&e.data.msg||"";return o||(o=e?413===e.status?"上传失败：文件超过服务器允许的大小":"服务器请求失败（HTTP "+e.status+"）":t&&"ECONNABORTED"===t.code?"请求超时，请检查网络后重试":"网络中断或服务器无响应，请重试"),s&&o.indexOf("上传")<0&&(o="上传失败："+o),r&&-1===o.indexOf(r)&&(o+="（请求编号："+r+"）"),Ai(o,"error"),Promise.reject(t)}));';
if (!app.includes(visibleNetworkError)) {
 if (!app.includes(silentNetworkError)) throw Error('Axios network-error handler changed');
 app = app.replace(silentNetworkError, visibleNetworkError);
}
const contactSearchInput = 'attrs:{placeholder:"\u641c\u7d22\u8054\u7cfb\u4eba","prefix-icon":"el-icon-search"}';
const improvedContactSearchInput = 'attrs:{placeholder:"\u641c\u7d22\u8d26\u53f7\u3001\u6635\u79f0\u6216\u7fa4聊","prefix-icon":"el-icon-search",autocomplete:"one-time-code",name:"imgo-contact-search"}';
if (!app.includes(improvedContactSearchInput)) {
 if (!app.includes(contactSearchInput)) throw Error('Contact search input anchor changed');
 app = app.replace(contactSearchInput, improvedContactSearchInput);
}
const emptyContactSearch = '0==t.searchList.length?e("div",{staticStyle:{margin:"20px"},attrs:{align:"center"}},[t._v(" \u6682无 ")]):t._e()';
const improvedEmptyContactSearch = 't.keywords&&0==t.searchList.length?e("div",{staticStyle:{margin:"20px"},attrs:{align:"center"}},[t._v(" \u672a找到联系人 ")]):t._e()';
if (!app.includes(improvedEmptyContactSearch)) {
 if (!app.includes(emptyContactSearch)) throw Error('Contact search empty-state anchor changed');
 app = app.replace(emptyContactSearch, improvedEmptyContactSearch);
}
// Install the socket lifecycle adapter before Vue normalizes the component.
const socketBegin = '/* IMGO_SOCKET_RELIABILITY_BEGIN */', socketEnd = '/* IMGO_SOCKET_RELIABILITY_END */';
const socketGenerated = '(function(component){' + socketBegin;
if (app.includes(socketGenerated)) {
 const from = app.indexOf(socketGenerated), to = app.indexOf(socketEnd, from);
 if (to < 0) throw Error('Incomplete socket reliability adapter');
 app = app.slice(0, from) + 'G' + app.slice(to + socketEnd.length + '})(G)'.length);
}
const socketComponentIndex = app.indexOf('G={name:"socket"');
const socketAnchorIndex = app.indexOf('K=G,z=', socketComponentIndex);
if (socketComponentIndex < 0 || socketAnchorIndex < 0) throw Error('Socket component anchor changed');
const socketReplacement = 'K=(function(component){' + socketBegin + '\n' + read('frontend/socket-reliability.js') + '\nreturn component;' + socketEnd + '})(G),z=';
app = app.slice(0, socketAnchorIndex) + socketReplacement + app.slice(socketAnchorIndex + 'K=G,z='.length);
// Let recorded calls provide the caller's media stream without opening the camera.
const preparedRtcBegin = '/* IMGO_PREPARED_RTC_BEGIN */', preparedRtcEnd = '/* IMGO_PREPARED_RTC_END */';
const preparedRtcWrapper = '(function(component){' + preparedRtcBegin;
if (app.includes(preparedRtcWrapper)) {
 const from = app.indexOf(preparedRtcWrapper), to = app.indexOf(preparedRtcEnd, from);
 if (to < 0) throw Error('Incomplete prepared-video WebRTC adapter');
 app = app.slice(0, from) + 'ue' + app.slice(to + preparedRtcEnd.length + '})(ue)'.length);
}
const preparedRtcAnchor = 'he=ue,pe=';
if (!app.includes(preparedRtcAnchor)) throw Error('WebRTC component anchor changed');
app = app.replace(preparedRtcAnchor, 'he=(function(component){' + preparedRtcBegin + '\n' + read('frontend/webrtc-prepared-video.js') + '\nreturn component;' + preparedRtcEnd + '})(ue),pe=');
if (!app.includes('Rs.getQuickRepliesAPI=')) {
 const imApiAnchor = 'Rs.forwardMessageAPI=';
 if (!app.includes(imApiAnchor)) throw Error('Chat API anchor changed');
 app = app.replace(imApiAnchor, 'Rs.getQuickRepliesAPI=t=>Ti({url:"enterprise/im/getQuickReplies",method:"post",data:t}),Rs.saveQuickRepliesAPI=t=>Ti({url:"enterprise/im/saveQuickReplies",method:"post",data:t}),' + imApiAnchor);
}
if (!app.includes('Rs.getCallVideosAPI=')) {
 const imApiAnchor = 'Rs.getQuickRepliesAPI=';
 if (!app.includes(imApiAnchor)) throw Error('Prepared-video API anchor changed');
 app = app.replace(imApiAnchor, 'Rs.getCallVideosAPI=t=>Ti({url:"enterprise/callVideo/index",method:"post",data:t}),' + imApiAnchor);
}
if (!app.includes('Rs.joinGroupAPI=')) {
 const imApiAnchor = 'Rs.getQuickRepliesAPI=';
 if (!app.includes(imApiAnchor)) throw Error('Join group API anchor changed');
 app = app.replace(imApiAnchor, 'Rs.joinGroupAPI=t=>Ti({url:"enterprise/group/joinGroup",method:"post",data:t}),' + imApiAnchor);
}
const joinGroupMenu = 't.globalConfig.chatInfo.groupChat?e("el-dropdown-item",{attrs:{command:"joinGroup"}},[t._v("添加群聊")]):t._e(),';
app = app.replaceAll(joinGroupMenu, '');
const createGroupMenu = 't.globalConfig.chatInfo.groupChat?e("el-dropdown-item",{attrs:{command:"addGroup"}},[t._v("创建群聊")]):t._e()';
if (!app.includes(createGroupMenu)) throw Error('Chat plus menu anchor changed');
app = app.replace(createGroupMenu, joinGroupMenu + createGroupMenu);
const openCreateGroup = 'openCreateGroup(){this.isAdd=1,this.dialogTitle="创建群聊",this.userIds=[],this.createChatBox=!0}';
const guardedOpenCreateGroup = 'openCreateGroup(){if(!imgoCanCreateGroup(this.userInfo,this.globalConfig.chatInfo))return this.$message.error("权限不足");this.isAdd=1,this.dialogTitle="创建群聊",this.userIds=[],this.createChatBox=!0}';
if (!app.includes(guardedOpenCreateGroup)) {
 if (!app.includes(openCreateGroup)) throw Error('Create group action anchor changed');
 app = app.replace(openCreateGroup, guardedOpenCreateGroup);
}
// The legacy invite flag used to allow all members and was enabled by default.
// Manager invitations therefore use a separate, restrictive-by-default field.
const ordinaryGroupInviteButton = 'i.role<3||1==i.setting.invite?e("span",{staticClass:"el-icon-circle-plus-outline f-18 cur-handle",on:{click:t.openAddGroupUser}}):t._e()';
const legacyManagerGroupInviteButton = '1==i.role||2==i.role&&1==i.setting.invite?e("span",{staticClass:"el-icon-circle-plus-outline f-18 cur-handle",on:{click:t.openAddGroupUser}}):t._e()';
const managerGroupInviteButton = '1==i.role||2==i.role&&1==i.setting.manager_invite?e("span",{staticClass:"el-icon-circle-plus-outline f-18 cur-handle",on:{click:t.openAddGroupUser}}):t._e()';
if (!app.includes(managerGroupInviteButton)) {
 if (app.includes(legacyManagerGroupInviteButton)) app = app.replace(legacyManagerGroupInviteButton, managerGroupInviteButton);
 else if (app.includes(ordinaryGroupInviteButton)) app = app.replace(ordinaryGroupInviteButton, managerGroupInviteButton);
 else throw Error('Group member invite button anchor changed');
}
// Display the account beside each group member. Nicknames are not unique and
// otherwise a group owner can accidentally promote the wrong same-name user.
const plainGroupMemberNames = 'i.userInfo.id==t.user.id?e("span",{staticClass:"fc-danger"},[t._v(t._s(i.userInfo.displayName)+"（我）")]):t._e(),i.userInfo.id!=t.user.id?e("span",[t._v(t._s(i.userInfo.displayName))]):t._e()';
const accountGroupMemberNames = 'i.userInfo.id==t.user.id?e("span",{staticClass:"fc-danger"},[t._v(t._s(i.userInfo.displayName)+(i.userInfo.account?"（"+t._s(i.userInfo.account)+"）":"")+"（我）")]):t._e(),i.userInfo.id!=t.user.id?e("span",[t._v(t._s(i.userInfo.displayName)+(i.userInfo.account?"（"+t._s(i.userInfo.account)+"）":""))]):t._e()';
if (!app.includes(accountGroupMemberNames)) {
 if (!app.includes(plainGroupMemberNames)) throw Error('Group member account label anchor changed');
 app = app.replace(plainGroupMemberNames, accountGroupMemberNames);
}
const plainGroupPickerProps = 'defaultProps:{key:"user_id",label:"realname",pinyin:"name_py"}';
const accountGroupPickerProps = 'defaultProps:{key:"user_id",label:"member_label",pinyin:"name_py"}';
if (!app.includes(accountGroupPickerProps)) {
 if (!app.includes(plainGroupPickerProps)) throw Error('Group member picker label anchor changed');
 app = app.replace(plainGroupPickerProps, accountGroupPickerProps);
}
const directorySearch = 'e("div",{staticStyle:{display:"flex",gap:"8px",marginBottom:"12px"}},[e("el-input",{attrs:{placeholder:"搜索可选成员",clearable:!0},on:{clear:t.searchCandidates},nativeOn:{keyup:function(e){13===e.keyCode&&t.searchCandidates()}},model:{value:t.candidateKeyword,callback:function(e){t.candidateKeyword=e},expression:"candidateKeyword"}}),e("el-button",{attrs:{loading:t.candidateLoading},on:{click:t.searchCandidates}},[t._v("搜索")])],1),';
const directoryPages = 'e("el-pagination",{staticStyle:{marginTop:"12px"},attrs:{layout:"prev, pager, next",total:t.candidateCount,"page-size":40,"current-page":t.candidatePage,disabled:t.candidateLoading},on:{"current-change":t.getAllUser}}),';
const directoryMethods = 'searchCandidates(){this.getAllUser(1)},async getAllUser(page){if(this.candidateLoading)return;this.candidateLoading=!0;let request=++this.candidateRequest;try{let delay=400-(Date.now()-this.candidateLastFetch);delay>0&&await new Promise(resolve=>setTimeout(resolve,delay));if(request!==this.candidateRequest)return;this.candidateLastFetch=Date.now();const result=await this.$api.imApi.getAllUserAPI({...this.candidateScope,keywords:this.candidateKeyword,page,limit:40});if(request!==this.candidateRequest)return;if(result.code!==0){this.$message.error(result.msg||"成员查询失败");return}let chosen=this.allUser.filter(user=>this.selectUid.includes(user.user_id)),list=Array.isArray(result.data)?result.data:[];this.allUser=list.concat(chosen.filter(user=>!list.some(item=>item.user_id===user.user_id)));this.candidatePage=page;this.candidateCount=Number(result.count)||0}catch(error){if(request===this.candidateRequest)this.$message.error("成员查询失败")}finally{if(request===this.candidateRequest)this.candidateLoading=!1}}';
if (!app.includes('candidateLastFetch')) {
 const transfer = 'e("el-transfer",{attrs:{filterable:"",titles:t.createChatTitles,"filter-placeholder":"请输入关键词",props:t.defaultProps,data:t.allUser}';
 const directoryState = 'selectUid:[],allUser:[],groupName:"",defaultProps:{key:"user_id",label:"member_label",pinyin:"name_py"}';
 const openDirectory = 'this.getAllUser(t)},closeDialog(){this.$emit("update:visible",!1),this.selectUid=[]}';
 const loadDirectory = 'getAllUser(t){this.$api.imApi.getAllUserAPI(t).then((t=>{const e=t.data;this.allUser=e}))}';
 if (![transfer,directoryState,openDirectory,loadDirectory].every(anchor=>app.includes(anchor))) throw Error("Group directory picker anchor changed");
 app = app.replace(transfer, directorySearch + transfer.replace('filterable:"",','').replace('"filter-placeholder":"请输入关键词",',''));
 app = app.replace('expression:"selectUid"}}),e("span",{staticClass:"dialog-footer"', 'expression:"selectUid"}}),'+directoryPages+'e("span",{staticClass:"dialog-footer"');
 app = app.replace(directoryState, 'candidateKeyword:"",candidateCount:0,candidatePage:1,candidateScope:{},candidateLoading:!1,candidateLastFetch:0,candidateRequest:0,'+directoryState);
 app = app.replace(openDirectory, 'this.candidateScope=t;this.candidateKeyword="";this.candidateCount=0;this.candidatePage=1;this.allUser=[];this.getAllUser(1)},closeDialog(){this.candidateRequest++;this.candidateLoading=!1;this.$emit("update:visible",!1),this.selectUid=[]}');
 app = app.replace(loadDirectory, directoryMethods);
}
const legacyManagerInviteModel = 'model:{value:t.setting.invite,callback:function(e){t.$set(t.setting,"invite",e)},expression:"setting.invite"}';
const managerInviteModel = 'model:{value:t.setting.manager_invite,callback:function(e){t.$set(t.setting,"manager_invite",e)},expression:"setting.manager_invite"}';
if (!app.includes(managerInviteModel)) {
 if (!app.includes(legacyManagerInviteModel)) throw Error('Group manager invite setting model changed');
 app = app.replace(legacyManagerInviteModel, managerInviteModel);
}
for (const [from, to, label] of [
 ['t._v("群成员邀请：")', 't._v("管理员邀请：")', 'group invite setting title'],
 ['t._v("允许群成员邀请")', 't._v("允许管理员邀请")', 'group invite description title'],
 ['t._v("启用后，其他成员可以邀请其他人加入群聊")', 't._v("启用后，群管理员可以邀请其他人加入群聊；群主始终可以邀请")', 'group invite description']
]) {
 if (!app.includes(to)) {
  if (!app.includes(from)) throw Error(label + ' changed');
  app = app.replace(from, to);
 }
}
const joinGroupDialog = 'e("imgo-join-group",{ref:"ImgoJoinGroup",on:{joined:t.imgoJoinedGroup}}),';
app = app.replaceAll(joinGroupDialog, '');
// Sender names are essential in group conversations. Keep the renderer enabled
// even when an older saved client preference hid message names.
const hiddenMessageNameProp = '"hide-message-name":t.setting.hideMessageName';
const visibleMessageNameProp = '"hide-message-name":!1';
if (!app.includes(visibleMessageNameProp)) {
 if (!app.includes(hiddenMessageNameProp)) throw Error('Chat message-name visibility anchor changed');
 app = app.replace(hiddenMessageNameProp, visibleMessageNameProp);
}
// Incoming group messages expose the account only to super administrators and
// backend administrators. Ordinary users see only the sender's nickname. The
// current user's reversed messages intentionally omit this redundant label.
const plainMessageSender = '0==this.hideName&&e("span",{on:{click:function(e){t._emitClick(e,"displayName")}}},[s.displayName])';
const qualifiedMessageSender = '0==this.hideName&&!this.reverse&&e("span",{on:{click:function(e){t._emitClick(e,"displayName")}}},[s.account&&s.displayName&&s.account!==s.displayName?s.account+"("+s.displayName+")":s.account||s.displayName])';
const scopedPrivateMessageSender = '0==this.hideName&&!this.reverse&&e("span",{on:{click:function(e){t._emitClick(e,"displayName")}}},[imgoMessageSenderLabel(s,t.$store.state.userInfo)])';
const privateMessageSender = '0==this.hideName&&!this.reverse&&e("span",{on:{click:function(e){t._emitClick(e,"displayName")}}},[window.imgoMessageSenderLabel(s,t.$store.state.userInfo)])';
if (!app.includes(privateMessageSender)) {
 if (app.includes(scopedPrivateMessageSender)) app = app.replace(scopedPrivateMessageSender, privateMessageSender);
 else if (app.includes(qualifiedMessageSender)) app = app.replace(qualifiedMessageSender, privateMessageSender);
 else if (app.includes(plainMessageSender)) app = app.replace(plainMessageSender, privateMessageSender);
 else throw Error('Chat message sender-label anchor changed');
}
const chatGroupDialog = 'e("Group",{attrs:{visible:t.createChatBox,title:t.dialogTitle,isAdd:t.isAdd,userIds:t.userIds,groupId:t.group_id}';
if (!app.includes(chatGroupDialog)) throw Error('Chat group dialog anchor changed');
app = app.replace(chatGroupDialog, joinGroupDialog + chatGroupDialog);
const quickReplyFooter = 'e("imgo-chat-quick-replies",{on:{select:t.imgoUseQuickReply}}),';
app = app.replaceAll(quickReplyFooter, '');
const editorFooterSpacer = 't.quote?e("div",{staticClass:"message-quote cur-handle mr-10 lz-flex lz-space-between lz-align-items-center"},[e("div",{staticClass:"text-overflow"},[t._v(t._s(t.quote.content))]),e("div",{staticClass:"el-icon-close",on:{click:function(e){return t.closeQuote()}}})]):t._e(),e("div"),e("div",[t._v(t._s(1==t.setting.sendKey?"使用 Ctrl + Enter 换行":"使用 Ctrl + Enter 发送消息"))])';
const editorFooterQuick = 't.quote?e("div",{staticClass:"message-quote cur-handle mr-10 lz-flex lz-space-between lz-align-items-center"},[e("div",{staticClass:"text-overflow"},[t._v(t._s(t.quote.content))]),e("div",{staticClass:"el-icon-close",on:{click:function(e){return t.closeQuote()}}})]):t._e(),'+quickReplyFooter+'e("div"),e("div",[t._v(t._s(1==t.setting.sendKey?"使用 Ctrl + Enter 换行":"使用 Ctrl + Enter 发送消息"))])';
if (!app.includes(editorFooterSpacer)) throw Error('Chat editor footer anchor changed');
app = app.replace(editorFooterSpacer, editorFooterQuick);
const preparedVideoDialog = 'e("imgo-prepared-video-dialog",{attrs:{visible:t.preparedVideoDialog},on:{"update:visible":function(e){t.preparedVideoDialog=e},select:t.imgoStartVideoMode}}),';
app = app.replaceAll(preparedVideoDialog, '');
const webRtcRender = 'e("webrtc",{key:t.componentKey,ref:"webrtc",attrs:{contact:t.currentChat,config:t.webrtcConfig,alias:t.$packageData.name,userInfo:t.user},on:{message:t.rtcMsg}})';
const preparedWebRtcRender = 'e("webrtc",{key:t.componentKey,ref:"webrtc",attrs:{contact:t.currentChat,config:t.webrtcConfig,alias:t.$packageData.name,userInfo:t.user,"video-mode":t.preparedVideoMode,"video-url":t.preparedVideoUrl},on:{message:t.rtcMsg}})';
const ossWebRtcRender = preparedWebRtcRender.replace('"video-url":t.preparedVideoUrl', '"video-url":t.preparedVideoUrl,"defer-prepared-source":t.preparedVideoOSS');
if (app.includes(ossWebRtcRender)) app = app.replace(ossWebRtcRender, preparedVideoDialog + ossWebRtcRender);
else if (app.includes(webRtcRender)) app = app.replace(webRtcRender, preparedVideoDialog + ossWebRtcRender);
else if (app.includes(preparedWebRtcRender)) app = app.replace(preparedWebRtcRender, preparedVideoDialog + ossWebRtcRender);
else throw Error('Chat WebRTC render anchor changed');
const plainRtcSignal = 'callTime:t.callTime??"",sdp:t.sdp??"",iceCandidate:e}';
const preparedRtcSignal = 'callTime:t.callTime??"",sdp:t.sdp??"",iceCandidate:e,video_mode:this.preparedVideoMode||"",video_file_id:this.preparedVideoFileId||0}';
const ossRtcSignal = preparedRtcSignal.slice(0, -1) + ',video_delivery:this.preparedVideoOSS?"oss":""}';
if (!app.includes(ossRtcSignal) && !app.includes(preparedRtcSignal)) {
 if (!app.includes(plainRtcSignal)) throw Error('Chat WebRTC signal anchor changed');
 app = app.replace(plainRtcSignal, preparedRtcSignal);
}
if (!app.includes(ossRtcSignal)) app = app.replace(preparedRtcSignal, ossRtcSignal);
// Some signaling responses intentionally contain no data (for example after
// hangup). Never dereference data.extends unless the server returned it.
const unsafeRtcOfflineCheck = '"907"==e.data.extends.code&&this.$message.error("对方不在线")';
const safeRtcOfflineCheck = 'e&&e.data&&e.data.extends&&"907"==e.data.extends.code&&this.$message.error("对方不在线")';
if (!app.includes(safeRtcOfflineCheck)) {
 if (!app.includes(unsafeRtcOfflineCheck)) throw Error('Chat WebRTC response guard changed');
 app = app.replace(unsafeRtcOfflineCheck, safeRtcOfflineCheck);
}
// Group avatar settings adapter, installed before Vue normalizes the component.
const groupAvatarStart = '/* IMGO_GROUP_AVATAR_BEGIN */', groupAvatarEnd = '/* IMGO_GROUP_AVATAR_END */';
const groupAvatarWrapper = '(function(component){' + groupAvatarStart;
if (app.includes(groupAvatarWrapper)) {
 const from = app.indexOf(groupAvatarWrapper), to = app.indexOf(groupAvatarEnd, from);
 if (to < 0) throw Error('Incomplete group avatar adapter');
 app = app.slice(0, from) + 'W' + app.slice(to + groupAvatarEnd.length + '})(W)'.length);
}
if (!app.includes('Z=W,X=')) throw Error('Group settings component changed');
app = app.replace('Z=W,X=', 'Z=(function(component){' + groupAvatarStart + '\n' + read('frontend/group-avatar.js') + '\n' + read('frontend/group-mute-settings.js') + '\n' + read('frontend/group-invite-settings.js') + '\n' + read('frontend/group-settings-save.js') + '\nreturn component;' + groupAvatarEnd + '})(W),X=');
for (const key of ['manage', 'manager_invite', 'profile', 'history', 'nospeak']) {
 const attrs = key === 'nospeak' ? 'size:"mini"' : '"active-value":"1","inactive-value":"0"';
 const oldControl = 'attrs:{' + attrs + '},on:{change:t.groupSetting},model:{value:t.setting.' + key + ',';
 const newControl = 'attrs:{' + attrs + ',disabled:!t.imgoGroupSettingsReady||t.imgoGroupSettingsSaving},on:{change:function(e){return t.groupSetting("' + key + '",e)}},model:{value:t.setting.' + key + ',';
 if (app.includes(oldControl)) app = app.replace(oldControl, newControl);
 else if (!app.includes(newControl)) throw Error('Group setting control changed: ' + key);
}
if (!app.includes('Rs.editGroupAvatarAPI=')) app = app.replace('Rs.editGroupNameAPI=', 'Rs.editGroupAvatarAPI=t=>Ti({url:"enterprise/group/editGroupAvatar",method:"post",data:t}),Rs.editGroupNameAPI=');
app = app.replace('i.is_group&&1==t.currentChat.role?', 'i.is_group&&(1==t.currentChat.role||2==t.currentChat.role||Number(t.userInfo.user_id)===1||Number(t.userInfo.role)>0)?');
app = app.replace('on:{changeOwner:t.changeOwner}', 'on:{changeOwner:t.changeOwner,avatarChanged:t.imgoGroupAvatarChanged}');
// HTTP bind success means this socket is authenticated, including after reconnect.
const invitationBind = 'this.websocketSend({type:"bindUid",user_id:i.user_id,token:s}),console.log';
const invitationBound = 'this.websocketSend({type:"bindUid",user_id:i.user_id,token:s}),this.$store.commit("catchSocketAction",{type:"friendApplyChanged"}),console.log';
if (!app.includes(invitationBound)) {
 if (!app.includes(invitationBind)) throw Error('Socket bind callback changed');
 app = app.replace(invitationBind, invitationBound);
}
// A member-level "群添加" grant only bypasses the group-profile privacy
// prompt so the account can add a visible group member as a friend. It does
// not alter the separate group invitation, manager, mute or owner checks.
const ordinaryGroupProfileMenu = '1==r.setting.profile||r.role<3||a||n.user_id==this.user.id?this.$user(n.user_id):this.$message.error("已开启隐私，无法查看资料")';
const authorizedGroupProfileMenu = '1==r.setting.profile||r.role<3||Number((this.userInfo||{}).group_friend_add)===1||a||n.user_id==this.user.id?this.$user(n.user_id):this.$message.error("已开启隐私，无法查看资料")';
if (!app.includes(authorizedGroupProfileMenu)) {
 if (!app.includes(ordinaryGroupProfileMenu)) throw Error('Group profile menu privacy guard changed');
 app = app.replace(ordinaryGroupProfileMenu, authorizedGroupProfileMenu);
}
const ordinaryGroupMessageProfile = 'if(1==i.is_group&&0==this.currentChat.setting.profile&&this.currentChat.role>2)return void this.$message.error("已开启隐私，无法查看资料");';
const authorizedGroupMessageProfile = 'if(1==i.is_group&&0==this.currentChat.setting.profile&&this.currentChat.role>2&&Number((this.userInfo||{}).group_friend_add)!==1)return void this.$message.error("已开启隐私，无法查看资料");';
if (!app.includes(authorizedGroupMessageProfile)) {
 if (!app.includes(ordinaryGroupMessageProfile)) throw Error('Group message profile privacy guard changed');
 app = app.replace(ordinaryGroupMessageProfile, authorizedGroupMessageProfile);
}
const groupFriendPermissionSocket = 'case"groupFriendAddPermission":this.$store.commit("SET_USERINFO",{...this.userInfo,group_friend_add:Number(i.group_friend_add)});break;';
if (!app.includes(groupFriendPermissionSocket)) {
 const updateConfigSocket = 'case"updateConfig":this.$store.commit("setGlobalConfig",i);break;';
 if (!app.includes(updateConfigSocket)) throw Error('Group friend-add socket anchor changed');
 app = app.replace(updateConfigSocket, groupFriendPermissionSocket + updateConfigSocket);
}
const privateTitle = '0==t.is_group?e("span",{staticClass:"displayName"}';
const adminProfileTitle = '0==t.is_group&&(Number(t.userInfo.user_id)===1||Number(t.userInfo.role)>0)?e("imgo-chat-profile",{attrs:{contact:i}}):';
const profileTitle = '0==t.is_group?e("imgo-chat-profile",{attrs:{contact:i}}):';
const authorizedProfileTitle = '0==t.is_group&&(Number(t.userInfo.user_id)===1||Number(t.userInfo.admin_role_id)>0)?e("imgo-chat-profile",{attrs:{contact:i}}):';
if (app.includes(profileTitle)) {
 app = app.replace(profileTitle, authorizedProfileTitle);
} else if (app.includes(adminProfileTitle)) {
 app = app.replace(adminProfileTitle, authorizedProfileTitle);
} else if (!app.includes(authorizedProfileTitle)) {
 if (!app.includes(privateTitle)) throw Error('Private chat title anchor changed');
 app = app.replace(privateTitle, authorizedProfileTitle+privateTitle);
}
app = app.replace('staticClass:"chat-box"', 'staticClass:"chat-box imgo-chat-design"');
const mobileChatRoot = 'e("div",{staticClass:"chat-box imgo-chat-design",class:{"imgo-mobile-conversation":t.imgoMobileConversation}},[';
if (!app.includes(mobileChatRoot)) {
 const chatRoot = 'e("div",{staticClass:"chat-box imgo-chat-design"},[';
 if (!app.includes(chatRoot)) throw Error('Chat root renderer changed');
 app = app.replace(chatRoot, mobileChatRoot);
}
const accountSwitcherDialog = 'e("imgo-account-switcher",{ref:"ImgoAccountSwitcher"}),';
app = app.replaceAll(accountSwitcherDialog, '');
if (!app.includes(mobileChatRoot)) throw Error('Account switcher chat root anchor changed');
app = app.replace(mobileChatRoot, mobileChatRoot + accountSwitcherDialog);
const accountSwitcherMenu = '{name:"accountSwitch",title:"切换账号",unread:0,render:t=>e("i",{class:"el-icon-user"}),click:()=>{this.$refs.ImgoAccountSwitcher&&this.$refs.ImgoAccountSwitcher.open()},isBottom:!0},';
app = app.replaceAll(accountSwitcherMenu, '');
const accountSwitcherMenuAnchor = '{name:"setting",title:"设置",unread:0,render:t=>e("i",{class:"el-icon-setting"}),renderContainer:()=>e(Gt),isBottom:!0}';
if (!app.includes(accountSwitcherMenuAnchor)) throw Error('Account switcher menu anchor changed');
app = app.replace(accountSwitcherMenuAnchor, accountSwitcherMenu + accountSwitcherMenuAnchor);
const mobileChatTitle = 'e("div",{staticClass:"message-title-box"},[e("button",{staticClass:"imgo-mobile-chat-back",attrs:{type:"button","aria-label":"\u8fd4\u56de\u4f1a\u8bdd\u5217\u8868"},on:{click:t.imgoMobileBack}},[e("i",{staticClass:"el-icon-arrow-left"})]),e("div",[';
if (!app.includes(mobileChatTitle)) {
 const chatTitle = 'e("div",{staticClass:"message-title-box"},[e("div",[';
 if (!app.includes(chatTitle)) throw Error('Chat title renderer changed');
 app = app.replace(chatTitle, mobileChatTitle);
}
if (!app.includes('setRemark:t=>Ti(')) app=app.replace('const Os={', 'const Os={setRemark:t=>Ti({url:"/manage/User/setRemark",method:"post",data:t}),');
const previewBegin = '/* IMGO_PREVIEW_BEGIN */', previewEnd = '/* IMGO_PREVIEW_END */';
const previewWrapper = '(function(component){' + previewBegin;
if (app.includes(previewWrapper)) {
 const from = app.indexOf(previewWrapper), to = app.indexOf(previewEnd, from);
 if (to < 0) throw Error('Incomplete preview adapter');
 app = app.slice(0,from) + 'A' + app.slice(to + previewEnd.length + '})(A)'.length);
}
if (!app.includes('_=A,E=')) throw Error('Preview component anchor changed');
app = app.replace('_=A,E=', '_=(function(component){'+previewBegin+'\n'+read('frontend/file-preview.js')+'\nreturn component;'+previewEnd+'})(A),E=');
const apiAnchor = 'const Ns={getTaskList:';
const preparedManagementBegin = '/* IMGO_PREPARED_MANAGEMENT_BEGIN */';
const preparedManagementEnd = '/* IMGO_PREPARED_MANAGEMENT_END */';
if (app.includes(preparedManagementBegin)) {
 const start = app.indexOf(preparedManagementBegin);
 const finish = app.indexOf(preparedManagementEnd, start);
 if (finish < 0) throw Error('Incomplete prepared video management adapter');
 app = app.slice(0, start) + app.slice(finish + preparedManagementEnd.length);
}
const preparedManagementAnchor = 'const Ns={';
if (!app.includes(preparedManagementAnchor)) throw Error('Prepared video management API anchor changed');
app = app.replace(preparedManagementAnchor, preparedManagementBegin + '\n' + read('frontend/prepared-video-management.js') + '\n' + preparedManagementEnd + preparedManagementAnchor);
if (!app.includes('path:"/manage/call-video",name:"call-video"')) {
 const settingRoute = '},{path:"/manage/setting",name:"setting"';
 if (!app.includes(settingRoute)) throw Error('Prepared video management route anchor changed');
 app = app.replace(settingRoute, '},{path:"/manage/call-video",name:"call-video",component:()=>Promise.resolve(window.imgoPreparedVideoManagement),meta:{title:"预设视频管理",icon:"el-icon-video-camera"}' + settingRoute);
}
const duplicateIPBegin = '/* IMGO_DUPLICATE_MEMBER_IPS_BEGIN */';
const duplicateIPEnd = '/* IMGO_DUPLICATE_MEMBER_IPS_END */';
if (app.includes(duplicateIPBegin)) {
 const start = app.indexOf(duplicateIPBegin);
 const finish = app.indexOf(duplicateIPEnd, start);
 if (finish < 0) throw Error('Incomplete duplicate member IP panel');
 app = app.slice(0, start) + app.slice(finish + duplicateIPEnd.length);
}
app = app.replace(preparedManagementAnchor, duplicateIPBegin + '\n' + read('frontend/duplicate-member-ips.js') + '\n' + duplicateIPEnd + preparedManagementAnchor);
if (!app.includes('path:"/manage/member-ips",name:"member-ips"')) {
 const memberRouteEnd = 'meta:{title:"成员",icon:"el-icon-user"}},{path:"/manage/message"';
 if (!app.includes(memberRouteEnd)) throw Error('Duplicate member IP menu anchor changed');
 app = app.replace(memberRouteEnd, 'meta:{title:"成员",icon:"el-icon-user"}},{path:"/manage/member-ips",name:"member-ips",component:()=>Promise.resolve(window.imgoDuplicateMemberIPs),meta:{title:"重复 IP",icon:"el-icon-connection"}},{path:"/manage/message"');
}
if (!app.includes('setTaskConfig:t=>Ti({url:"/manage/Task/setTaskConfig"')) {
 if (!app.includes(apiAnchor)) throw Error('Task API bundle changed');
 app = app.replace(apiAnchor, 'const Ns={setTaskConfig:t=>Ti({url:"/manage/Task/setTaskConfig",method:"post",data:t}),getTaskList:');
}
if (!app.includes('getOverview:t=>Ti(')) {
 app = app.replace('const Ns={', 'const Ns={getOverview:t=>Ti({url:"/manage/index/overview",method:"post",data:t}),');
}
if (!app.includes('path:"/manage/bank",name:"bank"')) {
 const nextRoute = '},{path:"/manage/setting",name:"setting"';
 if (!app.includes(nextRoute)) throw Error('Management route list changed');
 app = app.replace(nextRoute, '},{path:"/manage/bank",name:"bank",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"绑卡",icon:"el-icon-bank-card"}'+nextRoute);
}
if (!app.includes('path:"/manage/identity",name:"identity"')) {
 const nextRoute = '},{path:"/manage/bank",name:"bank"';
 if (!app.includes(nextRoute)) throw Error('Identity route anchor changed');
 app = app.replace(nextRoute, '},{path:"/manage/identity",name:"identity",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"实名认证",icon:"el-icon-postcard"}'+nextRoute);
}
if (!app.includes('path:"/manage/role",name:"role"')) {
 const nextRoute = '},{path:"/manage/setting",name:"setting"';
 if (!app.includes(nextRoute)) throw Error('Role route anchor changed');
 app = app.replace(nextRoute, '},{path:"/manage/role",name:"role",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"角色",icon:"el-icon-lock"}'+nextRoute);
}
if (!app.includes('path:"/manage/audit",name:"audit"')) {
 const nextRoute = '},{path:"/manage/role",name:"role"';
 if (!app.includes(nextRoute)) throw Error('Audit route anchor changed');
 app = app.replace(nextRoute, '},{path:"/manage/audit",name:"audit",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"日志",icon:"el-icon-document"}'+nextRoute);
}
app = app.replace('path:"/manage/audit",name:"audit",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"操作日志",icon:"el-icon-document"}', 'path:"/manage/audit",name:"audit",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"日志",icon:"el-icon-document"}');
app = app.replace('path:"/manage/role",name:"role",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"角色权限",icon:"el-icon-lock"}', 'path:"/manage/role",name:"role",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"角色",icon:"el-icon-lock"}');
const oldWalletRoute = '},{path:"/manage/wallet",name:"wallet",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"钱包",icon:"el-icon-money"}';
app = app.replace(oldWalletRoute, '');
const financeRouteAnchor = '},{path:"/manage/bank",name:"bank"';
const financeRoutes = '},{path:"/manage/finance/recharges",name:"finance-recharges",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"充值订单",icon:"el-icon-document-add"}},{path:"/manage/finance/withdrawals",name:"finance-withdrawals",component:()=>i.e(585).then(i.bind(i,4585)),meta:{title:"提现订单",icon:"el-icon-document-remove"}';
if (!app.includes('path:"/manage/finance/recharges"')) {
 if (!app.includes(financeRouteAnchor)) throw Error('Finance route anchor changed');
 app = app.replace(financeRouteAnchor, financeRoutes + financeRouteAnchor);
}
// Existing bookmarks to the removed wallet page land on finance orders.
if (!app.includes('path:"/manage/wallet",redirect:')) {
 if (!app.includes(financeRouteAnchor)) throw Error('Legacy wallet redirect anchor changed');
 app = app.replace(financeRouteAnchor, '},{path:"/manage/wallet",redirect:"/manage/finance/withdrawals"'+financeRouteAnchor);
}
const oldWalletMenu = 'this.routes=t[0].children.filter(e=>e.path!=="/manage/wallet"||Number((this.$store.state.userInfo||{}).user_id)===1)';
const flatMenu = 'this.routes=t[0].children';
const financeMenu = 'this.routes=t[0].children.filter(e=>!e.path.startsWith("/manage/finance/")&&e.path!=="/manage/wallet"),Number((this.$store.state.userInfo||{}).user_id)===1&&this.routes.splice(1,0,{path:"/manage/finance",meta:{title:"财务",icon:"el-icon-money"},children:[{path:"/manage/finance/recharges",meta:{title:"充值订单",icon:"el-icon-document-add"}},{path:"/manage/finance/withdrawals",meta:{title:"提现订单",icon:"el-icon-document-remove"}}]})';
const rbacMenu = 'this.routes=imgoBuildAdminMenu(this.$store.state.userInfo,t[0].children),imgoEnsureAuthorizedAdminRoute(this)';
app = app.replace('meta:{title:"财务",icon:"el-icon-s-finance"}', 'meta:{title:"财务",icon:"el-icon-money"}');
if (!app.includes(rbacMenu)) {
 const currentMenu = app.includes(financeMenu) ? financeMenu : (app.includes(oldWalletMenu) ? oldWalletMenu : flatMenu);
 if (!app.includes(currentMenu)) throw Error('RBAC sidebar initialization changed');
 app = app.replace(currentMenu, rbacMenu);
}
const oldMenuItem = 'e("el-menu-item",{key:s,attrs:{index:i.path}},[e("i",{class:i.meta.icon}),e("span",{attrs:{slot:"title"},slot:"title"},[t._v(t._s(i.meta.title))])])';
const submenuItem = 'i.children?e("el-submenu",{key:s,attrs:{index:i.path}},[e("span",{slot:"title"},[e("i",{class:i.meta.icon}),e("span",[t._v(t._s(i.meta.title))])]),t._l(i.children,(function(c,n){return e("el-menu-item",{key:n,attrs:{index:c.path}},[e("i",{class:c.meta.icon}),e("span",{attrs:{slot:"title"}},[t._v(t._s(c.meta.title))])])}))],2):' + oldMenuItem;
if (!app.includes('i.children?e("el-submenu"')) {
 if (!app.includes(oldMenuItem)) throw Error('Sidebar item renderer changed');
 app = app.replace(oldMenuItem, submenuItem);
}
app = app.replace('Number(this.$store.state.userInfo.user_id)===1', 'Number((this.$store.state.userInfo||{}).user_id)===1');
// Existing builds already contain this route; keep rebuilding idempotent.
app = app.replace('meta:{title:"绑卡",icon:"el-icon-wallet"}', 'meta:{title:"绑卡",icon:"el-icon-bank-card"}');
if (!app.includes('meta:{title:"绑卡",icon:"el-icon-bank-card"}')) throw Error('Bank menu icon route changed');
if (!app.includes('const ImgoBankApi=')) {
 const apiAnchor = 'var Vs=Hs,Gs={taskApi:Ms,';
 if (!app.includes(apiAnchor)) throw Error('Admin API registry changed');
 app = app.replace(apiAnchor, 'const ImgoBankApi={index:t=>Ti({url:"/manage/bank/index",method:"post",data:t}),detail:t=>Ti({url:"/manage/bank/detail",method:"post",data:t}),edit:t=>Ti({url:"/manage/bank/edit",method:"post",data:t})};'+apiAnchor.replace('taskApi:Ms,','taskApi:Ms,bankApi:ImgoBankApi,'));
}
const identityApi = 'const ImgoIdentityApi={index:t=>Ti({url:"/manage/identity/index",method:"post",data:t}),detail:t=>Ti({url:"/manage/identity/detail",method:"post",data:t}),review:t=>Ti({url:"/manage/identity/review",method:"post",data:t})};';
app = app.replace(/const ImgoIdentityApi=\{[^;]+\};/, '');
app = app.replaceAll('identityApi:ImgoIdentityApi,', '');
if (!app.includes('var Vs=Hs,Gs={')) throw Error('Identity API registry anchor changed');
app = app.replace('var Vs=Hs,Gs={', identityApi + 'var Vs=Hs,Gs={identityApi:ImgoIdentityApi,');
const walletApi = 'const ImgoWalletApi={index:t=>Ti({url:"/manage/wallet/index",method:"post",data:t}),detail:t=>Ti({url:"/manage/wallet/detail",method:"post",data:t}),account:t=>Ti({url:"/manage/wallet/account",method:"post",data:t}),credit:t=>Ti({url:"/manage/wallet/credit",method:"post",data:t}),debit:t=>Ti({url:"/manage/wallet/debit",method:"post",data:t}),review:t=>Ti({url:"/manage/wallet/review",method:"post",data:t}),editCard:t=>Ti({url:"/manage/wallet/editCard",method:"post",data:t}),freeze:t=>Ti({url:"/manage/wallet/freeze",method:"post",data:t}),entries:t=>Ti({url:"/manage/wallet/entries",method:"post",data:t}),recharges:t=>Ti({url:"/manage/wallet/recharges",method:"post",data:t}),recharge:t=>Ti({url:"/manage/wallet/recharge",method:"post",data:t}),withdraw:t=>Ti({url:"/manage/wallet/withdraw",method:"post",data:t})};';
if (!app.includes('const ImgoWalletApi=')) {
 const walletApiAnchor = 'var Vs=Hs,Gs={taskApi:Ms,bankApi:ImgoBankApi,';
 if (!app.includes(walletApiAnchor)) throw Error('Wallet API registry anchor changed');
 app = app.replace(walletApiAnchor, walletApi + walletApiAnchor.replace('bankApi:ImgoBankApi,', 'bankApi:ImgoBankApi,walletApi:ImgoWalletApi,'));
} else {
 app = app.replace(/const ImgoWalletApi=\{[^;]+\};/, walletApi);
}
const roleApi = 'const ImgoRoleApi={index:t=>Ti({url:"/manage/role/index",method:"post",data:t}),detail:t=>Ti({url:"/manage/role/detail",method:"post",data:t}),save:t=>Ti({url:"/manage/role/save",method:"post",data:t}),setStatus:t=>Ti({url:"/manage/role/setStatus",method:"post",data:t}),del:t=>Ti({url:"/manage/role/del",method:"post",data:t}),permissions:t=>Ti({url:"/manage/role/permissions",method:"post",data:t})};';
if (!app.includes('const ImgoRoleApi=')) {
 const roleApiAnchor = 'var Vs=Hs,Gs={';
 if (!app.includes(roleApiAnchor)) throw Error('Role API registry anchor changed');
 app = app.replace(roleApiAnchor, roleApi + roleApiAnchor.replace('{', '{roleApi:ImgoRoleApi,'));
} else {
 app = app.replace(/const ImgoRoleApi=\{[^;]+\};/, roleApi);
}
const auditApi = 'const ImgoAuditApi={index:t=>Ti({url:"/manage/audit/index",method:"post",data:t})};';
app = app.replace(/const ImgoAuditApi=\{[^;]+\};/, '');
app = app.replaceAll('auditApi:ImgoAuditApi,', '');
if (!app.includes('var Vs=Hs,Gs={')) throw Error('Audit API registry anchor changed');
app = app.replace('var Vs=Hs,Gs={', auditApi + 'var Vs=Hs,Gs={auditApi:ImgoAuditApi,');
const agentSettingApi = 'const ImgoAgentSettingApi={detail:t=>Ti({url:"/manage/agentSetting/detail",method:"post",data:t}),save:t=>Ti({url:"/manage/agentSetting/save",method:"post",data:t})};';
app = app.replace(/const ImgoAgentSettingApi=\{[^;]+\};/, '');
app = app.replaceAll('agentSettingApi:ImgoAgentSettingApi,', '');
if (!app.includes('var Vs=Hs,Gs={')) throw Error('Mentor setting API registry anchor changed');
app = app.replace('var Vs=Hs,Gs={', agentSettingApi + 'var Vs=Hs,Gs={agentSettingApi:ImgoAgentSettingApi,');
if (!app.includes('checkInHistory:t=>Ti(')) {
 const userApiAnchor = 'const Os={getUserList:';
 if (!app.includes(userApiAnchor)) throw Error('Member API registry changed');
 app = app.replace(userApiAnchor, 'const Os={checkInHistory:t=>Ti({url:"/manage/User/checkInHistory",method:"post",data:t}),getUserList:');
}
if (!app.includes('setInviteCode:t=>Ti(')) {
 const userApiAnchor = 'const Os={';
 if (!app.includes(userApiAnchor)) throw Error('Member API registry changed');
 app = app.replace(userApiAnchor, userApiAnchor + 'setInviteCode:t=>Ti({url:"/manage/User/setInviteCode",method:"post",data:t}),');
}
if (!app.includes('setGroupFriendAdd:t=>Ti(')) {
 const userApiAnchor = 'const Os={';
 if (!app.includes(userApiAnchor)) throw Error('Member group friend-add API registry changed');
 app = app.replace(userApiAnchor, userApiAnchor + 'setGroupFriendAdd:t=>Ti({url:"/manage/User/setGroupFriendAdd",method:"post",data:t}),');
}
if (!app.includes('setWithdrawal:t=>Ti(')) {
 const userApiAnchor = 'const Os={';
 if (!app.includes(userApiAnchor)) throw Error('Member withdrawal API registry changed');
 app = app.replace(userApiAnchor, userApiAnchor + 'setWithdrawal:t=>Ti({url:"/manage/User/setWithdrawal",method:"post",data:t}),');
}
if (!app.includes('googleAuthDetail:t=>Ti(')) {
 const userApiAnchor = 'const Os={';
 if (!app.includes(userApiAnchor)) throw Error('Member Google Auth API registry changed');
 app = app.replace(userApiAnchor, userApiAnchor + 'googleAuthDetail:t=>Ti({url:"/manage/User/googleAuthDetail",method:"post",data:t}),googleAuthBind:t=>Ti({url:"/manage/User/googleAuthBind",method:"post",data:t}),googleAuthUnbind:t=>Ti({url:"/manage/User/googleAuthUnbind",method:"post",data:t}),');
}
if (!app.includes('batchAdd:t=>Ti(')) {
 const userApiAnchor = 'const Os={';
 if (!app.includes(userApiAnchor)) throw Error('Member batch API registry changed');
 app = app.replace(userApiAnchor, userApiAnchor + 'batchAdd:t=>Ti({url:"/manage/User/batchAdd",method:"post",data:t}),');
}
if (!app.includes('batchStatus:t=>Ti(')) {
 const userApiAnchor = 'const Os={';
 if (!app.includes(userApiAnchor)) throw Error('Member batch status API registry changed');
 app = app.replace(userApiAnchor, userApiAnchor + 'batchStatus:t=>Ti({url:"/manage/User/batchStatus",method:"post",data:t}),');
}
if (!app.includes('getSecurity:t=>Ti(')) {
 const configApiAnchor = 'const Ls={';
 if (!app.includes(configApiAnchor)) throw Error('Security settings API registry changed');
 app = app.replace(configApiAnchor, configApiAnchor + 'getSecurity:t=>Ti({url:"/manage/Config/getSecurity",method:"post",data:t}),setSecurity:t=>Ti({url:"/manage/Config/setSecurity",method:"post",data:t}),');
}
if (!app.includes('getSystemAlert:t=>Ti(')) {
 const configApiAnchor = 'const Ls={';
 if (!app.includes(configApiAnchor)) throw Error('System alert API registry changed');
 app = app.replace(configApiAnchor, configApiAnchor + 'getSystemAlert:t=>Ti({url:"/manage/Config/getSystemAlert",method:"post",data:t}),setSystemAlert:t=>Ti({url:"/manage/Config/setSystemAlert",method:"post",data:t}),testSystemAlert:t=>Ti({url:"/manage/Config/testSystemAlert",method:"post",data:t}),');
}
if (!app.includes('getWithdrawalSettings:t=>Ti(')) {
 const configApiAnchor = 'const Ls={';
 if (!app.includes(configApiAnchor)) throw Error('Withdrawal settings API registry changed');
 app = app.replace(configApiAnchor, configApiAnchor + 'getWithdrawalSettings:t=>Ti({url:"/manage/Config/getWithdrawalSettings",method:"post",data:t}),setWithdrawalSettings:t=>Ti({url:"/manage/Config/setWithdrawalSettings",method:"post",data:t}),');
}
if (!app.includes('getCheckInSettings:t=>Ti(')) {
 const configApiAnchor = 'const Ls={';
 if (!app.includes(configApiAnchor)) throw Error('Check-in settings API registry changed');
 app = app.replace(configApiAnchor, configApiAnchor + 'getCheckInSettings:t=>Ti({url:"/manage/Config/getCheckInSettings",method:"post",data:t}),setCheckInSettings:t=>Ti({url:"/manage/Config/setCheckInSettings",method:"post",data:t}),');
}
// Backend login always identifies itself explicitly. When the global switch is
// enabled the server validates the user's independently bound TOTP secret.
const googleLoginField = '!t.forget&&t.globalConfig.security.googleAuthEnabled?e("el-form-item",{attrs:{prop:"google_code"}},[e("el-input",{attrs:{type:"text",inputmode:"numeric",autocomplete:"one-time-code",placeholder:"请输入谷歌验证码",maxlength:"6","prefix-icon":"el-icon-key"},nativeOn:{keyup:function(e){return!e.type.indexOf("key")&&t._k(e.keyCode,"enter",13,e.key,"Enter")?null:t.handleLogin.apply(null,arguments)}},model:{value:t.loginForm.google_code,callback:function(e){t.$set(t.loginForm,"google_code",String(e||"").replace(/\\D/g,"").slice(0,6))},expression:"loginForm.google_code"}}),e("div",{staticClass:"imgo-login-google-tip"},[t._v("验证码由该账号独立绑定的 Google Authenticator 生成")])],1):t._e(),';
app = app.replaceAll(googleLoginField, '');
const forgotCodeField = 'e("el-form-item",{directives:[{name:"show",rawName:"v-show",value:t.forget,expression:"forget"}],attrs:{prop:"code"}}';
if (!app.includes(forgotCodeField)) throw Error('Backend login verification field anchor changed');
app = app.replace(forgotCodeField, googleLoginField + forgotCodeField);
const loginFormState = 'loginForm:{account:"",password:"",code:"",rememberMe:!0}';
if (!app.includes(loginFormState) && !app.includes('google_code:"",admin_login:1')) throw Error('Backend login state changed');
app = app.replace(loginFormState, 'loginForm:{account:"",password:"",code:"",google_code:"",admin_login:1,rememberMe:!0}');
const loginHandler = 'handleLogin(){!this.forget||this.loginForm.code?';
if (!app.includes(loginHandler) && !app.includes('this.globalConfig.security.googleAuthEnabled')) throw Error('Backend login handler changed');
app = app.replace(loginHandler, 'handleLogin(){if(!this.forget&&this.globalConfig.security.googleAuthEnabled&&!/^\\d{6}$/.test(this.loginForm.google_code||""))return this.$message.error("请输入6位谷歌验证码");!this.forget||this.loginForm.code?');
const loginPayload = 'const e={account:this.loginForm.account,password:this.loginForm.password,code:this.loginForm.code};';
if (!app.includes(loginPayload) && !app.includes('google_code:this.loginForm.google_code')) throw Error('Backend login payload changed');
app = app.replace(loginPayload, 'const e={account:this.loginForm.account,password:this.loginForm.password,code:this.loginForm.code,google_code:this.loginForm.google_code,admin_login:1};');
// The add-account route shares the proven login form, but gets an explicit,
// mobile-first shell and does not prefill the last account's credentials.
const addAccountRoot = 'e("div",{staticClass:"login-wrapper",class:{"imgo-add-account-login":t.isAddAccount},style:"background-image:url("+t.Background+")"}';
if (!app.includes(addAccountRoot)) {
 const loginRoot = 'e("div",{staticClass:"login-wrapper",style:"background-image:url("+t.Background+")"}';
 if (!app.includes(loginRoot)) throw Error('Add-account login root changed');
 app = app.replace(loginRoot, addAccountRoot);
}
const addAccountBack = 't.isAddAccount?e("button",{staticClass:"imgo-add-account-back",attrs:{type:"button"},on:{click:t.cancelAddAccount}},[e("i",{staticClass:"el-icon-arrow-left"}),t._v("返回账号列表")]):t._e(),';
app = app.replaceAll(addAccountBack, '');
const loginTitleAnchor = 'e("div",{staticClass:"form-box"},[e("div",{staticClass:"form-title"},[e("img",{attrs:{src:t.globalConfig.sysInfo.logo?t.globalConfig.sysInfo.logo:t.$packageData.logo,width:"100",alt:"icon"}})';
if (!app.includes(loginTitleAnchor)) throw Error('Add-account login title changed');
app = app.replace(loginTitleAnchor, loginTitleAnchor.replace('[e("div",{staticClass:"form-title"}', '[' + addAccountBack + 'e("div",{staticClass:"form-title"}'));
const defaultLoginTitle = 'e("p",{staticClass:"mt-10 f-20"},[t._v(t._s(t.globalConfig.sysInfo.name))])';
const contextualLoginTitle = 'e("p",{staticClass:"mt-10 f-20"},[t._v(t._s(t.isAddAccount?"登录其他账号":t.globalConfig.sysInfo.name))])';
if (!app.includes(contextualLoginTitle)) {
 if (!app.includes(defaultLoginTitle)) throw Error('Add-account login heading changed');
 app = app.replace(defaultLoginTitle, contextualLoginTitle);
}
const addAccountNote = 't.isAddAccount?e("div",{staticClass:"imgo-add-account-note"},[e("i",{staticClass:"el-icon-lock"}),e("div",[e("strong",[t._v("账号凭证仅保存在当前设备")]),e("span",[t._v("登录成功后会保存到本机账号列表，方便随时切换。")])])]):t._e(),';
app = app.replaceAll(addAccountNote, '');
const loginFormAnchor = ']),e("el-form",{ref:"loginForm",staticClass:"login-form"';
if (!app.includes(loginFormAnchor)) throw Error('Add-account login form changed');
app = app.replace(loginFormAnchor, ']),' + addAccountNote + 'e("el-form",{ref:"loginForm",staticClass:"login-form"');
const loginComputed = 'computed:{...(0,v.rn)({globalConfig:t=>t.globalConfig})},watch:{$route:';
const addAccountComputed = 'computed:{isAddAccount(){return"1"==String(this.$route.query&&this.$route.query.addAccount||"")},...(0,v.rn)({globalConfig:t=>t.globalConfig})},watch:{$route:';
if (!app.includes(addAccountComputed)) {
 if (!app.includes(loginComputed)) throw Error('Add-account login computed state changed');
 app = app.replace(loginComputed, addAccountComputed);
}
const rememberedAccount = 'const e=o().get("LoginAccount");e&&(this.loginForm.account=e.account,this.loginForm.password=e.password,this.loginForm.rememberMe=!0,this.$refs.account.focus())';
const addAccountRememberedAccount = 'const e=o().get("LoginAccount");e&&!this.isAddAccount?(this.loginForm.account=e.account,this.loginForm.password=e.password,this.loginForm.rememberMe=!0,this.$refs.account.focus()):this.$refs.account.focus()';
if (!app.includes(addAccountRememberedAccount)) {
 if (!app.includes(rememberedAccount)) throw Error('Remembered login account changed');
 app = app.replace(rememberedAccount, addAccountRememberedAccount);
}
const legacyAddAccountCancelMethod = 'cancelAddAccount(){const t=window.ImgoAccountVault&&window.ImgoAccountVault.read()[0];if(t)return window.ImgoAccountVault.switchTo(t),window.location.replace(window.location.origin+window.location.pathname+"#/chat"),void window.location.reload();this.$router.push("/login")},';
const addAccountCancelMethod = 'cancelAddAccount(){const t=window.ImgoAccountVault&&window.ImgoAccountVault.read()[0];if(t)return window.ImgoAccountVault.switchTo(t),void window.location.reload();this.$router.push("/login")},';
app = app.replaceAll(legacyAddAccountCancelMethod, '');
app = app.replaceAll(addAccountCancelMethod, '');
const loginMethodsAnchor = 'methods:{handleLogin(){';
if (!app.includes(loginMethodsAnchor)) throw Error('Add-account login methods changed');
app = app.replace(loginMethodsAnchor, 'methods:{' + addAccountCancelMethod + 'handleLogin(){');
const legacyAddAccountUsernameAttrs = 'attrs:{type:"text","auto-complete":"off",autocomplete:t.isAddAccount?"one-time-code":"username",name:t.isAddAccount?"imgo-add-account":"username",placeholder:"请输入账号","prefix-icon":"el-icon-user"}';
const addAccountUsernameAttrs = 'attrs:{type:"text",autocomplete:t.isAddAccount?"one-time-code":"username",name:t.isAddAccount?"imgo-add-account":"username",placeholder:"请输入账号","prefix-icon":"el-icon-user"}';
app = app.replace(legacyAddAccountUsernameAttrs, addAccountUsernameAttrs);
if (!app.includes(addAccountUsernameAttrs)) {
 const usernameAttrs = 'attrs:{type:"text","auto-complete":"off",placeholder:"请输入账号","prefix-icon":"el-icon-user"}';
 if (!app.includes(usernameAttrs)) throw Error('Add-account username input changed');
 app = app.replace(usernameAttrs, addAccountUsernameAttrs);
}
const legacyAddAccountPasswordAttrs = 'attrs:{type:"password","auto-complete":"off",autocomplete:t.isAddAccount?"new-password":"current-password",name:t.isAddAccount?"imgo-add-password":"password",placeholder:"请输入密码","prefix-icon":"el-icon-lock"}';
const addAccountPasswordAttrs = 'attrs:{type:"password",autocomplete:t.isAddAccount?"new-password":"current-password",name:t.isAddAccount?"imgo-add-password":"password",placeholder:"请输入密码","prefix-icon":"el-icon-lock"}';
app = app.replace(legacyAddAccountPasswordAttrs, addAccountPasswordAttrs);
if (!app.includes(addAccountPasswordAttrs)) {
 const passwordAttrs = 'attrs:{type:"password","auto-complete":"off",placeholder:"请输入密码","prefix-icon":"el-icon-lock"}';
 if (!app.includes(passwordAttrs)) throw Error('Add-account password input changed');
 app = app.replace(passwordAttrs, addAccountPasswordAttrs);
}
// Isolate the theme to the management route shell.
const shell = 'ii=function(){var t=this,e=t._self._c;return e("div",{staticClass:"main-container"}';
if (!app.includes('staticClass:"main-container imgo-admin"')) {
 if (!app.includes(shell)) throw Error('Management shell changed; review theme adapter');
 app = app.replace(shell, shell.replace('main-container','main-container imgo-admin'));
}
// Element UI opens collapsed submenus with mouse hover. Phones have no hover,
// so keep a small piece of explicit state that exposes the selected submenu as
// a touch-friendly action tray above the bottom navigation.
const mobileAdminSubmenuRender = 'e("el-submenu",{key:s,attrs:{index:i.path}},[';
const responsiveAdminSubmenuRender = 'e("el-submenu",{key:s,class:{"imgo-mobile-submenu-open":t.mobileSubmenuPath===i.path},attrs:{index:i.path},nativeOn:{click:function(e){return t.handleMobileSubmenu(i,e)}}},[';
if (!app.includes(responsiveAdminSubmenuRender)) {
 if (!app.includes(mobileAdminSubmenuRender)) throw Error('Management submenu render changed');
 app = app.replace(mobileAdminSubmenuRender, responsiveAdminSubmenuRender);
}
const mobileAdminData = 'data(){return{dialogTableVisible:!1,unread:0,allContacts:[],isCollapse:!1,asideWidth:"200px",active:"",routes:[]}}';
const responsiveAdminData = 'data(){return{dialogTableVisible:!1,unread:0,allContacts:[],isCollapse:!1,asideWidth:"200px",active:"",routes:[],mobileSubmenuPath:""}}';
if (!app.includes(responsiveAdminData)) {
 if (!app.includes(mobileAdminData)) throw Error('Management shell data changed');
 app = app.replace(mobileAdminData, responsiveAdminData);
}
const mobileAdminMethods = 'methods:{handleResize(){window.innerWidth<900?this.isCollapse=!0:this.isCollapse=!1},handleMenuSelect(t){';
const responsiveAdminMethods = 'methods:{handleMobileSubmenu(t,e){if(window.innerWidth>760||!t.children||!t.children.length)return;if(e.target&&e.target.closest&&e.target.closest(".el-menu-item"))return void(this.mobileSubmenuPath="");e.preventDefault(),e.stopPropagation(),this.mobileSubmenuPath=this.mobileSubmenuPath===t.path?"":t.path},closeMobileSubmenu(){this.mobileSubmenuPath=""},handleResize(){this.mobileSubmenuPath="",window.innerWidth<900?this.isCollapse=!0:this.isCollapse=!1},handleMenuSelect(t){';
if (!app.includes(responsiveAdminMethods)) {
 if (!app.includes(mobileAdminMethods)) throw Error('Management shell methods changed');
 app = app.replace(mobileAdminMethods, responsiveAdminMethods);
}
const mobileAdminMounted = 'window.addEventListener("resize",this.handleResize)}';
const responsiveAdminMounted = 'window.addEventListener("resize",this.handleResize),window.addEventListener("click",this.closeMobileSubmenu)}';
if (!app.includes(responsiveAdminMounted)) {
 if (!app.includes(mobileAdminMounted)) throw Error('Management shell mounted hook changed');
 app = app.replace(mobileAdminMounted, responsiveAdminMounted);
}
const mobileAdminDestroyAnchor = responsiveAdminMounted + ',methods:';
const responsiveAdminDestroyAnchor = responsiveAdminMounted + ',beforeDestroy(){window.removeEventListener("resize",this.handleResize),window.removeEventListener("click",this.closeMobileSubmenu)},methods:';
if (!app.includes(responsiveAdminDestroyAnchor)) {
 if (!app.includes(mobileAdminDestroyAnchor)) throw Error('Management shell lifecycle boundary changed');
 app = app.replace(mobileAdminDestroyAnchor, responsiveAdminDestroyAnchor);
}
// A local brand asset avoids broken external/default logo URLs in the admin header.
const logo = 'src:t.globalConfig.sysInfo.logo,alt:"logo"';
if (!app.includes('e.target.src="/assets/img/imgo-mark.svg"')) app = app.replace(logo, 'src:t.globalConfig.sysInfo.logo,alt:"logo"},on:{error:function(e){e.target.onerror=null;e.target.src="/assets/img/imgo-mark.svg"}');

// Member list dates and quota controls: presentation only, original API untouched.
let members = read('public/assets/js/687.70d7eca3.js');
members = members.replace(/\/\* IMGO_MEMBER_BATCH_CREATE_BEGIN \*\/[\s\S]*?\/\* IMGO_MEMBER_BATCH_CREATE_END \*\//, '').replaceAll(',ImgoMemberBatchCreateDialog}', '}');
members = members.replaceAll('t("imgo-member-batch-create-dialog",{ref:"memberBatchCreate",on:{saved:e.handleChange}}),', '');
members = members.replaceAll('t("el-button",{attrs:{type:"success",plain:""},staticClass:"mr-15",on:{click:function(){return e.$refs.memberBatchCreate.open()}}},[e._v("批量创建账号")]),', '');
members = members.replace(/\/\* IMGO_MEMBER_GOOGLE_AUTH_BEGIN \*\/[\s\S]*?\/\* IMGO_MEMBER_GOOGLE_AUTH_END \*\//, '').replaceAll(',ImgoMemberGoogleAuthDialog', '').replaceAll('t("imgo-member-google-auth-dialog",{ref:"memberGoogleAuth"}),', '');
// Remove the member broadcast adapter from a previously generated source bundle.
members = members.replace('t("el-button",{attrs:{type:"primary",plain:""},staticClass:"mr-15",on:{click:function(){return e.$refs.memberBroadcast.open()}}},[e._v("群发")]),', '');
members = members.replace('t("el-button",{attrs:{type:"primary",plain:""},staticClass:"mr-15",on:{click:e.openMemberBroadcast}},[e._v("群发")]),', '');
const previousMemberBroadcastDialogStart = members.indexOf('t("el-dialog",{attrs:{title:"成员群发"');
if (previousMemberBroadcastDialogStart >= 0) {
 const previousMemberDialog = members.indexOf('t("el-dialog",{attrs:{title:e.currentUser.realname+" 的会话管理"', previousMemberBroadcastDialogStart);
 if (previousMemberDialog < 0) throw Error('Previous member broadcast dialog boundary changed');
 members = members.slice(0, previousMemberBroadcastDialogStart) + members.slice(previousMemberDialog);
}
members = members.replace(/,\/\* IMGO_MEMBER_BROADCAST_BEGIN \*\/d=\(function\(\)\{[\s\S]*?\/\* IMGO_MEMBER_BROADCAST_END \*\/,c=s\(1001\)/, ',d=n,c=s(1001)');
members = members.replace(/\/\* IMGO_MEMBER_BROADCAST_DIALOG_BEGIN \*\/[\s\S]*?\/\* IMGO_MEMBER_BROADCAST_DIALOG_END \*\//, '');
members = members.replaceAll(',ImgoMemberBroadcastDialog}', '}');
members = members.replaceAll('t("imgo-member-broadcast-dialog",{ref:"memberBroadcast"}),', '');
const legacyRoleForm = 't("el-form-item",{attrs:{label:"角色",prop:"role"}}';
const legacyRoleStart = members.indexOf(legacyRoleForm);
if (legacyRoleStart >= 0) {
 const legacyRoleEnd = members.indexOf('t("el-form-item",{attrs:{label:"状态",prop:"status"}}', legacyRoleStart);
 if (legacyRoleEnd < 0) throw Error('Legacy member role form boundary changed');
 members = members.slice(0, legacyRoleStart) + members.slice(legacyRoleEnd);
}
members = members.replace(/\/\* IMGO_MEMBER_ROLE_BEGIN \*\/[\s\S]*?\/\* IMGO_MEMBER_ROLE_END \*\//, '').replaceAll(',ImgoMemberRoleSelect}', '}');
members = members.replace(/\/\* IMGO_MEMBER_AGENT_SETTING_BEGIN \*\/[\s\S]*?\/\* IMGO_MEMBER_AGENT_SETTING_END \*\//, '').replaceAll(',ImgoMemberAgentSettingDialog}', '}');
members = members.replace(/\/\* IMGO_MEMBER_GOOGLE_AUTH_BEGIN \*\/[\s\S]*?\/\* IMGO_MEMBER_GOOGLE_AUTH_END \*\//, '').replaceAll(',ImgoMemberGoogleAuthDialog}', '}');
members = members.replaceAll('t("imgo-member-google-auth-dialog",{ref:"memberGoogleAuth"}),', '');
members = members.replaceAll(',ImgoMemberRoleSelect}', '}');
members = members.replaceAll('t("imgo-member-agent-setting-dialog",{ref:"memberAgentSetting",on:{saved:e.handleChange}}),', '');
members = members.replace(/\/\* IMGO_MEMBER_REMARK_BEGIN \*\/[\s\S]*?\/\* IMGO_MEMBER_REMARK_END \*\//, '').replaceAll(',ImgoMemberRemark}', '}');
members = members.replace(/\/\* IMGO_MEMBER_INVITE_CODE_BEGIN \*\/[\s\S]*?\/\* IMGO_MEMBER_INVITE_CODE_END \*\//, '').replaceAll(',ImgoMemberInviteCodeDialog', '').replaceAll('t("imgo-member-invite-code-dialog",{ref:"memberInviteCode"}),', '');
members = members.replace(/\/\* IMGO_INVITE_COPY_BEGIN \*\/[\s\S]*?\/\* IMGO_INVITE_COPY_END \*\//, '').replaceAll(',ImgoInviteCodeCopy', '');
members = members.replaceAll(',ImgoMemberRemark', '');
members = members.replaceAll(',ImgoMemberReferralFilter', '');
const compactMemberColumns = [
 ['prop:"user_id",label:"ID",sortable:"custom",width:"150"', 'prop:"user_id",label:"ID",sortable:"custom",width:"52"'],
 ['prop:"realname",label:"姓名",width:"120"', 'prop:"realname",label:"姓名",width:"78"'],
 ['prop:"account",label:"账号",width:"120"', 'prop:"account",label:"账号",width:"100"'],
 ['prop:"sex",label:"性别",sortable:"custom",width:"120"', 'prop:"sex",label:"性别",sortable:"custom",width:"68"'],
 ['label:"签到信息",width:"188"', 'label:"签到信息",width:"136"'],
 ['prop:"direct_invite_count",label:"直属下级人数",width:"126"', 'prop:"direct_invite_count",label:"直属下级人数",width:"92"'],
 ['prop:"team_count",label:"团队人数",width:"112"', 'prop:"team_count",label:"团队人数",width:"76"'],
 ['prop:"create_time",label:"注册时间",width:"140"', 'prop:"create_time",label:"注册时间",width:"132"'],
 ['prop:"last_login_time",label:"最后登录时间",width:"140"', 'prop:"last_login_time",label:"最后登录时间",width:"132"'],
 ['prop:"remark",label:"备注","min-width":"300"', 'prop:"remark",label:"备注","min-width":"120"'],
 ['prop:"status",label:"状态",width:"120"', 'prop:"status",label:"状态",width:"70"']
];
// The canonical chunk is reused on subsequent builds, so restore its original
// column anchors before stripping and recreating the injected columns.
for (const [oldCompact, original] of [
 ['prop:"sex",label:"性别",sortable:"custom",width:"58"', 'prop:"sex",label:"性别",sortable:"custom",width:"120"'],
 ['prop:"create_time",label:"注册时间",width:"120"', 'prop:"create_time",label:"注册时间",width:"140"'],
 ['prop:"last_login_time",label:"最后登录时间",width:"120"', 'prop:"last_login_time",label:"最后登录时间",width:"140"']
]) members = members.replace(oldCompact, original);
for (const [original, compact] of compactMemberColumns) members = members.replace(compact, original);

// The generated member chunk is also the input for later builds. Strip our
// previous adapter before applying it again so rebuilds remain idempotent.
const checkInModule = read('frontend/checkin-history.js');
const memberRoleModule = read('frontend/member-role-select.js');
const financeModule = read('frontend/member-finance-dialog.js');
const referralFilterModule = read('frontend/member-referral-filter.js');
const referralFilterSource = '/* IMGO_REFERRAL_FILTER_BEGIN */\n' + referralFilterModule + '\n/* IMGO_REFERRAL_FILTER_END */\n';
const referralFilterControl = 't("imgo-member-referral-filter",{attrs:{scope:e.params.referral_scope,"agent-mode":Number((e.$store.state.userInfo||{}).agent_mode)===1,"referrer-account":e.params.referrer_account,"mentor-only":Number(e.params.mentor_only)===1},on:{"update:scope":function(t){e.$set(e.params,"referral_scope",t)},"update:referrer-account":function(t){e.$set(e.params,"referrer_account",t)},"update:mentor-only":function(t){e.$set(e.params,"mentor_only",t?1:0)},search:function(){return e.handleChange()}}})';
const memberIPSearch = 't("el-input",{staticStyle:{width:"210px",maxWidth:"100%"},attrs:{placeholder:"输入 IP 地址",clearable:!0,maxlength:45,"aria-label":"成员 IP 搜索"},nativeOn:{keyup:function(t){if(t.key==="Enter")e.handleChange()}},on:{clear:function(){e.handleChange()}},model:{value:e.params.ip,callback:function(t){e.params.ip=t},expression:"params.ip"}},[t("el-button",{attrs:{slot:"append",icon:"el-icon-search","aria-label":"搜索 IP"},slot:"append",on:{click:e.handleChange}})],1)';
const memberIPAddresses = 't("el-table-column",{attrs:{label:"IP 地址","min-width":"220"},scopedSlots:e._u([{key:"default",fn:function(s){const addresses=new Map();for(const [field,label] of [["register_ip","注册"],["last_login_ip","登录"],["last_chat_ip","聊天"]]){const ip=String(s.row[field]||"").trim();if(!ip)continue;if(!addresses.has(ip))addresses.set(ip,[]);addresses.get(ip).push(label)}return addresses.size?Array.from(addresses,([ip,labels])=>t("div",{key:ip,staticStyle:{display:"flex",alignItems:"baseline",flexWrap:"wrap",gap:"0 8px",lineHeight:"18px"}},[t("span",{staticStyle:{color:"#64748b",fontSize:"11px"}},[e._v(labels.join(" / "))]),t("span",{attrs:{title:ip},staticStyle:{fontFamily:"monospace",overflowWrap:"anywhere"}},[e._v(ip)])])):[e._v("—")]}}])}),';
const memberIPMatches = 'e.params.ip?t("el-table-column",{attrs:{label:"匹配 IP",width:"155"},scopedSlots:e._u([{key:"default",fn:function(s){const labels={register_ip:"注册",last_login_ip:"登录",last_chat_ip:"聊天"};return[e._v((s.row.ip_matches||[]).map(key=>labels[key]).filter(Boolean).join("、")||"—")]}}])}):e._e(),';
const previousReferralFilterControl = 't("imgo-member-referral-filter",{attrs:{scope:e.params.referral_scope,"referrer-account":e.params.referrer_account},on:{"update:scope":function(t){e.$set(e.params,"referral_scope",t)},"update:referrer-account":function(t){e.$set(e.params,"referrer_account",t)},search:function(){return e.handleChange()}}})';
const previousAgentReferralFilterControl = 't("imgo-member-referral-filter",{attrs:{scope:e.params.referral_scope,"agent-mode":Number((e.$store.state.userInfo||{}).agent_mode)===1,"referrer-account":e.params.referrer_account},on:{"update:scope":function(t){e.$set(e.params,"referral_scope",t)},"update:referrer-account":function(t){e.$set(e.params,"referrer_account",t)},search:function(){return e.handleChange()}}})';
const financeAction = '(Number((e.$store.state.userInfo||{}).user_id)===1||(Number((e.$store.state.userInfo||{}).agent_mode)===1&&Number((e.$store.state.userInfo||{}).user_id)!==Number(s.row.user_id)))?t("div",{staticClass:"imgo-member-finance-actions"},[t("el-button",{attrs:{type:"text",size:"small"},on:{click:function(){return e.$refs.memberFinance.open(s.row,"recharge")}}},[e._v("充值")]),t("el-button",{attrs:{type:"text",size:"small"},on:{click:function(){return e.$refs.memberFinance.open(s.row,"debit")}}},[e._v("扣款")]),t("el-button",{attrs:{type:"text",size:"small"},on:{click:function(){return e.$refs.memberFinance.open(s.row,"withdraw")}}},[e._v("提现")])]):e._e()';
members = members.split(checkInModule + '\n').join('');
members = members.split(financeModule + '\n').join('');
members = members.replace(/\/\* IMGO_MEMBER_ROLE_BEGIN \*\/[\s\S]*?\/\* IMGO_MEMBER_ROLE_END \*\//, '');
members = members.replace(/\/\* IMGO_REFERRAL_FILTER_BEGIN \*\/[\s\S]*?\/\* IMGO_REFERRAL_FILTER_END \*\/\n?/, '');
members = members.replace(/\/\/ (?:Read-only Vue 2 dialog for the existing compiled member page\.|Vue 2 component embedded in the existing compiled member page\.)[\s\S]*?\n(?=s\.r\(t\))/, '');
members = members.split(referralFilterControl + ',').join('');
members = members.split(',' + referralFilterControl).join('');
members = members.split(previousReferralFilterControl + ',').join('');
members = members.split(',' + previousReferralFilterControl).join('');
members = members.split(previousAgentReferralFilterControl + ',').join('');
members = members.split(',' + memberIPSearch).join('');
members = members.split(memberIPMatches).join('');
members = members.split(memberIPAddresses).join('');
members = members.replaceAll('keywords:"",ip:"",order_field:', 'keywords:"",order_field:');
members = members.split(',' + previousAgentReferralFilterControl).join('');
members = members.replace(/params:\{page:1,limit:20,keywords:"",order_field:"",order_type:1,referral_scope:(?:"(?:direct|all)?"|Number\(\(this\.\$store\.state\.userInfo\|\|\{\}\)\.agent_mode\)===1\?"all":""),referrer_account:""(?:,mentor_only:0)?\}/, 'params:{page:1,limit:20,keywords:"",order_field:"",order_type:1}');
members = members.replaceAll('dialogue:o.Z,ImgoCheckInHistory,ImgoMemberFinanceDialog,ImgoMemberReferralFilter}', 'dialogue:o.Z,ImgoCheckInHistory,ImgoMemberFinanceDialog}');
// Remove a previously built finance component even when its source has changed.
members = members.replace(/\n?\/\/ Vue 2 dialog attached to each row's finance buttons on the legacy member page\.[\s\S]*?\n(?=s\.r\(t\))/, '');
members = members.split(financeAction + ',').join('');
members = members.replace(/fixed:"right",label:"操作",width:"(?:275|235|210|164)"/, 'fixed:"right",label:"操作",width:"180"');
members = members.replaceAll('dialogue:o.Z,ImgoCheckInHistory,ImgoMemberFinanceDialog}', 'dialogue:o.Z,ImgoCheckInHistory}');
members = members.replaceAll('t("imgo-member-finance-dialog",{ref:"memberFinance"}),', '');
members = members.replaceAll('dialogue:o.Z,ImgoCheckInHistory}', 'dialogue:o.Z}');
members = members.replaceAll('t("imgo-check-in-history",{ref:"checkinHistory"}),', '');
for (const key of ['create_time', 'last_login_time']) {
 const value = 's.row.' + key;
 const formatted = `(v=>!v?'—':/^\\d+$/.test(String(v))?new Date(Number(v)*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):v)(${value})`;
 members = members.replace(`e._s(${value})`, `e._s(${formatted})`);
}
// Normalize earlier generated member bundles, which may contain repeated summary injections.
const legacyCheckInColumn = 't("el-table-column",{attrs:{label:"签到信息",width:"188"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("div",{staticClass:"imgo-checkin-summary"},[t("span",{staticClass:"imgo-checkin-days"},[e._v("累计 "+e._s(s.row.checkin_days||0)+" 天")]),t("span",{staticClass:"imgo-checkin-status",class:s.row.checkin_today?"is-signed":"is-unsigned"},[e._v(s.row.checkin_today?"今日已签到":"今日未签到")])]),t("div",{staticClass:"imgo-checkin-last"},[e._v("最近："+e._s(s.row.checkin_last_date||"—"))])]}}])}),';
members = members.split(legacyCheckInColumn).join('');
const legacyCheckInDetail = '"edit"==e.formType?t("el-form-item",{attrs:{label:"签到信息"}},[t("div",{staticClass:"imgo-checkin-detail"},[e._v("累计 "+e._s(e.detail.checkin_days||0)+" 天 · "+(e.detail.checkin_today?"今日已签到":"今日未签到"))]),t("div",{staticClass:"imgo-checkin-last"},[e._v("最近签到："+e._s(e.detail.checkin_last_date||"—"))])]):e._e(),';
members = members.split(legacyCheckInDetail).join('');
// Read-only check-in summary and detailed history live in the existing member page.
const checkInColumnAnchor = 't("el-table-column",{attrs:{prop:"create_time",label:"注册时间"';
if (!members.includes(checkInColumnAnchor)) throw Error('Member table changed; review check-in column adapter');
const previousCheckInColumn = 't("el-table-column",{attrs:{label:"签到信息",width:"188"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("div",{staticClass:"imgo-checkin-summary"},[t("span",{staticClass:"imgo-checkin-days"},[e._v("累计 "+e._s(s.row.checkin_days||0)+" 天")]),t("span",{staticClass:"imgo-checkin-status",class:s.row.checkin_today?"is-signed":"is-unsigned"},[e._v(s.row.checkin_today?"今日已签到":"今日未签到")])]),t("div",{staticClass:"imgo-checkin-last"},[e._v("最近："+e._s(s.row.checkin_last_date||"—"))]),t("el-button",{staticClass:"imgo-checkin-open",attrs:{type:"text",size:"mini"},on:{click:function(){return e.$refs.checkinHistory.open(s.row)}}},[e._v("查看详情")])]}}])}),';
const memberFinancialColumns = 't("el-table-column",{attrs:{label:"余额",width:"108"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("span",{staticClass:"imgo-member-money is-balance"},[e._v("¥"+e._s((Number(s.row.balance_cents||0)/100).toFixed(2)))])]}}])}),t("el-table-column",{attrs:{label:"今日签到奖励",width:"118"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("span",{staticClass:"imgo-member-money",class:s.row.checkin_today?"is-today":"is-unsigned"},[e._v(s.row.checkin_today?"¥"+e._s((Number(s.row.checkin_today_reward_cents||0)/100).toFixed(2)):"未签到")])]}}])}),t("el-table-column",{attrs:{label:"累计签到奖励",width:"118"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("span",{staticClass:"imgo-member-money is-total"},[e._v("¥"+e._s((Number(s.row.checkin_total_reward_cents||0)/100).toFixed(2)))])]}}])}),';
const checkInColumn = 't("el-table-column",{attrs:{label:"签到信息",width:"188"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("div",{staticClass:"imgo-checkin-summary"},[t("span",{staticClass:"imgo-checkin-days"},[e._v("累计 "+e._s(s.row.checkin_days||0)+" 天")]),t("span",{staticClass:"imgo-checkin-status",class:s.row.checkin_today?"is-signed":"is-unsigned"},[e._v(s.row.checkin_today?"今日已签到":"今日未签到")])]),t("div",{staticClass:"imgo-checkin-last"},[e._v("最近："+e._s(s.row.checkin_last_date||"—"))]),t("el-button",{staticClass:"imgo-checkin-open",attrs:{type:"text",size:"mini"},on:{click:function(){return e.$refs.checkinHistory.open(s.row)}}},[e._v("每日奖励详情")])]}}])}),';
members = members.split(previousCheckInColumn).join('');
members = members.split(checkInColumn).join('');
members = members.split(memberFinancialColumns).join('');
members = members.replace(checkInColumnAnchor, memberFinancialColumns + checkInColumn + checkInColumnAnchor);
members = members.replace('prop:"invite_code",label:"邀请码",width:"82"', 'prop:"invite_code",label:"邀请码",width:"108"');
const referralColumns = 't("el-table-column",{attrs:{prop:"invite_code",label:"邀请码",width:"108"}}),t("el-table-column",{attrs:{prop:"direct_invite_count",label:"直属下级人数",width:"126"}}),t("el-table-column",{attrs:{prop:"team_count",label:"团队人数",width:"112"}}),';
const referralColumnsWithCopy = 't("el-table-column",{attrs:{label:"邀请码",width:"118"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("imgo-invite-code-copy",{attrs:{code:s.row.invite_code}})]}}])}),t("el-table-column",{attrs:{prop:"direct_invite_count",label:"直属下级人数",width:"126"}}),t("el-table-column",{attrs:{prop:"team_count",label:"团队人数",width:"112"}}),';
members = members.split(referralColumns).join('');
members = members.split(referralColumnsWithCopy).join('');
members = members.replace(checkInColumnAnchor, referralColumnsWithCopy + checkInColumnAnchor);
const checkInDetailAnchor = 't("el-form-item",{attrs:{label:"备注",prop:"remark"}';
// Keep the add-member field and method reproducible across repeated builds.
const parentInviteField = '"add"==e.formType?t("el-form-item",{attrs:{label:"上级邀请码",prop:"parent_invite_code"}},[t("el-input",{attrs:{maxlength:6,placeholder:"选填，填写后将验证上级是否存在",disabled:Number((e.$store.state.userInfo||{}).user_id)!==1&&Number((e.$store.state.userInfo||{}).agent_mode)===1},model:{value:e.detail.parent_invite_code,callback:function(t){e.$set(e.detail,"parent_invite_code",t)},expression:"detail.parent_invite_code"}})]):e._e(),';
members = members.split(parentInviteField).join('');
members = members.replace(checkInDetailAnchor, parentInviteField + checkInDetailAnchor);
const addMethodPattern = /(?:async )?addUser\(\)\{[\s\S]*?\},editUser\(e\)/;
if (!addMethodPattern.test(members)) throw Error('Member add method changed');
members = members.replace(addMethodPattern, read('frontend/member-add-method.js').trim() + ',editUser(e)');
if (!members.includes(checkInDetailAnchor)) throw Error('Member form changed; review check-in detail adapter');
const checkInDetail = '"edit"==e.formType?t("el-form-item",{attrs:{label:"签到信息"}},[t("div",{staticClass:"imgo-checkin-detail"},[e._v("累计 "+e._s(e.detail.checkin_days||0)+" 天 · "+(e.detail.checkin_today?"今日已签到":"今日未签到")+" · 今日奖励 ¥"+e._s((Number(e.detail.checkin_today_reward_cents||0)/100).toFixed(2))+" · 累计奖励 ¥"+e._s((Number(e.detail.checkin_total_reward_cents||0)/100).toFixed(2)))]),t("div",{staticClass:"imgo-checkin-last"},[e._v("最近签到："+e._s(e.detail.checkin_last_date||"—"))])]):e._e(),';
members = members.split(checkInDetail).join('');
members = members.replace(checkInDetailAnchor, checkInDetail + checkInDetailAnchor);
const referralDetail = '"edit"==e.formType?t("el-form-item",{attrs:{label:"邀请关系"}},[t("div",{staticClass:"imgo-referral-detail"},[e._v("邀请码："+e._s(e.detail.invite_code||"—")+" · 直属下级："+e._s(e.detail.direct_invite_count||0)+" 人 · 团队："+e._s(e.detail.team_count||0)+" 人")])]):e._e(),';
members = members.split(referralDetail).join('');
members = members.replace(checkInDetailAnchor, referralDetail + checkInDetailAnchor);
const memberComponentAnchor = 'n={components:{userSelect:l.Z,dialogue:o.Z},data(){';
if (!members.includes(memberComponentAnchor)) throw Error('Member component changed; review check-in dialog adapter');
members = members.replace(memberComponentAnchor, memberComponentAnchor.replace('dialogue:o.Z}', 'dialogue:o.Z,ImgoCheckInHistory}'));
const memberModuleAnchor = '4368:function(e,t,s){s.r(t)';
if (!members.includes(memberModuleAnchor)) throw Error('Member module changed; review check-in dialog adapter');
members = members.replace(memberModuleAnchor, '4368:function(e,t,s){' + checkInModule + '\ns.r(t)');
const memberDialogAnchor = 't("el-dialog",{attrs:{title:e.currentUser.realname+" 的会话管理"';
if (!members.includes(memberDialogAnchor)) throw Error('Member dialogs changed; review check-in dialog adapter');
members = members.replace(memberDialogAnchor, 't("imgo-check-in-history",{ref:"checkinHistory"}),' + memberDialogAnchor);
const financeColumnAnchor = 't("el-table-column",{attrs:{fixed:"right",label:"操作",width:"180"},scopedSlots:e._u([{key:"default",fn:function(s){return[';
if (!members.includes(financeColumnAnchor)) throw Error('Member operation column changed; review finance adapter');
members = members.replace(financeColumnAnchor, financeColumnAnchor.replace('width:"180"', 'width:"275"') + financeAction + ',');
members = members.replace('dialogue:o.Z,ImgoCheckInHistory}', 'dialogue:o.Z,ImgoCheckInHistory,ImgoMemberFinanceDialog}');
members = members.replace('t("imgo-check-in-history",{ref:"checkinHistory"}),', 't("imgo-check-in-history",{ref:"checkinHistory"}),t("imgo-member-finance-dialog",{ref:"memberFinance"}),');
members = members.replace('4368:function(e,t,s){' + checkInModule + '\n', '4368:function(e,t,s){' + checkInModule + '\n' + financeModule + '\n');
const memberAddButton = 't("el-button",{staticClass:"mr-15",on:{click:e.addUser}},[e._v("添加成员")])';
const memberBroadcastButton = 't("el-button",{attrs:{type:"primary",plain:""},staticClass:"mr-15",on:{click:function(){return e.$refs.memberBroadcast.open()}}},[e._v("群发")])';
const memberBatchButton = 't("el-button",{attrs:{type:"success",plain:""},staticClass:"mr-15",on:{click:function(){return e.$refs.memberBatchCreate.open()}}},[e._v("批量创建账号")])';
if (!members.includes(memberAddButton)) throw Error('Member toolbar changed; review referral filter adapter');
members = members.replace(memberAddButton, memberBroadcastButton + ',' + memberBatchButton + ',' + memberAddButton + ',' + memberIPSearch + ',' + referralFilterControl);
const memberLastLoginColumn = 't("el-table-column",{attrs:{prop:"last_login_time",label:"最后登录时间"';
if (!members.includes(memberLastLoginColumn)) throw Error('Member IP match column anchor changed');
members = members.replace(memberLastLoginColumn, memberIPAddresses + memberIPMatches + memberLastLoginColumn);
const memberParams = 'params:{page:1,limit:20,keywords:"",order_field:"",order_type:1}';
if (!members.includes(memberParams)) throw Error('Member filter state changed; review referral filter adapter');
members = members.replace(memberParams, 'params:{page:1,limit:20,keywords:"",ip:"",order_field:"",order_type:1,referral_scope:Number((this.$store.state.userInfo||{}).agent_mode)===1?"all":"",referrer_account:"",mentor_only:0}');
members = members.replace('dialogue:o.Z,ImgoCheckInHistory,ImgoMemberFinanceDialog}', 'dialogue:o.Z,ImgoCheckInHistory,ImgoMemberFinanceDialog,ImgoMemberReferralFilter}');
members = members.replace('4368:function(e,t,s){' + checkInModule + '\n' + financeModule + '\n', '4368:function(e,t,s){' + checkInModule + '\n' + financeModule + '\n' + referralFilterSource);
const memberBroadcastDialog = 't("imgo-member-broadcast-dialog",{ref:"memberBroadcast"}),';
if (!members.includes(memberDialogAnchor)) throw Error('Member broadcast dialog anchor changed');
members = members.replace(memberDialogAnchor, memberBroadcastDialog + memberDialogAnchor);
members = members.replace('4368:function(e,t,s){', '4368:function(e,t,s){/* IMGO_MEMBER_BROADCAST_DIALOG_BEGIN */'+read('frontend/member-broadcast-dialog.js')+'/* IMGO_MEMBER_BROADCAST_DIALOG_END */');
members = members.replaceAll('attrs:{min:0,max:1e3}', 'attrs:{min:-1,max:1e3}');
const passwordPatches = [
 ['min:6,max:16,message:"长度在 6 到 16 个字符"', 'min:6,max:30,message:"长度在 6 到 30 个字符"'],
 ['this.password.length>16', 'this.password.length>30'],
 ['请输入6-16个字符串的密码', '请输入6-30位密码']
];
for (const [from, to] of passwordPatches) {
 if (!members.includes(from) && !members.includes(to)) throw Error('Member password validation changed: ' + from);
 members = members.replaceAll(from, to);
}
const remarkColumn = 't("el-table-column",{attrs:{prop:"remark",label:"备注","min-width":"300"}})';
const editableRemarkColumn = 't("el-table-column",{attrs:{prop:"remark",label:"备注","min-width":"300"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("imgo-member-remark",{key:s.row.user_id,attrs:{row:s.row}})]}}])})';
if (!members.includes(editableRemarkColumn)) {
 if (!members.includes(remarkColumn)) throw Error('Remark column changed');
 members=members.replace(remarkColumn,editableRemarkColumn);
}
// Replace the full operation cell, retaining each original action and its permissions.
const operationsStart = members.indexOf('t("el-table-column",{attrs:{fixed:"right",label:"操作"');
const operationsEnd = members.indexOf('],1),t("div",{staticClass:"mt-15"}', operationsStart);
if (operationsStart < 0 || operationsEnd < 0) throw Error('Member operation column boundary changed');
members = members.slice(0,operationsStart) + read('frontend/member-actions.js').trim() + members.slice(operationsEnd);
for (const [from, to] of compactMemberColumns) {
 if (!members.includes(from) && !members.includes(to)) throw Error('Member column changed: ' + from);
 members = members.replace(from, to);
}
members=members.replace('4368:function(e,t,s){','4368:function(e,t,s){/* IMGO_MEMBER_REMARK_BEGIN */'+read('frontend/member-remark.js')+'/* IMGO_MEMBER_REMARK_END */');
members=members.replace('ImgoMemberReferralFilter}', 'ImgoMemberReferralFilter,ImgoMemberRemark}');
const inviteDialogAnchor = 't("imgo-member-finance-dialog",{ref:"memberFinance"}),';
if (!members.includes(inviteDialogAnchor)) throw Error('Member dialog insertion point changed');
members = members.replace(inviteDialogAnchor, inviteDialogAnchor + 't("imgo-member-invite-code-dialog",{ref:"memberInviteCode"}),');
members = members.replace('ImgoMemberReferralFilter,ImgoMemberRemark}', 'ImgoMemberReferralFilter,ImgoMemberRemark,ImgoMemberInviteCodeDialog}');
members = members.replace('4368:function(e,t,s){/* IMGO_MEMBER_REMARK_BEGIN */', '4368:function(e,t,s){/* IMGO_MEMBER_INVITE_CODE_BEGIN */'+read('frontend/member-invite-code.js')+'/* IMGO_MEMBER_INVITE_CODE_END *//* IMGO_MEMBER_REMARK_BEGIN */');
members = members.replace('ImgoMemberInviteCodeDialog}', 'ImgoMemberInviteCodeDialog,ImgoInviteCodeCopy}');
members = members.replace('4368:function(e,t,s){/* IMGO_MEMBER_INVITE_CODE_BEGIN */', '4368:function(e,t,s){/* IMGO_INVITE_COPY_BEGIN */'+read('frontend/member-invite-copy.js')+'/* IMGO_INVITE_COPY_END *//* IMGO_MEMBER_INVITE_CODE_BEGIN */');
if (!members.includes('/* IMGO_MEMBER_ROLE_BEGIN */')) {
 members = members.replace('4368:function(e,t,s){', '4368:function(e,t,s){/* IMGO_MEMBER_ROLE_BEGIN */'+memberRoleModule+'/* IMGO_MEMBER_ROLE_END */');
}
if (!members.includes('ImgoMemberRoleSelect}')) {
 members = members.replace('ImgoMemberInviteCodeDialog,ImgoInviteCodeCopy}', 'ImgoMemberInviteCodeDialog,ImgoInviteCodeCopy,ImgoMemberRoleSelect}');
}
members = members.replace('4368:function(e,t,s){', '4368:function(e,t,s){/* IMGO_MEMBER_AGENT_SETTING_BEGIN */'+read('frontend/member-agent-setting.js')+'/* IMGO_MEMBER_AGENT_SETTING_END */');
members = members.replace('ImgoMemberRoleSelect}', 'ImgoMemberRoleSelect,ImgoMemberAgentSettingDialog}');
members = members.replace('ImgoMemberAgentSettingDialog}', 'ImgoMemberAgentSettingDialog,ImgoMemberBroadcastDialog}');
members = members.replace('4368:function(e,t,s){', '4368:function(e,t,s){/* IMGO_MEMBER_GOOGLE_AUTH_BEGIN */'+read('frontend/member-google-auth.js')+'/* IMGO_MEMBER_GOOGLE_AUTH_END */');
members = members.replace('ImgoMemberBroadcastDialog}', 'ImgoMemberBroadcastDialog,ImgoMemberGoogleAuthDialog}');
members = members.replace('ImgoMemberGoogleAuthDialog}', 'ImgoMemberGoogleAuthDialog,ImgoMemberBatchCreateDialog}');
members = members.replace('4368:function(e,t,s){', '4368:function(e,t,s){/* IMGO_MEMBER_BATCH_CREATE_BEGIN */'+read('frontend/member-batch-create.js')+'/* IMGO_MEMBER_BATCH_CREATE_END */');
const agentDialogAnchor = 't("imgo-member-invite-code-dialog",{ref:"memberInviteCode"}),';
if (!members.includes(agentDialogAnchor)) throw Error('Mentor setting dialog insertion point changed');
members = members.replace(agentDialogAnchor, agentDialogAnchor + 't("imgo-member-agent-setting-dialog",{ref:"memberAgentSetting",on:{saved:e.handleChange}}),');
members = members.replace(agentDialogAnchor, agentDialogAnchor + 't("imgo-member-google-auth-dialog",{ref:"memberGoogleAuth"}),');
const googleAuthDialogAnchor = 't("imgo-member-google-auth-dialog",{ref:"memberGoogleAuth"}),';
if (!members.includes(googleAuthDialogAnchor)) throw Error('Member batch dialog insertion point changed');
members = members.replace(googleAuthDialogAnchor, googleAuthDialogAnchor + 't("imgo-member-batch-create-dialog",{ref:"memberBatchCreate",on:{saved:e.handleChange}}),');
const memberRoleColumn = 't("el-table-column",{attrs:{label:"角色",width:"132"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("imgo-member-role-select",{attrs:{row:s.row}})]}}])}),';
if (!members.includes(memberRoleColumn)) {
 const roleStart = members.indexOf('t("el-table-column",{attrs:{prop:"role",label:"角色"');
 const roleEnd = members.indexOf('t("el-table-column",{attrs:{label:"签到信息"', roleStart);
 if (roleStart < 0 || roleEnd < 0) throw Error('Member role column changed');
 members = members.slice(0, roleStart) + memberRoleColumn + members.slice(roleEnd);
}
const memberMentorColumn = 't("el-table-column",{attrs:{label:"导师",width:"170"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("div",{staticClass:"imgo-member-mentor"},[s.row.mentor_account?t("span",[e._v(e._s(s.row.mentor_account)+(s.row.mentor_name?" ("+e._s(s.row.mentor_name)+")":""))]):t("span",{staticClass:"is-unassigned"},[e._v("未分配")])])]}}])}),';
const memberParentColumn = 't("el-table-column",{attrs:{label:"直属上级",width:"170"},scopedSlots:e._u([{key:"default",fn:function(s){return[t("div",{staticClass:"imgo-member-parent"},[s.row.parent_account?t("span",[e._v(e._s(s.row.parent_account)+(s.row.parent_name?" ("+e._s(s.row.parent_name)+")":""))]):t("span",{staticClass:"is-unassigned"},[e._v("无上级")])])]}}])}),';
members = members.split(memberMentorColumn).join('');
members = members.split(memberParentColumn).join('');
if (!members.includes(memberRoleColumn)) throw Error('Member mentor column role anchor changed');
members = members.replace(memberRoleColumn, memberRoleColumn + memberMentorColumn + memberParentColumn);
write('public/assets/js/687.70d7eca3.js',members);
const membersHash=crypto.createHash('sha256').update(members).digest('hex').slice(0,12);
write(`public/assets/js/687.imgo${membersHash}.js`,members);
app=app.replace(/687:"(?:70d7eca3|imgo[a-f0-9]+)"/,`687:"imgo${membersHash}"`);
// Keep the notice popup switch in the existing System Settings form.
let settings = read('public/assets/js/789.34f6ec0f.js');
settings = settings.replace(/\/\* IMGO_SECURITY_SETTINGS_BEGIN \*\/[\s\S]*?\/\* IMGO_SECURITY_SETTINGS_END \*\//, '').replaceAll(',ImgoSecurityPanel}', '}');
settings = settings
 .replace('label:"自动添加客服"', 'label:"自动添加好友"')
 .replace('开启后，用户注册之后自动设置为专属客服。', '开启后，新注册用户会与分配的客服自动成为好友。')
 .replace('通过客服自动发送给新注册的人员', '成为好友后由客服私聊发送给新注册用户');
// Invitation URLs are generated elsewhere; keep only the registration mode selector here.
const invitePanelStart = ',e("div",{directives:[{name:"show",rawName:"v-show",value:2==t.sysInfo.regtype,expression:"sysInfo.regtype==2"}],staticClass:"mt-15"},[';
const invitePanelEnd = 'e("vue-qr",{ref:"qrCode",attrs:{text:t.inviteUrl,width:"200",height:"200",logoSrc:t.sysInfo.logo}})],1)';
const invitePanelFrom = settings.indexOf(invitePanelStart);
if (invitePanelFrom < 0) throw Error('Registration invitation panel changed');
const invitePanelTo = settings.indexOf(invitePanelEnd, invitePanelFrom);
if (invitePanelTo < 0) throw Error('Registration invitation panel end changed');
settings = settings.slice(0, invitePanelFrom) + settings.slice(invitePanelTo + invitePanelEnd.length);
const registrationRegionField = 'e("el-form-item",{attrs:{label:"注册地区",prop:"registrationRegion"}},[e("el-select",{model:{value:t.sysInfo.registrationRegion,callback:function(e){t.$set(t.sysInfo,"registrationRegion",e)},expression:"sysInfo.registrationRegion"}},[e("el-option",{attrs:{label:"不限地区",value:"all"}}),e("el-option",{attrs:{label:"仅中国 IP",value:"cn"}})],1),e("span",{staticClass:"ml-10 c-999 f-12"},[t._v("仅限制玩家注册")])],1),';
const registrationAuthAnchor = 'e("el-form-item",{attrs:{label:"注册认证",prop:"regauth"}}';
if (!settings.includes(registrationAuthAnchor)) throw Error('Registration settings form changed');
settings = settings.replace(registrationAuthAnchor, registrationRegionField + registrationAuthAnchor);
settings = settings.replace('registerInterval:0,regauth:', 'registerInterval:0,registrationRegion:"all",regauth:');
settings = settings.replace('秒，0表示不限制，防止用户无限注册，仅限单IP', '秒，同一 IP 的两次注册请求须至少间隔 5 秒');
const noticeDefaultAnchor = 'multipleLogin:"0"},chatInfo:';
if (!settings.includes(noticeDefaultAnchor)) throw Error('System settings defaults changed');
settings = settings.replace(noticeDefaultAnchor, 'multipleLogin:"0",noticePopup:"1",showScan:"1",showGroupQr:"1",clientDownloadUrl:""},chatInfo:');
const groupCreateDefaultAnchor = 'chatInfo:{simpleChat:!0,groupChat:!0,';
if (!settings.includes(groupCreateDefaultAnchor)) throw Error('Chat settings defaults changed');
settings = settings.replace(groupCreateDefaultAnchor, 'chatInfo:{simpleChat:!0,groupChat:!0,groupCreateRole:"mentor",');
const fileUploadDefaultAnchor = 'fileUpload:{disk:"local",aliyun:';
if (!settings.includes(fileUploadDefaultAnchor)) throw Error('File upload settings defaults changed');
settings = settings.replace(fileUploadDefaultAnchor, 'fileUpload:{disk:"local",directUpload:"0",aliyun:');
const aliyunDefaults = 'aliyun:{accessId:"",accessSecret:"",endpoint:"",bucket:"",url:""}';
if (!settings.includes(aliyunDefaults)) throw Error('Aliyun settings defaults changed');
settings = settings.replace(aliyunDefaults, 'aliyun:{accessId:"",accessSecret:"",endpoint:"",bucket:"",url:"",domain:""}');
const fileUploadConfigMerge = 'case"fileUpload":t.value&&(this.fileUpload=Object.assign(this.fileUpload,t.value));break;';
if (!settings.includes(fileUploadConfigMerge)) throw Error('File upload config merge changed');
settings = settings.replace(fileUploadConfigMerge, 'case"fileUpload":t.value&&(this.fileUpload=Object.assign(this.fileUpload,t.value),Object.prototype.hasOwnProperty.call(t.value,"directUpload")||(this.fileUpload.directUpload="aliyun"==this.fileUpload.disk?"1":"0"));break;');
const fileUploadDiskField = 'e("el-form-item",{attrs:{label:"储存位置",prop:"disk"}},[e("el-radio-group",{model:{value:t.fileUpload.disk,callback:function(e){t.$set(t.fileUpload,"disk",e)},expression:"fileUpload.disk"}},[e("el-radio",{attrs:{label:"local",border:""}},[t._v("本地")]),e("el-radio",{attrs:{label:"aliyun",border:""}},[t._v("阿里云")]),e("el-radio",{attrs:{label:"qiniu",border:""}},[t._v("七牛云")]),e("el-radio",{attrs:{label:"qcloud",border:""}},[t._v("腾讯云")])],1)],1),';
if (!settings.includes(fileUploadDiskField)) throw Error('File upload disk field changed');
const directUploadSwitch = 'e("el-form-item",{attrs:{label:"客户端直传 OSS",prop:"directUpload"}},[e("el-switch",{attrs:{"active-value":"1","inactive-value":"0",disabled:"aliyun"!=t.fileUpload.disk},model:{value:t.fileUpload.directUpload,callback:function(e){t.$set(t.fileUpload,"directUpload",e)},expression:"fileUpload.directUpload"}}),e("div",{staticClass:"c-999 f-12"},[t._v("开启后，新版 H5 和后台直接上传 ESA，旧版客户端的服务端上传也统一走 ESA；需先绑定 OSS 并配置允许站点域名 POST 的跨域规则。")])],1),';
settings = settings.replace(fileUploadDiskField, fileUploadDiskField + directUploadSwitch);
const aliyunURLField = 'e("div",[e("span",{staticClass:"mr-10 c-999 f-12"},[t._v("url")]),t._v(" "),e("el-input",{attrs:{placeholder:"请输入阿里云OSS平台的域名"},model:{value:t.fileUpload.aliyun.url,callback:function(e){t.$set(t.fileUpload.aliyun,"url",e)},expression:"fileUpload.aliyun.url"}})],1)';
if (!settings.includes(aliyunURLField)) throw Error('Aliyun URL field changed');
const aliyunESAField = 'e("div",[e("span",{staticClass:"mr-10 c-999 f-12"},[t._v("ESA/CNAME")]),t._v(" "),e("el-input",{attrs:{placeholder:"https://oss.example.com"},model:{value:t.fileUpload.aliyun.domain,callback:function(e){t.$set(t.fileUpload.aliyun,"domain",e)},expression:"fileUpload.aliyun.domain"}}),e("div",{staticClass:"c-999 f-12"},[t._v("已绑定当前 OSS Bucket 的 ESA HTTPS 自定义域名；直传开启时必填")])],1)';
settings = settings.replace(aliyunURLField, aliyunURLField + ',' + aliyunESAField);
const settingsLogoUpload = 'attrs:{headers:t.getToken,action:t.getUrl,"show-file-list":!1,"on-success":t.uploadSuccess,"on-change":t.change,"before-upload":t.beforeAvatarUpload}';
const settingsLogoDirectUpload = 'attrs:{headers:t.getToken,action:t.getUrl,"http-request":t.imgoUploadImageRequest,"show-file-list":!1,"on-success":t.uploadSuccess,"on-change":t.change,"before-upload":t.beforeAvatarUpload}';
if (!settings.includes(settingsLogoUpload)) throw Error('System logo upload anchor changed');
settings = settings.replace(settingsLogoUpload, settingsLogoDirectUpload);
const settingsIconUpload = 'attrs:{headers:t.getToken,action:t.getUrl,"show-file-list":!1,"on-success":t.iconUploadSuccess.bind(null,n)}';
const settingsIconDirectUpload = 'attrs:{headers:t.getToken,action:t.getUrl,"http-request":t.imgoUploadImageRequest,"show-file-list":!1,"on-success":t.iconUploadSuccess.bind(null,n)}';
if (!settings.includes(settingsIconUpload)) throw Error('System navigation icon upload anchor changed');
settings = settings.replace(settingsIconUpload, settingsIconDirectUpload);
const settingsMethodsAnchor = 'methods:{initConfig(){';
if (!settings.includes(settingsMethodsAnchor)) throw Error('System settings methods anchor changed');
settings = settings.replace(settingsMethodsAnchor, 'methods:{imgoUploadImageRequest(t){if(!window.imgoAdminElementUpload){const e=new Error("上传组件未初始化");return t.onError&&t.onError(e),Promise.reject(e)}return window.imgoAdminElementUpload(t,"uploadImage")},initConfig(){');
const groupChatField = 'e("el-form-item",{attrs:{label:"允许用户建群",prop:"groupChat"}},[e("el-switch",{attrs:{"active-value":"1","inactive-value":"0"},model:{value:t.chatInfo.groupChat,callback:function(e){t.$set(t.chatInfo,"groupChat",e)},expression:"chatInfo.groupChat"}}),e("span",{staticClass:"ml-10 c-999 f-12"},[t._v("关闭后，用户将无法创建群聊")])],1),';
if (!settings.includes(groupChatField)) throw Error('Group chat setting field changed');
const groupCreateRoleField = 'e("el-form-item",{attrs:{label:"建群权限",prop:"groupCreateRole"}},[e("el-radio-group",{model:{value:t.chatInfo.groupCreateRole,callback:function(e){t.$set(t.chatInfo,"groupCreateRole",e)},expression:"chatInfo.groupCreateRole"}},[e("el-radio",{attrs:{label:"mentor",border:""}},[t._v("仅超管和导师")]),e("el-radio",{attrs:{label:"all",border:""}},[t._v("所有用户")])],1),e("div",{staticClass:"c-999 f-12"},[t._v("普通用户尝试创建群聊时会提示权限不足")])],1),';
settings = settings.replace(groupChatField, groupChatField + groupCreateRoleField);
const noticeFormAnchor = 'e("el-form-item",{attrs:{label:"系统状态",prop:"state"}';
if (!settings.includes(noticeFormAnchor)) throw Error('System settings form changed');
const noticeSwitch = 'e("el-form-item",{attrs:{label:"系统公告滚动条",prop:"noticePopup"}},[e("el-switch",{attrs:{"active-value":"1","inactive-value":"0"},model:{value:t.sysInfo.noticePopup,callback:function(e){t.$set(t.sysInfo,"noticePopup",e)},expression:"sysInfo.noticePopup"}}),e("span",{staticClass:"ml-10 c-999 f-12"},[t._v("开启后，聊天页面顶部滚动显示最新系统公告")])],1),';
const visibilitySwitch = (label, prop, hint) => `e("el-form-item",{attrs:{label:"${label}",prop:"${prop}"}},[e("el-switch",{attrs:{"active-value":"1","inactive-value":"0"},model:{value:t.sysInfo.${prop},callback:function(e){t.$set(t.sysInfo,"${prop}",e)},expression:"sysInfo.${prop}"}}),e("span",{staticClass:"ml-10 c-999 f-12"},[t._v("${hint}")])],1),`;
const scanSwitch = visibilitySwitch('显示扫一扫', 'showScan', '控制“我的”常用功能和消息页右上角＋菜单中的扫一扫');
const groupQrSwitch = visibilitySwitch('显示群二维码', 'showGroupQr', '控制群聊信息页的群二维码入口');
const clientDownloadField = 'e("el-form-item",{attrs:{label:"客户端下载地址",prop:"clientDownloadUrl"}},[e("el-input",{attrs:{placeholder:"https://example.com/download",maxlength:2048,clearable:true},model:{value:t.sysInfo.clientDownloadUrl,callback:function(e){t.$set(t.sysInfo,"clientDownloadUrl",e)},expression:"sysInfo.clientDownloadUrl"}}),e("div",{staticClass:"c-999 f-12"},[t._v("支持 HTTP/HTTPS；客户端下载入口将跳转至此地址，留空使用默认下载页面")])],1),';
settings = settings.replace(noticeFormAnchor, clientDownloadField + noticeSwitch + scanSwitch + groupQrSwitch + noticeFormAnchor);
const autoGroupLimitInput = 'e("el-input-number",{attrs:{min:5,max:1e3},model:{value:t.chatInfo.autoAddGroup.userMax';
if (!settings.includes(autoGroupLimitInput)) throw Error('Automatic group size input changed');
settings = settings.replace(autoGroupLimitInput, autoGroupLimitInput.replace('min:5,max:1e3', 'min:5,max:1e4'));
const autoGroupDefaults = 'autoAddGroup:{status:0,userMax:"",owner_uid:"",owner_info:[],name:""}';
if (!settings.includes(autoGroupDefaults)) throw Error('Automatic group defaults changed');
settings = settings.replace(autoGroupDefaults, 'autoAddGroup:{status:0,mode:"create",group_id:0,userMax:"",owner_uid:"",owner_info:[],name:""}');
const autoGroupDetails = 'e("div",{directives:[{name:"show",rawName:"v-show",value:"1"==t.chatInfo.autoAddGroup.status,expression:"chatInfo.autoAddGroup.status==\'1\'"}]},[';
if (!settings.includes(autoGroupDetails)) throw Error('Automatic group details changed');
settings = settings.replace(autoGroupDetails, autoGroupDetails + 'e("imgo-auto-group-picker",{attrs:{value:t.chatInfo.autoAddGroup},on:{input:function(e){t.$set(t.chatInfo,"autoAddGroup",e)}}}),');
const autoGroupNameRow = 'e("div",{staticClass:"mt-10"},[e("span",{staticClass:"c-999 f-12"},[t._v("群聊名称")])';
if (!settings.includes(autoGroupNameRow)) throw Error('Automatic group name row changed');
settings = settings.replace(autoGroupNameRow, 'e("div",{directives:[{name:"show",rawName:"v-show",value:"existing"!=t.chatInfo.autoAddGroup.mode,expression:"chatInfo.autoAddGroup.mode!==\'existing\'"}],staticClass:"mt-10"},[e("span",{staticClass:"c-999 f-12"},[t._v("群聊名称")])');
const autoGroupOwnerRow = 'e("div",{staticClass:"lz-flex mt-10"},[e("span",{staticClass:"c-999 f-12"},[t._v("默认群主：")])';
if (!settings.includes(autoGroupOwnerRow)) throw Error('Automatic group owner row changed');
settings = settings.replace(autoGroupOwnerRow, 'e("div",{directives:[{name:"show",rawName:"v-show",value:"existing"!=t.chatInfo.autoAddGroup.mode,expression:"chatInfo.autoAddGroup.mode!==\'existing\'"}],staticClass:"lz-flex mt-10"},[e("span",{staticClass:"c-999 f-12"},[t._v("默认群主：")])');
const autoGroupLimitHint = 'e("span",{staticClass:"ml-10 c-999 f-12"},[t._v("达到上限后自动创建新的群聊")])';
if (!settings.includes(autoGroupLimitHint)) throw Error('Automatic group limit hint changed');
settings = settings.replace(autoGroupLimitHint, 'e("span",{staticClass:"ml-10 c-999 f-12"},[t._v(t._s("existing"==t.chatInfo.autoAddGroup.mode?"达到上限后停止自动加入，并返回明确提示":"达到上限后自动创建新的群聊"))])');
const settingsModuleAnchor = '3585:function(t,e,r){"use strict";';
if (!settings.includes(settingsModuleAnchor)) throw Error('System settings module anchor changed');
settings = settings.replace(settingsModuleAnchor, settingsModuleAnchor + '/* IMGO_AUTO_GROUP_EXISTING_BEGIN */'+read('frontend/auto-group-existing.js')+'/* IMGO_AUTO_GROUP_EXISTING_END *//* IMGO_SECURITY_SETTINGS_BEGIN */'+read('frontend/security-settings.js')+'/* IMGO_SECURITY_SETTINGS_END *//* IMGO_SYSTEM_ALERT_BEGIN */'+read('frontend/system-alert-settings.js')+'/* IMGO_SYSTEM_ALERT_END *//* IMGO_CHECKIN_SETTINGS_BEGIN */'+read('frontend/check-in-settings.js')+'/* IMGO_CHECKIN_SETTINGS_END *//* IMGO_WITHDRAWAL_SETTINGS_BEGIN */'+read('frontend/withdrawal-settings.js')+'/* IMGO_WITHDRAWAL_SETTINGS_END */');
const settingsComponentsAnchor = 'components:{VueQr:l(),userSelect:c.Z}';
if (!settings.includes(settingsComponentsAnchor)) throw Error('System settings components changed');
settings = settings.replace(settingsComponentsAnchor, 'components:{VueQr:l(),userSelect:c.Z,ImgoAutoGroupPicker,ImgoSecurityPanel,ImgoSystemAlertPanel,ImgoCheckInSettingsPanel,ImgoWithdrawalSettingsPanel}');
const settingsTabsEnd = '],2)],1)],1)],1)},o=[]';
if (!settings.includes(settingsTabsEnd)) throw Error('System settings tabs boundary changed');
const securityTab = 'Number((t.$store.state.userInfo||{}).user_id)===1?e("el-tab-pane",[e("span",{attrs:{slot:"label"},slot:"label"},[e("i",{staticClass:"el-icon-lock"}),t._v(" 安全设置")]),e("imgo-security-panel")],1):t._e()';
const systemAlertTab = 'Number((t.$store.state.userInfo||{}).user_id)===1?e("el-tab-pane",[e("span",{attrs:{slot:"label"},slot:"label"},[e("i",{staticClass:"el-icon-bell"}),t._v(" 系统报警")]),e("imgo-system-alert-panel")],1):t._e()';
const checkInSettingsTab = 'e("el-tab-pane",[e("span",{attrs:{slot:"label"},slot:"label"},[e("i",{staticClass:"el-icon-date"}),t._v(" 签到设置")]),e("imgo-check-in-settings-panel")],1)';
const withdrawalSettingsTab = 'Number((t.$store.state.userInfo||{}).user_id)===1?e("el-tab-pane",[e("span",{attrs:{slot:"label"},slot:"label"},[e("i",{staticClass:"el-icon-wallet"}),t._v(" 提现设置")]),e("imgo-withdrawal-settings-panel")],1):t._e()';
settings = settings.replace(settingsTabsEnd, '],2)],1),'+checkInSettingsTab+','+withdrawalSettingsTab+','+securityTab+','+systemAlertTab+'],1)],1)},o=[]');
const settingsRenderStart = 'var n=function(){var t=this,e=t._self._c;return ';
const mentorSettingsRender = 'var n=function(){var t=this,e=t._self._c;if(Number((t.$store.state.userInfo||{}).agent_mode)===1)return e("div",{staticClass:"m-20"},[e("el-tabs",{attrs:{type:"border-card"}},['+checkInSettingsTab+'],1)],1);return ';
if (!settings.includes(settingsRenderStart)) throw Error('System settings render entry changed');
settings = settings.replace(settingsRenderStart, mentorSettingsRender);
const settingsMounted = 'mounted(){this.initConfig(),this.resetInviteUrl()}';
if (!settings.includes(settingsMounted)) throw Error('System settings mount hook changed');
settings = settings.replace(settingsMounted, 'mounted(){Number((this.$store.state.userInfo||{}).agent_mode)!==1&&(this.initConfig(),this.resetInviteUrl())}');
const settingsHash = crypto.createHash('sha256').update(settings).digest('hex').slice(0,12);
write(`public/assets/js/789.imgo${settingsHash}.js`, settings);
if (!/789:"(?:34f6ec0f|imgo[a-f0-9]+)"/.test(app)) throw Error('System settings chunk hash map changed');
app = app.replace(/789:"(?:34f6ec0f|imgo[a-f0-9]+)"/, `789:"imgo${settingsHash}"`);
// Quick-chat dialog: semantic trigger, visible close control and viewport sizing.
app = app.replace('"custom-class":"sideMenu-message","show-close":!1', '"custom-class":"sideMenu-message",title:"消息中心","show-close":!0');
app = app.replace('e("span",{staticClass:"message",on:{click:function(e){return t.showMessageBox()}}}', 'e("button",{staticClass:"message imgo-message-trigger",attrs:{type:"button",title:"消息中心","aria-label":"打开消息中心"},on:{click:function(e){return t.showMessageBox()}}}');
// Keep config structurally valid across bootstrap, cached data and socket patches.
const configBegin = '/* IMGO_CONFIG_BEGIN */', configEnd = '/* IMGO_CONFIG_END */';
if (app.includes(configBegin)) app = app.slice(0, app.indexOf(configBegin)) + app.slice(app.indexOf(configEnd) + configEnd.length);
if (!app.includes('const Li=')) throw Error('Config store anchor changed');
app = app.replace('const Li=', configBegin + '\n' + read('frontend/config-state.js') + '\n' + read('frontend/rbac-menu.js') + '\n' + read('frontend/withdrawal-notifier.js') + '\n' + configEnd + 'const Li=');
const installedWithdrawalNotifier = 'var Di=new v.ZP.Store({state:Li,mutations:Ui,actions:Oi});imgoInstallWithdrawalNotifier(Di);var Pi=';
const plainVuexStore = 'var Di=new v.ZP.Store({state:Li,mutations:Ui,actions:Oi}),Pi=';
app = app.replace(installedWithdrawalNotifier, plainVuexStore);
if (!app.includes(plainVuexStore)) throw Error('Vuex store notification anchor changed');
app = app.replace(plainVuexStore, installedWithdrawalNotifier);
const configPatches = [
 ['globalConfig:[],wsStatus:', 'globalConfig:imgoNormalizeConfig(null),wsStatus:'],
 ['setGlobalConfig(t,e){t.globalConfig=e}', 'setGlobalConfig(t,e){t.globalConfig=imgoNormalizeConfig(e,t.globalConfig);o().set("globalConfig",t.globalConfig)}'],
 ['e&&(document.title=e.sysInfo.name,this.$store.commit("setGlobalConfig",e))', 'e&&(this.$store.commit("setGlobalConfig",e),document.title=this.$store.state.globalConfig.sysInfo.name)'],
 ['let e=o().get("globalConfig"),s=e.demon_mode', 'let e=imgoNormalizeConfig(o().get("globalConfig")),s=e.demon_mode'],
 ['0==i.code&&(o().set("globalConfig",i.data),t("setGlobalConfig",i.data),e(i))', '0==i.code?(i.data=imgoNormalizeConfig(i.data),t("setGlobalConfig",i.data),e(i)):e(i)'],
 ['0!=t.data.sysInfo.state||this.$router.push', '0!=t.code||!t.data||0!=t.data.sysInfo.state||this.$router.push']
];
for (const [from,to] of configPatches) {
 if (!app.includes(from) && !app.includes(to)) throw Error('Config adapter anchor changed: '+from);
 if (!app.includes(to)) app = app.replace(from,to);
}
// Invalidate the async management chunk in browsers that previously loaded it.
const chunkHash = crypto.createHash('sha256').update(text).digest('hex').slice(0, 12);
const hashPattern = /585:"(?:dea7864f|imgo[a-f0-9]+)"/;
if (!hashPattern.test(app)) throw Error('Management chunk hash map changed');
app = app.replace(hashPattern, `585:"imgo${chunkHash}"`);
write(`public/assets/js/585.imgo${chunkHash}.js`, text);
write('public/assets/js/app.85372e4e.js', app);
write('public/assets/css/imgo-maintenance.css', read('frontend/maintenance.css') + '\n' + read('frontend/admin-theme.css') + '\n' + read('frontend/message-panel.css') + '\n' + read('frontend/bank-panel.css') + '\n' + read('frontend/identity-panel.css') + '\n' + read('frontend/finance-orders.css') + '\n' + read('frontend/member-finance.css') + '\n' + read('frontend/member-agent-setting.css') + '\n' + read('frontend/member-batch-create.css') + '\n' + read('frontend/chat-design.css') + '\n' + read('frontend/chat-account-switcher.css') + '\n' + read('frontend/login-mobile.css') + '\n' + read('frontend/role-panel.css') + '\n' + read('frontend/audit-panel.css') + '\n' + read('frontend/google-auth.css') + '\n' + read('frontend/system-alert.css') + '\n' + read('frontend/check-in-settings.css') + '\n' + read('frontend/withdrawal-settings.css') + '\n' + read('frontend/mobile-compat.css') + '\n' + read('frontend/chat-message-comfort.css'));
let index = read('public/index.html');
const version = crypto.createHash('sha256').update(app+text+members+managementGroups+read('frontend/maintenance.css')+read('frontend/admin-theme.css') + '\n' + read('frontend/message-panel.css') + '\n' + read('frontend/bank-panel.css') + '\n' + read('frontend/identity-panel.css') + '\n' + read('frontend/finance-orders.css') + '\n' + read('frontend/member-finance.css') + '\n' + read('frontend/member-agent-setting.css') + '\n' + read('frontend/member-batch-create.css') + '\n' + read('frontend/chat-design.css') + '\n' + read('frontend/chat-account-switcher.css') + '\n' + read('frontend/login-mobile.css') + '\n' + read('frontend/role-panel.css') + '\n' + read('frontend/audit-panel.css') + '\n' + read('frontend/google-auth.css') + '\n' + read('frontend/system-alert.css') + '\n' + read('frontend/check-in-settings.css') + '\n' + read('frontend/withdrawal-settings.css') + '\n' + read('frontend/mobile-compat.css') + '\n' + read('frontend/chat-message-comfort.css')).digest('hex').slice(0,12);
index = index.replace(/assets\/js\/app\.85372e4e\.js(?:\?v=[a-z0-9]+)?/g, `assets/js/app.85372e4e.js?v=${version}`);
index = index.replace(/<link[^>]*href="assets\/css\/imgo-maintenance.css[^>]*>/g, '');
index = index.replace('</head>', `<link href="assets/css/imgo-maintenance.css?v=${version}" rel="stylesheet"></head>`);
write('public/index.html', index);
for (const [prefix, keep] of [
 ['173.imgo', `173.imgo${managementGroupsHash}.js`],
 ['585.imgo', `585.imgo${chunkHash}.js`],
 ['687.imgo', `687.imgo${membersHash}.js`],
 ['789.imgo', `789.imgo${settingsHash}.js`]
]) {
 for (const file of fs.readdirSync(path.join(root, 'public/assets/js'))) {
  if (file.startsWith(prefix) && file.endsWith('.js') && file !== keep) fs.unlinkSync(path.join(root, 'public/assets/js', file));
 }
}
console.log('Built management maintenance panel', version);
