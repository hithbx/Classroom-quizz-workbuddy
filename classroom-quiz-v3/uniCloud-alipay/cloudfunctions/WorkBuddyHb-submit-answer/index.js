'use strict';
const db = uniCloud.database()
const P = 'WorkBuddyHb_'

exports.main = async (event, context) => {
  switch (event.action) {
    case 'getQuiz': return await getQuiz(event, context)
    case 'submit': return await submit(event, context)
    default: return { code:1 }
  }
}

async function getQuiz(event, context) {
  const { quizId } = event
  if (!quizId) return { code:1, message:'缺少测试ID' }
  const qr = await db.collection(P+'quizzes').doc(quizId).get()
  if (qr.data.length===0) return { code:1 }
  const quiz = qr.data[0]
  if (quiz.status !== 'published') return { code:1 }
  if (Date.now() > quiz.endTime) {
    await db.collection(P+'quizzes').doc(quizId).update({ status:'stopped' })
    return { code:1 }
  }
  const ip = context.CLIENTIP || ''
  const existing = await db.collection(P+'submissions').where({ quizId, ip }).get()
  return { code:0, quiz, alreadySubmitted: existing.data.length > 0 }
}

async function submit(event, context) {
  const { quizId, studentName, studentId, answers } = event
  if (!quizId || !studentName) return { code:1, message:'参数不完整' }
  const ip = context.CLIENTIP || ''
  const sid = (studentId||'').trim()

  // 检查测试状态
  const qr = await db.collection(P+'quizzes').doc(quizId).get()
  if (qr.data.length===0) return { code:1, message:'测试不存在' }
  const quiz = qr.data[0]
  if (quiz.status !== 'published') return { code:1, message:'测试已结束' }
  if (Date.now() > quiz.endTime) { await db.collection(P+'quizzes').doc(quizId).update({ status:'stopped' }); return { code:1, message:'测试已截止' } }

  // 检查花名册：学生必须在课程花名册中
  const rosterRes = await db.collection(P+'rosters').where({ courseId: quiz.courseId }).get()
  if (rosterRes.data.length > 0 && rosterRes.data[0].students) {
    const roster = rosterRes.data[0].students
    const found = roster.find(function(s) { return s.name === studentName })
    if (!found) return { code:4, message:'你不在本课程花名册中，无权答题' }
    // 如果花名册有学号且学生提交了学号，验证学号匹配
    if (sid && found.studentId && found.studentId !== sid) {
      return { code:4, message:'学号与花名册不匹配' }
    }
    // 如果花名册有学号但学生没提供学号，自动补全
    if (!sid && found.studentId) {
      // 使用花名册中的学号
    }
  }

  // 防作弊：同一IP或同一姓名+学号均不可重复
  const existingIP = await db.collection(P+'submissions').where({ quizId, ip }).get()
  if (existingIP.data.length > 0) return { code:3, message:'不要作弊，一个人只能答一次' }
  // 姓名+学号组合唯一（支持重名不同学号）
  const existingName = await db.collection(P+'submissions').where({ quizId, studentName, studentId: sid }).get()
  if (existingName.data.length > 0) return { code:3, message:'该学生已提交过答案，请勿重复作答' }

  // 评分
  let totalScore = 0, correctCount = 0
  for (let i = 0; i < quiz.questions.length; i++) {
    const q = quiz.questions[i]
    const ans = answers[i]
    let isCorrect = false
    if (q.type === 'fill') {
      isCorrect = String(ans||'').trim() === String(q.answer[0]||'').trim()
    } else {
      const correct = [...q.answer].sort().join(',')
      const student = [...(Array.isArray(ans)?ans:[])].sort().join(',')
      isCorrect = correct === student
    }
    if (isCorrect) { totalScore += q.score || 0; correctCount++ }
  }
  await db.collection(P+'submissions').add({
    quizId, courseId: quiz.courseId, studentName, studentId: sid,
    answers, score: totalScore, totalScore: quiz.questions.reduce((s,q)=>s+(q.score||0),0),
    correctCount, totalCount: quiz.questions.length,
    ip, submittedAt: Date.now()
  })
  return { code:0, score:totalScore, correctCount }
}
