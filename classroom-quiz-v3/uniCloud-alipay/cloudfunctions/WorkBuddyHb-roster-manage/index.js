'use strict';
const db = uniCloud.database()
const P = 'WorkBuddyHb_'

exports.main = async (event) => {
  switch (event.action) {
    case 'get': return await get(event)
    case 'import': return await importRoster(event)
    case 'clear': return await clear(event)
    case 'removeOne': return await removeOne(event)
    default: return { code:1 }
  }
}

async function get({ courseId }) {
  const res = await db.collection(P+'rosters').where({ courseId }).get()
  return { code:0, data: res.data.length>0 ? res.data[0] : null }
}

async function importRoster({ courseId, fileID }) {
  if (!courseId || !fileID) return { code:1, message:'参数不完整' }
  try {
    const dl = await uniCloud.downloadFile({ fileID })
    const XLSX = require('xlsx')
    const wb = XLSX.read(dl.fileContent, { type:'buffer' })
    const ws = wb.Sheets[wb.SheetNames[0]]
    const rows = XLSX.utils.sheet_to_json(ws, { header:1 })
    // 去重：姓名+学号完全相同的只保留一条
    const seen = {}
    const students = []
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      const sid = String(row[0] || '').trim()
      const name = String(row[1] || '').trim()
      if (sid && name) {
        const key = name + '|' + sid
        if (!seen[key]) { seen[key] = true; students.push({ studentId:sid, name }) }
      }
    }
    if (students.length === 0) return { code:1, message:'未找到有效学生数据' }
    // 删除旧花名册
    await db.collection(P+'rosters').where({ courseId }).remove()
    // 插入新花名册
    await db.collection(P+'rosters').add({ courseId, students, studentCount: students.length, createdAt: Date.now() })
    // 更新课程学生数
    await db.collection(P+'courses').doc(courseId).update({ studentCount: students.length })
    return { code:0, count:students.length }
  } catch(e) { return { code:1, message:'解析失败: '+e.message } }
}

async function clear({ courseId }) {
  await db.collection(P+'rosters').where({ courseId }).remove()
  await db.collection(P+'courses').doc(courseId).update({ studentCount:0 })
  return { code:0 }
}

async function removeOne({ courseId, studentId }) {
  if (!courseId || !studentId) return { code:1, message:'参数不完整' }
  const res = await db.collection(P+'rosters').where({ courseId }).get()
  if (res.data.length === 0) return { code:1, message:'花名册不存在' }
  const doc = res.data[0]
  const students = (doc.students || []).filter(s => s.studentId !== studentId)
  await db.collection(P+'rosters').doc(doc._id).update({ students, studentCount: students.length })
  await db.collection(P+'courses').doc(courseId).update({ studentCount: students.length })
  return { code:0, count: students.length }
}
