<template>
  <view class="lc">
    <view class="ls"><view class="lcr"><text class="lm">哈工大</text><text class="ls2">威海</text></view><text class="st">课堂随测系统</text><text class="ss">教师端登录</text></view>
    <view class="lcd"><text class="fl">登录密码</text><input class="pi" type="password" v-model="pwd" placeholder="请输入登录密码" @confirm="doLogin"/><view class="ph">💡 提示：登录密码为"黄Sir的9位密码"</view><button class="lb" :disabled="ld" @tap="doLogin">{{ld?'验证中...':'登 录'}}</button><view v-if="err" class="er">⚠️ {{err}}</view></view>
    <view class="ft">哈尔滨工业大学（威海）</view>
  </view>
</template>
<script>
export default {
  data(){return{pwd:'',ld:false,err:''}},
  onLoad(){const s=uni.getStorageSync('WorkBuddyHb_session'),t=uni.getStorageSync('WorkBuddyHb_time');if(s&&t&&Date.now()-t<12*60*60*1000)uni.redirectTo({url:'/pages/teacher/courses'});else{uni.removeStorageSync('WorkBuddyHb_session');uni.removeStorageSync('WorkBuddyHb_time')}},
  methods:{async doLogin(){if(!this.pwd.trim()){this.err='请输入密码';return};this.ld=true;this.err='';try{const r=await uniCloud.callFunction({name:'WorkBuddyHb-teacher-auth',data:{action:'login',password:this.pwd.trim()}});if(r.result.code===0){uni.setStorageSync('WorkBuddyHb_session',r.result.token);uni.setStorageSync('WorkBuddyHb_time',Date.now());uni.showToast({title:'登录成功',icon:'success',duration:800});setTimeout(()=>uni.redirectTo({url:'/pages/teacher/courses'}),300)}else this.err=r.result.message||'密码错误'}catch(e){this.err='网络错误'}this.ld=false}}
}
</script>
<style scoped>
.lc{min-height:100vh;background:linear-gradient(135deg,#1a3a5c,#2c5f8a,#1a3a5c);display:flex;flex-direction:column;align-items:center;padding:50px 20px 30px}
.ls{display:flex;flex-direction:column;align-items:center;margin-bottom:36px}
.lcr{width:90px;height:90px;border-radius:50%;background:linear-gradient(135deg,#1a3a5c,#2980b9);border:3px solid #3498db;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 4px 20px rgba(0,0,0,0.3)}
.lm{color:#fff;font-size:20px;font-weight:700}.ls2{color:#fff;font-size:14px}
.st{color:#fff;font-size:28px;font-weight:700;letter-spacing:4px;margin-top:14px}
.ss{color:#7fb3d8;font-size:14px;margin-top:6px;letter-spacing:2px}
.lcd{width:100%;max-width:360px;background:rgba(255,255,255,0.95);border-radius:12px;padding:28px 22px;box-shadow:0 8px 32px rgba(0,0,0,0.2)}
.fl{font-size:16px;font-weight:600;color:#2c3e50;margin-bottom:8px;display:block}
.pi{width:100%;height:46px;border:2px solid #e0e6ed;border-radius:8px;padding:0 14px;font-size:16px;background:#f8f9fa;box-sizing:border-box}
.ph{margin-top:10px;padding:8px 12px;background:#fef9e7;border-radius:6px;border-left:3px solid #f39c12;font-size:14px;color:#7d6608}
.lb{width:100%;height:46px;margin-top:16px;background:linear-gradient(135deg,#1a3a5c,#2980b9);color:#fff;font-size:17px;font-weight:600;letter-spacing:4px;border:none;border-radius:8px}.lb[disabled]{opacity:0.6}
.er{margin-top:14px;padding:10px;background:#fdf2f2;border-radius:6px;color:#e74c3c;font-size:14px;text-align:center}
.ft{margin-top:auto;color:rgba(255,255,255,0.5);font-size:13px}
</style>
