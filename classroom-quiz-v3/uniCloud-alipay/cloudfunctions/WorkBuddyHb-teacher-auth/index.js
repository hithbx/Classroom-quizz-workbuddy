'use strict';
const db = uniCloud.database()
const P = 'WorkBuddyHb_'

exports.main = async (event) => {
  const { action, password } = event
  if (action === 'login') {
    const cfg = await db.collection(P + 'config').where({ key: 'teacher_password' }).get()
    if (cfg.data.length === 0) {
      await db.collection(P + 'config').add({ key: 'teacher_password', value: 'hbx718828' })
      return { code: 0, message: '默认密码已初始化', token: 't_' + Date.now() }
    }
    if (password === cfg.data[0].value) {
      return { code: 0, message: '登录成功', token: 't_' + Date.now() }
    }
    return { code: 1, message: '密码错误' }
  }
  return { code: 1, message: '未知操作' }
}
