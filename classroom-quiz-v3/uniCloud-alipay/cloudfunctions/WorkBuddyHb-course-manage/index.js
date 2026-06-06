'use strict';
const db = uniCloud.database()
const P = 'WorkBuddyHb_'

exports.main = async (event) => {
  switch (event.action) {
    case 'create': return await create(event)
    case 'list': return await list()
    case 'get': return await get(event)
    case 'delete': return await del(event)
    case 'checkBeforeDelete': return await checkDel(event)
    default: return { code:1, message:'未知操作' }
  }
}

async function create({ name }) {
  if (!name || !name.trim()) return { code:1, message:'课程名称不能为空' }
  const exist = await db.collection(P+'courses').where({ name: name.trim() }).get()
  if (exist.data.length > 0) return { code:1, message:'课程名称已存在' }
  const res = await db.collection(P+'courses').add({ name: name.trim(), studentCount:0, createdAt: Date.now() })
  return { code:0, message:'创建成功', courseId: res.id }
}

async function list() {
  const res = await db.collection(P+'courses').orderBy('createdAt','desc').get()
  const courses = []
  for (const c of res.data) {
    const roster = await db.collection(P+'rosters').where({ courseId:c._id }).get()
    courses.push({ _id:c._id, name:c.name, studentCount: roster.data.length>0 ? (roster.data[0].studentCount||0) : 0, createdAt:c.createdAt })
  }
  return { code:0, data:courses }
}

async function get({ courseId }) {
  if (!courseId) return { code:1, message:'缺少课程ID' }
  const res = await db.collection(P+'courses').doc(courseId).get()
  if (res.data.length===0) return { code:1, message:'课程不存在' }
  return { code:0, data:res.data[0] }
}

async function checkDel({ courseId }) {
  if (!courseId) return { code:1 }
  const cr = await db.collection(P+'courses').doc(courseId).get()
  if (cr.data.length===0) return { code:1 }
  const qc = await db.collection(P+'quizzes').where({ courseId }).count()
  const rr = await db.collection(P+'rosters').where({ courseId }).get()
  const sc = rr.data.length>0 ? (rr.data[0].studentCount||0) : 0
  return { code:0, data:{ courseName:cr.data[0].name, quizCount:qc.total||0, studentCount:sc } }
}

async function del({ courseId }) {
  if (!courseId) return { code:1, message:'缺少课程ID' }
  await db.collection(P+'courses').doc(courseId).remove()
  await db.collection(P+'rosters').where({ courseId }).remove()
  const quizzes = await db.collection(P+'quizzes').where({ courseId }).get()
  for (const q of quizzes.data) {
    await db.collection(P+'submissions').where({ quizId:q._id }).remove()
  }
  await db.collection(P+'quizzes').where({ courseId }).remove()
  return { code:0, message:'删除成功' }
}
