<template>
  <view class="pg">
    <view class="ct">
      <view class="sc"><view class="stt">📚 我的课程</view>
        <view v-if="courses.length===0" class="em"><text class="emi">📭</text><text class="emt">还没有创建任何课程</text></view>
        <view v-for="course in courses" :key="course._id" class="cr" :class="{sel:currentId===course._id}">
          <view class="cm" @tap="selectCourse(course)"><view class="ca">{{course.name.charAt(0)}}</view><view class="ctxt"><text class="cnm">{{course.name}}</text><text class="cmeta">{{course.studentCount||0}}名学生 · {{fmtDate(course.createdAt)}}</text></view><text v-if="currentId===course._id" class="tc">当前</text></view>
          <text class="br" @tap="deleteCourse(course._id)">删除</text>
        </view>
      </view>
      <view class="sc"><view class="stt">➕ 新建课程</view><view class="fr"><input class="inp" v-model="newName" placeholder="课程名称，如：计算机网络"/><button class="bg" @tap="createCourse" :disabled="!newName.trim()">创建</button></view></view>
      <view class="sc" v-if="currentId"><view class="stt">📋 花名册管理</view><view class="cd">
        <view v-if="roster.length>0"><text class="rc">已导入 {{roster.length}} 名学生</text>
          <view class="rbs"><button class="bb" @tap="importRoster">重新导入</button><button class="brd" @tap="clearRoster">一键清除</button></view>
          <view class="rp"><view v-for="(stu,i) in roster" :key="i" class="rr"><text class="rid">{{stu.studentId}}</text><text class="rnm">{{stu.name}}</text><text class="rd" @tap="removeStudent(stu)">✕</text></view></view>
        </view>
        <view v-else class="nr"><text class="nri">📋</text><text class="nrt">尚未导入花名册（.xlsx，第一列学号第二列姓名）</text><button class="bb" @tap="importRoster">导入花名册</button></view>
        <text v-if="loading" class="pgrs">正在解析花名册...</text>
      </view></view>
    </view>
    <view class="bn"><view class="bi bo" @tap="goTab('courses')"><text class="bic">📚</text><text class="btx">课程定制</text></view><view class="bi" @tap="goTab('quiz')"><text class="bic">📝</text><text class="btx">考题定制</text></view><view class="bi" @tap="goTab('monitor')"><text class="bic">🔴</text><text class="btx">考试监控</text></view><view class="bi" @tap="goTab('history')"><text class="bic">🔍</text><text class="btx">历史查询</text></view><view class="bi" @tap="goTab('export')"><text class="bic">📥</text><text class="btx">成绩导出</text></view><view class="bi" @tap="logout"><text class="bic">🚪</text><text class="btx" style="color:#e74c3c">退出</text></view></view>
  </view>
</template>

