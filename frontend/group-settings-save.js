const groupSettingsData = component.data;
component.data = function () {
  return Object.assign({}, groupSettingsData.call(this), {
    imgoSavedGroupSettings: {},
    imgoGroupSettingsReady: false,
    imgoGroupSettingsSaving: false
  });
};

component.created = async function () {
  try {
    const result = await this.$api.imApi.getGroupInfoAPI({group_id: this.contact.id});
    if (Number(result.code) !== 0 || !result.data) throw new Error(result.msg || '读取群设置失败');
    if (this._isDestroyed) return;

    const settings = result.data.setting || {};
    const draft = {};
    for (const key of ['manage', 'manager_invite', 'profile', 'history']) {
      draft[key] = String(Number(settings[key]) === 1 || (key === 'history' && settings[key] == null) ? 1 : 0);
    }
    const mute = Number(settings.nospeak);
    draft.nospeak = String(mute === 1 || mute === 2 ? mute : 0);
    this.groupInfo = result.data;
    this.setting = {...draft};
    this.imgoSavedGroupSettings = draft;
    this.imgoGroupSettingsReady = true;
  } catch (error) {
    if (!this._isDestroyed) this.$message.error(error.message || '读取群设置失败');
  }
};

component.methods.groupSetting = async function (key, value) {
  if (!this.imgoGroupSettingsReady || this.imgoGroupSettingsSaving) return;
  this.imgoGroupSettingsSaving = true;
  try {
    const result = await this.$api.imApi.groupSettingAPI({
      id: this.contact.id,
      setting: {[key]: value}
    });
    if (Number(result.code) !== 0) throw new Error(result.msg || '群设置保存失败');
    if (!this._isDestroyed) this.$set(this.imgoSavedGroupSettings, key, value);
  } catch (error) {
    if (this._isDestroyed) return;
    this.$set(this.setting, key, this.imgoSavedGroupSettings[key]);
    this.$message.error(error.message || '群设置保存失败');
  } finally {
    if (!this._isDestroyed) this.imgoGroupSettingsSaving = false;
  }
};
