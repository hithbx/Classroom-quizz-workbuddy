<template>
  <view class="student-page">
    <!-- 顶部标题 -->
    <view class="top-bar">
      <view class="logo-mini">
        <svg width="32" height="32" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="45" fill="#1a3a5c" stroke="#2980b9" stroke-width="1.5"/>
          <text x="50" y="44" text-anchor="middle" fill="white" font-size="14" font-weight="bold">工</text>
          <text x="50" y="60" text-anchor="middle" fill="white" font-size="10">大</text>
        </svg>
        <text class="top-title">随堂答题</text>
      </view>
    </view>

    <!-- 未找到测试 -->
    <view v-if="pageState === 'no-quiz'" class="state-card">
      <text class="state-icon">📭</text>
      <text class="state-title">当前没有最新作业</text>
      <text class="state-desc">老师尚未发布测试，或测试已截止</text>
    </view>

    <!-- IP已提交拦截 -->
    <view v-else-if="pageState === 'cheat'" class="state-card">
      <text class="state-icon">🚫</text>
      <text class="state-title cheat">不要作弊，一个人只能答一次</text>
      <text class="state-desc">此设备或此学生已提交过答题</text>
    </view>

    <view v-else-if="pageState === 'not-in-roster'" class="state-card">
      <text class="state-icon">❌</text>
      <text class="state-title">不在花名册中</text>
      <text class="state-desc">{{ rosterError || '你不属于本课程的学生，无权答题' }}</text>
    </view>

    <!-- 姓名输入 -->
    <view v-else-if="pageState === 'input-name'" class="name-card">
      <text class="card-title">请输入你的姓名</text>
      <view class="name-form">
        <input
          class="name-input"
          v-model="studentName"
          placeholder="请输入姓名"
          placeholder-style="color: #bdc3c7"
          @confirm="confirmName"
        />
        <input
          class="name-input id-input"
          v-model="studentId"
          placeholder="请输入学号（选填）"
          placeholder-style="color: #bdc3c7"
          @confirm="confirmName"
        />
        <button class="confirm-btn" @tap="confirmName" :disabled="!studentName.trim()">
          开始答题
        </button>
      </view>
      <view class="quiz-info-mini" v-if="quiz">
        <text class="quiz-course-tag">{{ quiz.courseName }}</text>
        <text class="quiz-q-count">{{ quiz.questions.length }}道题 · {{ totalScore }}分</text>
      </view>
    </view>

    <!-- 答题中 -->
    <view v-else-if="pageState === 'answering'" class="answer-area">
      <!-- 题目列表 -->
      <view class="card" v-for="(q, qi) in quiz.questions" :key="qi">
        <view class="q-header">
          <text class="q-num">第{{ qi + 1 }}题</text>
          <text class="q-type-tag">{{ typeMap[q.type] }}</text>
          <text class="q-score">{{ q.score }}分</text>
        </view>
        <text class="q-title">{{ q.title }}</text>

        <!-- 选择题 -->
        <view v-if="q.type === 'choice' || q.type === 'judge'" class="options-list">
          <view
            v-for="(opt, oi) in q.options"
            :key="oi"
            class="option-item"
            :class="{
              'option-selected': isOptionSelected(qi, oi),
              'option-multi': q.isMulti
            }"
            @tap="toggleOption(qi, oi)"
          >
            <view class="option-radio" :class="{ 'radio-checked': isOptionSelected(qi, oi) }">
              <text v-if="isOptionSelected(qi, oi)">✓</text>
            </view>
            <text class="option-text">{{ letters[oi] }}. {{ opt }}</text>
          </view>
        </view>

        <!-- 填空题 -->
        <view v-if="q.type === 'fill'" class="fill-area">
          <input
            class="fill-input"
            v-model="studentAnswers[qi]"
            placeholder="请输入你的答案"
            placeholder-style="color: #bdc3c7"
          />
        </view>
      </view>

      <!-- 提交按钮 -->
      <button class="submit-btn" @tap="submitAnswers">
        提交答案
      </button>
      <text class="submit-hint">提交后不可修改，请仔细检查</text>
    </view>

    <!-- 提交成功 -->
    <view v-else-if="pageState === 'success'" class="state-card success">
      <text class="state-icon">🎉</text>
      <text class="state-title">提交成功！</text>
      <text class="state-desc">你的答案已提交，{{ quiz.courseName }}</text>
      <view class="result-preview" v-if="myScore !== null">
        <text class="rp-label">你的得分</text>
        <text class="rp-score">{{ myScore }} / {{ totalScore }}</text>
        <text class="rp-detail">正确 {{ myCorrect }} / {{ quiz.questions.length }} 题</text>
      </view>
    </view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      quizId: '',
      quiz: null,
      pageState: 'loading', // loading | no-quiz | cheat | not-in-roster | input-name | answering | success
      studentName: '',
      studentId: '',
      studentAnswers: [],
      myScore: null,
      myCorrect: 0,
      totalScore: 0,
      rosterError: '',
      letters: ['A', 'B', 'C', 'D', 'E', 'F'],
      typeMap: { choice: '选择题', judge: '判断题', fill: '填空题' }
    }
  },
  onLoad(options) {
    this.quizId = options.quizId || ''
    if (this.quizId) {
      this.initPage()
    } else {
      this.pageState = 'no-quiz'
    }
  },
  methods: {
    async initPage() {
      try {
        // 加载测试信息
        const res = await uniCloud.callFunction({
          name: 'WorkBuddyHb-submit-answer',
          data: { action: 'getQuiz', quizId: this.quizId }
        })

        const data = res.result

        if (data.code !== 0 || !data.quiz) {
          this.pageState = 'no-quiz'
          return
        }

        if (data.quiz.status !== 'published') {
          this.pageState = 'no-quiz'
          return
        }

        this.quiz = data.quiz
        this.totalScore = data.quiz.questions.reduce((sum, q) => sum + (q.score || 0), 0)

        // 初始化答案数组
        this.studentAnswers = data.quiz.questions.map(q => {
          if (q.type === 'choice' || q.type === 'judge') return []
          return ''
        })

        // IP防作弊检查：此设备是否已提交过
        if (data.alreadySubmitted) {
          this.pageState = 'cheat'
          return
        }

        // 进入姓名输入
        this.pageState = 'input-name'
      } catch (e) {
        console.error('初始化失败:', e)
        this.pageState = 'no-quiz'
      }
    },

    confirmName() {
      const name = this.studentName.trim()
      if (!name) {
        uni.showToast({ title: '请输入姓名', icon: 'none' })
        return
      }
      this.pageState = 'answering'
    },

    isOptionSelected(qi, oi) {
      const answers = this.studentAnswers[qi]
      if (!Array.isArray(answers)) return false
      return answers.includes(this.letters[oi])
    },

    toggleOption(qi, oi) {
      const q = this.quiz.questions[qi]
      const letter = this.letters[oi]
      const answers = this.studentAnswers[qi]
      if (!Array.isArray(answers)) return

      const idx = answers.indexOf(letter)

      if (q.isMulti) {
        // 多选：切换
        if (idx >= 0) {
          answers.splice(idx, 1)
        } else {
          answers.push(letter)
        }
      } else {
        // 单选：替换
        if (idx >= 0) {
          this.$set(this.studentAnswers, qi, [])
        } else {
          this.$set(this.studentAnswers, qi, [letter])
        }
      }
    },

    async submitAnswers() {
      // 验证所有题目都已作答
      for (let i = 0; i < this.quiz.questions.length; i++) {
        const q = this.quiz.questions[i]
        const ans = this.studentAnswers[i]
        if (q.type === 'choice' || q.type === 'judge') {
          if (!Array.isArray(ans) || ans.length === 0) {
            uni.showToast({ title: `请回答第${i + 1}题`, icon: 'none' })
            return
          }
        } else if (q.type === 'fill') {
          if (!ans || !ans.trim()) {
            uni.showToast({ title: `请回答第${i + 1}题`, icon: 'none' })
            return
          }
        }
      }

      uni.showLoading({ title: '提交中...' })

      try {
        const res = await uniCloud.callFunction({
          name: 'WorkBuddyHb-submit-answer',
          data: {
            action: 'submit',
            quizId: this.quizId,
            studentName: this.studentName.trim(),
            studentId: this.studentId.trim(),
            answers: this.studentAnswers
          }
        })

        uni.hideLoading()

        if (res.result.code === 0) {
          this.myScore = res.result.score
          this.myCorrect = res.result.correctCount
          this.pageState = 'success'
        } else if (res.result.code === 3) {
          // IP重复/作弊拦截
          this.pageState = 'cheat'
        } else if (res.result.code === 4) {
          // 不在花名册中
          this.rosterError = res.result.message
          this.pageState = 'not-in-roster'
        } else {
          uni.showToast({ title: res.result.message || '提交失败', icon: 'none' })
        }
      } catch (e) {
        uni.hideLoading()
        console.error('提交失败:', e)
        uni.showToast({ title: '提交失败，请重试', icon: 'none' })
      }
    }
  }
}
</script>