<script>
export default {
  data() { return { courses:[], currentId:'', roster:[], newName:'', loading:false } },
  onShow() {
    if (!uni.getStorageSync('WorkBuddyHb_session')) { uni.redirectTo({ url:'/pages/teacher/login' }); return }
    this.currentId = uni.getStorageSync('current_course_id') || ''
    this.loadCourses()
    if (this.currentId) this.loadRoster()
  },
  methods: {
    async loadCourses() {
      try { const r = await uniCloud.callFunction({ name:'WorkBuddyHb-course-manage', data:{ action:'list' } }); if (r.result.code===0) this.courses = r.result.data || [] } catch(e) {}
    },
    async loadRoster() {
      try { const r = await uniCloud.callFunction({ name:'WorkBuddyHb-roster-manage', data:{ action:'get', courseId:this.currentId } }); this.roster = (r.result.code===0 && r.result.data) ? (r.result.data.students||[]) : [] } catch(e) {}
    },
    selectCourse(course) {
      this.currentId = course._id
      uni.setStorageSync('current_course_id', course._id)
      this.loadRoster()
    },
    async createCourse() {
      const n = this.newName.trim(); if (!n) return
      uni.showLoading({ title:'创建中...' })
      try {
        const r = await uniCloud.callFunction({ name:'WorkBuddyHb-course-manage', data:{ action:'create', name:n } })
        uni.hideLoading()
        if (r.result.code===0) { uni.showToast({ title:'创建成功', icon:'success' }); this.newName = ''; this.loadCourses() }
        else uni.showToast({ title: r.result.message || '创建失败', icon:'none' })
      } catch(e) { uni.hideLoading() }
    },
    deleteCourse(courseId) {
      var course = this.courses.find(function(c) { return c._id === courseId })
      var name = course ? course.name : '该课程'
      if (!window.confirm('确定删除"' + name + '"及其所有数据？')) return
      uni.showLoading({ title: '删除中...' })
      var self = this
      uniCloud.callFunction({ name: 'WorkBuddyHb-course-manage', data: { action: 'delete', courseId: courseId } }).then(function(r) {
        uni.hideLoading()
        if (r.result.code === 0) {
          uni.showToast({ title: '已删除', icon: 'success' })
          if (self.currentId === courseId) { self.currentId = ''; uni.removeStorageSync('current_course_id'); self.roster = [] }
          self.loadCourses()
        } else { uni.showToast({ title: r.result.message || '删除失败', icon: 'none' }) }
      }).catch(function() { uni.hideLoading(); uni.showToast({ title: '删除失败', icon: 'none' }) })
    },
    importRoster() {
      uni.chooseFile({
        count: 1, extension: ['.xlsx','.xls'],
        success: async (res) => {
          this.loading = true
          try {
            const up = await uniCloud.uploadFile({ filePath: res.tempFiles[0].path, cloudPath:'rosters/'+Date.now()+'_'+res.tempFiles[0].name })
            const p = await uniCloud.callFunction({ name:'WorkBuddyHb-roster-manage', data:{ action:'import', courseId:this.currentId, fileID:up.fileID } })
            if (p.result.code===0) { uni.showToast({ title:'导入 '+p.result.count+' 名学生', icon:'success' }); this.loadRoster(); this.loadCourses() }
            else uni.showToast({ title: p.result.message || '导入失败', icon:'none' })
          } catch(e) { uni.showToast({ title:'导入失败', icon:'none' }) }
          this.loading = false
        }
      })
    },
    clearRoster() {
      if (!window.confirm('清除该课程所有花名册数据？')) return
      var self = this
      uniCloud.callFunction({ name: 'WorkBuddyHb-roster-manage', data: { action: 'clear', courseId: this.currentId } }).then(function() {
        self.roster = []
        self.loadCourses()
        uni.showToast({ title: '已清除', icon: 'success' })
      }).catch(function() { uni.showToast({ title: '操作失败', icon: 'none' }) })
    },
    removeStudent(stu) {
      if (!window.confirm('确定将 ' + stu.name + '（' + stu.studentId + '）从花名册中移除？')) return
      var self = this
      uniCloud.callFunction({ name: 'WorkBuddyHb-roster-manage', data: { action: 'removeOne', courseId: this.currentId, studentId: stu.studentId } }).then(function(r) {
        if (r.result.code === 0) { uni.showToast({ title: '已移除', icon: 'success' }); self.loadRoster(); self.loadCourses() }
        else uni.showToast({ title: r.result.message || '操作失败', icon: 'none' })
      }).catch(function() { uni.showToast({ title: '操作失败', icon: 'none' }) })
    },
    goTab(k) {
      const m = { courses:'courses', quiz:'quiz-create', monitor:'quiz-monitor', history:'history', export:'export' }
      uni.redirectTo({ url: '/pages/teacher/' + m[k] })
    },
    logout() {
      uni.removeStorageSync('WorkBuddyHb_session')
      uni.removeStorageSync('WorkBuddyHb_time')
      uni.removeStorageSync('current_course_id')
      uni.redirectTo({ url:'/pages/teacher/login' })
    },
    fmtDate(ts) {
      if (!ts) return ''
      const d = new Date(ts)
      return d.getFullYear()+'-'+(d.getMonth()+1).toString().padStart(2,'0')+'-'+d.getDate().toString().padStart(2,'0')
    }
  }
}
</script>

