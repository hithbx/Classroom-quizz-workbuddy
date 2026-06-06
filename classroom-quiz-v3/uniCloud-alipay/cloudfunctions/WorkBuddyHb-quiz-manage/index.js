'use strict';
const db = uniCloud.database()
const P = 'WorkBuddyHb_'

exports.main = async (event) => {
  switch (event.action) {
    case 'publish': return await publish(event)
    case 'get': return await get(event)
    case 'list': return await list(event)
    case 'listWithSubmissions': return await listWithSubs(event)
    case 'active': return await active()
    case 'stop': return await stop(event)
    case 'submissions': return await submissions(event)
    default: return { code:1, message:'未知操作' }
  }
}

async function publish({ courseId, courseName, quizName, questions, timeLimit }) {
  if (!courseId || !questions || questions.length===0) return { code:1, message:'参数不完整' }
  const now = Date.now()
  const endTime = now + (timeLimit||5)*60*1000
  // 停止该课程其他进行中测试
  await db.collection(P+'quizzes').where({ courseId, status:'published' }).update({ status:'stopped', endTime:now })
  const d = new Date()
  const dateStr = d.getFullYear()+'-'+(d.getMonth()+1).toString().padStart(2,'0')+'-'+d.getDate().toString().padStart(2,'0')
  const prefix = (quizName && quizName.trim()) ? quizName.trim() : courseName
  const title = prefix + '_' + dateStr
  const res = await db.collection(P+'quizzes').add({ courseId, courseName, title, questions, timeLimit, status:'published', startTime:now, endTime, createdAt:now })
  return { code:0, quizId:res.id }
}

async function get({ quizId }) {
  const res = await db.collection(P+'quizzes').doc(quizId).get()
  if (res.data.length===0) return { code:1, message:'测试不存在' }
  const quiz = res.data[0]
  if (quiz.status==='published' && Date.now()>quiz.endTime) {
    await db.collection(P+'quizzes').doc(quizId).update({ status:'stopped' })
    quiz.status='stopped'
  }
  return { code:0, data:quiz }
}

async function list({ courseId, limit }) {
  const where = courseId ? { courseId } : {}
  const res = await db.collection(P+'quizzes').where(where).orderBy('createdAt','desc').limit(limit||20).get()
  const now = Date.now()
  for (const q of res.data) {
    if (q.status==='published' && now>q.endTime) { await db.collection(P+'quizzes').doc(q._id).update({ status:'stopped' }); q.status='stopped' }
  }
  const result = []
  for (const q of res.data) {
    const cnt = await db.collection(P+'submissions').where({ quizId:q._id }).count()
    result.push({ ...q, submissionCount: cnt.total })
  }
  return { code:0, data:result }
}

async function listWithSubs({ courseId }) {
  const where = courseId ? { courseId } : {}
  const res = await db.collection(P+'quizzes').where(where).orderBy('createdAt','desc').limit(50).get()
  const result = []
  for (const q of res.data) {
    const subs = await db.collection(P+'submissions').where({ quizId:q._id }).orderBy('submittedAt','asc').get()
    result.push({ ...q, submissions: subs.data })
  }
  return { code:0, data:result }
}

async function active() {
  const res = await db.collection(P+'quizzes').where({ status:'published' }).orderBy('createdAt','desc').limit(1).get()
  if (res.data.length===0) return { code:0, data:null }
  const quiz = res.data[0]
  if (Date.now() > quiz.endTime) {
    await db.collection(P+'quizzes').doc(quiz._id).update({ status:'stopped' })
    return { code:0, data:null }
  }
  return { code:0, data:quiz }
}

async function stop({ quizId }) {
  await db.collection(P+'quizzes').doc(quizId).update({ status:'stopped', endTime: Date.now() })
  return { code:0 }
}

async function submissions({ quizId }) {
  const res = await db.collection(P+'submissions').where({ quizId }).orderBy('submittedAt','asc').get()
  return { code:0, data:res.data }
}
