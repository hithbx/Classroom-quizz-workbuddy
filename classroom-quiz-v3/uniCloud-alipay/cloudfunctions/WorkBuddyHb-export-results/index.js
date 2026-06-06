'use strict';
const db = uniCloud.database()
const P = 'WorkBuddyHb_'

exports.main = async (event) => {
  switch (event.action) {
    case 'single': return await exportSingle(event)
    case 'all': return await exportAll(event)
    default: return { code:1 }
  }
}

async function exportSingle({ quizId }) {
  const qr = await db.collection(P+'quizzes').doc(quizId).get()
  if (qr.data.length===0) return { code:1, message:'测试不存在' }
  const quiz = qr.data[0]
  const subs = await db.collection(P+'submissions').where({ quizId }).orderBy('submittedAt','asc').get()
  const XLSX = require('xlsx')
  const rows = [['序号','姓名','学号','正确题数','总题数','得分','总分','提交时间']]
  subs.data.forEach((s,i) => rows.push([i+1, s.studentName, s.studentId, s.correctCount, s.totalCount, s.score, s.totalScore, fmt(s.submittedAt)]))
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = [{wch:6},{wch:12},{wch:14},{wch:10},{wch:8},{wch:8},{wch:8},{wch:20}]
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, '成绩')
  const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' })
  const up = await uniCloud.uploadFile({ fileContent:buf, cloudPath:'exports/'+Date.now()+'_'+quiz.title+'.xlsx' })
  return { code:0, fileID:up.fileID }
}

async function exportAll({ courseId }) {
  const cr = await db.collection(P+'courses').doc(courseId).get()
  if (cr.data.length===0) return { code:1, message:'课程不存在' }
  const courseName = cr.data[0].name
  const quizzes = await db.collection(P+'quizzes').where({ courseId }).orderBy('createdAt','asc').get()
  const rosterRes = await db.collection(P+'rosters').where({ courseId }).get()
  const roster = (rosterRes.data.length>0 && rosterRes.data[0].students) ? rosterRes.data[0].students : []
  const subMap = {}
  for (const q of quizzes.data) {
    const s = await db.collection(P+'submissions').where({ quizId:q._id }).get()
    subMap[q._id] = s.data
  }
  const XLSX = require('xlsx')
  const header = ['姓名','学号']
  const qCols = []
  for (const q of quizzes.data) {
    const lab = fmtShort(q.createdAt)
    header.push(lab+'_得分', lab+'_正确率')
    qCols.push({ qid:q._id, si:header.length-2, ri:header.length-1 })
  }
  const dataRows = [header]
  for (const stu of roster) {
    const row = new Array(header.length).fill('')
    row[0]=stu.name; row[1]=stu.studentId
    for (const qc of qCols) {
      const sub = (subMap[qc.qid]||[]).find(s => s.studentName===stu.name || s.studentId===stu.studentId)
      if (sub) { row[qc.si]=sub.score; row[qc.ri]=sub.correctCount+'/'+sub.totalCount }
      else row[qc.si]='未提交'
    }
    dataRows.push(row)
  }
  const ws = XLSX.utils.aoa_to_sheet(dataRows)
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, '历次成绩')
  const buf = XLSX.write(wb, { type:'buffer', bookType:'xlsx' })
  const up = await uniCloud.uploadFile({ fileContent:buf, cloudPath:'exports/'+Date.now()+'_'+courseName+'_全部成绩.xlsx' })
  return { code:0, fileID:up.fileID }
}

function fmt(ts) { const d=new Date(ts); return d.getFullYear()+'-'+(d.getMonth()+1).toString().padStart(2,'0')+'-'+d.getDate().toString().padStart(2,'0')+' '+d.getHours().toString().padStart(2,'0')+':'+d.getMinutes().toString().padStart(2,'0') }
function fmtShort(ts) { const d=new Date(ts); return (d.getMonth()+1)+'/'+d.getDate() }