<style scoped>
.student-page {
  min-height: 100vh;
  background: #f0f2f5;
  padding-bottom: 30px;
}

.top-bar {
  background: linear-gradient(135deg, #1a3a5c, #2980b9);
  padding: 14px 16px;
}

.logo-mini {
  display: flex;
  align-items: center;
  gap: 10px;
}

.top-title {
  color: #fff;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 2px;
}

/* 状态卡片 */
.state-card {
  margin: 40px 20px;
  padding: 40px 20px;
  background: #fff;
  border-radius: 12px;
  text-align: center;
  box-shadow: 0 4px 16px rgba(0,0,0,0.08);
}

.state-icon {
  font-size: 64px;
  display: block;
  margin-bottom: 16px;
}

.state-title {
  font-size: 18px;
  font-weight: 600;
  color: #2c3e50;
  display: block;
  margin-bottom: 8px;
}

.state-title.cheat {
  color: #e74c3c;
}

.state-desc {
  font-size: 14px;
  color: #95a5a6;
  display: block;
}

/* 姓名输入 */
.name-card {
  margin: 24px 16px;
  padding: 24px 20px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.08);
}

.card-title {
  font-size: 18px;
  font-weight: 600;
  color: #1a3a5c;
  display: block;
  text-align: center;
  margin-bottom: 20px;
}