<style scoped>
.pg{min-height:100vh;background:#f0f2f5}.ct{padding:14px 14px 80px}.sc{margin-bottom:14px}
.stt{font-size:17px;font-weight:600;color:#1a3a5c;margin-bottom:10px;padding-bottom:6px;border-bottom:2px solid #3498db}
.em{text-align:center;padding:32px;background:#fff;border-radius:10px}.emi{font-size:48px;display:block;margin-bottom:10px}.emt{font-size:15px;color:#7f8c8d}
.cr{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;background:#fff;border-radius:10px;margin-bottom:8px;box-shadow:0 1px 6px rgba(0,0,0,0.04);border:2px solid transparent}
.sel{border-color:#3498db;background:#f0f7fc}
.cm{display:flex;align-items:center;flex:1;gap:10px}
.ca{width:42px;height:42px;border-radius:8px;background:linear-gradient(135deg,#1a3a5c,#2980b9);color:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;flex-shrink:0}
.ctxt{display:flex;flex-direction:column;flex:1}.cnm{font-size:16px;font-weight:600;color:#2c3e50}.cmeta{font-size:12px;color:#95a5a6}
.tc{background:#3498db;color:#fff;font-size:11px;padding:2px 7px;border-radius:4px;flex-shrink:0}
.br{margin-left:auto;color:#e74c3c;font-size:14px;padding:6px 8px;flex-shrink:0}
.fr{display:flex;gap:8px}.inp{flex:1;height:42px;border:2px solid #e0e6ed;border-radius:8px;padding:0 12px;font-size:15px;background:#f8f9fa}
.bg{width:76px;height:42px;background:linear-gradient(135deg,#27ae60,#2ecc71);color:#fff;font-size:15px;font-weight:600;border-radius:8px;border:none}
.cd{background:#fff;border-radius:10px;padding:14px;box-shadow:0 1px 6px rgba(0,0,0,0.04)}
.rc{font-size:15px;font-weight:600;color:#27ae60;display:block;margin-bottom:10px}
.rbs{display:flex;gap:8px;margin-bottom:12px}
.bb{height:36px;padding:0 14px;background:#3498db;color:#fff;font-size:14px;border-radius:6px;border:none}
.brd{height:36px;padding:0 14px;background:#fff;color:#e74c3c;font-size:14px;border-radius:6px;border:1px solid #e74c3c}
.rp{max-height:260px;overflow-y:auto;border-top:1px solid #ecf0f1;padding-top:8px}
.rr{display:flex;gap:10px;padding:5px 0;border-bottom:1px solid #f8f9fa;font-size:14px}
.rid{color:#7f8c8d;min-width:90px}.rnm{color:#2c3e50;font-weight:500}.rd{color:#e74c3c;margin-left:auto;font-size:16px;padding:2px 8px}
.mh{display:block;text-align:center;color:#95a5a6;font-size:13px;padding:6px 0}
.nr{text-align:center;padding:16px 0}.nri{font-size:40px;display:block;margin-bottom:8px}
.nrt{font-size:14px;color:#95a5a6;display:block;margin-bottom:10px}
.pgrs{text-align:center;color:#3498db;font-size:13px;padding-top:8px;display:block}
.bn{position:fixed;bottom:0;left:0;right:0;display:flex;background:#fff;border-top:1px solid #e0e0e0;height:62px;z-index:999;padding-bottom:env(safe-area-inset-bottom)}
.bi{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}
.bic{font-size:24px}.btx{font-size:12px;color:#7f8c8d;margin-top:2px}
.bo .btx{color:#1a3a5c;font-weight:700}
.bo::after{content:'';position:absolute;top:0;left:30%;right:30%;height:3px;background:#1a3a5c;border-radius:0 0 3px 3px}
</style>