.name-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.name-input {
  width: 100%;
  height: 48px;
  border: 2px solid #e0e6ed;
  border-radius: 8px;
  padding: 0 14px;
  font-size: 16px;
  background: #f8f9fa;
  box-sizing: border-box;
}

.name-input:focus {
  border-color: #3498db;
  background: #fff;
}

.id-input {
  font-size: 15px;
}

.confirm-btn {
  width: 100%;
  height: 48px;
  background: linear-gradient(135deg, #27ae60, #2ecc71);
  color: #fff;
  font-size: 17px;
  font-weight: 600;
  border-radius: 8px;
  border: none;
  letter-spacing: 2px;
  box-shadow: 0 4px 12px rgba(39, 174, 96, 0.3);
}

.quiz-info-mini {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 16px;
}

.quiz-course-tag {
  background: #f0f2f5;
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  color: #7f8c8d;
}

.quiz-q-count {
  font-size: 12px;
  color: #95a5a6;
}

/* 答题区域 */
.answer-area {
  padding: 16px;
}

.card {
  background: #fff;
  border-radius: 10px;
  padding: 16px;
  margin-bottom: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}

.q-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.q-num {
  font-weight: 700;
  font-size: 14px;
  color: #1a3a5c;
}

.q-type-tag {
  background: #eef5fc;
  color: #2980b9;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
}

.q-score {
  margin-left: auto;
  font-size: 13px;
  color: #f39c12;
  font-weight: 600;
}

.q-title {
  font-size: 15px;
  color: #2c3e50;
  line-height: 1.5;
  display: block;
  margin-bottom: 12px;
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: 2px solid #e0e6ed;
  border-radius: 8px;
  transition: all 0.2s;
}

.option-item:active {
  background: #f8f9fa;
}

.option-selected {
  border-color: #3498db;
  background: #eef5fc;
}

.option-radio {
  width: 22px;
  height: 22px;
  border: 2px solid #bdc3c7;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #fff;
  flex-shrink: 0;
}

.option-multi .option-radio {
  border-radius: 4px;
}

.radio-checked {
  background: #3498db;
  border-color: #3498db;
}

.option-text {
  font-size: 15px;
  color: #2c3e50;
  flex: 1;
}

.fill-area {
  margin-top: 8px;
}

.fill-input {
  width: 100%;
  height: 44px;
  border: 2px solid #e0e6ed;
  border-radius: 8px;
  padding: 0 12px;
  font-size: 15px;
  background: #f8f9fa;
  box-sizing: border-box;
}

.fill-input:focus {
  border-color: #3498db;
  background: #fff;
}

.submit-btn {
  width: 100%;
  height: 50px;
  background: linear-gradient(135deg, #1a3a5c, #2980b9);
  color: #fff;
  font-size: 17px;
  font-weight: 700;
  border-radius: 10px;
  border: none;
  letter-spacing: 2px;
  box-shadow: 0 4px 16px rgba(26, 58, 92, 0.3);
  margin-bottom: 8px;
}

.submit-hint {
  display: block;
  text-align: center;
  font-size: 12px;
  color: #95a5a6;
}

/* 成功页面 */
.state-card.success .state-icon {
  font-size: 64px;
}

.result-preview {
  margin-top: 16px;
  padding: 16px;
  background: #f8f9fa;
  border-radius: 8px;
}

.rp-label {
  font-size: 13px;
  color: #7f8c8d;
  display: block;
}

.rp-score {
  font-size: 36px;
  font-weight: 700;
  color: #27ae60;
  display: block;
  margin: 4px 0;
}

.rp-detail {
  font-size: 13px;
  color: #7f8c8d;
  display: block;
}
</style>
