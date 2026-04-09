/* ═══════════════════════════════════════════════════════════════
   MockAR — Main Application JavaScript
   ═══════════════════════════════════════════════════════════════ */

// ═══════════════════════════════════════════════════════════════
//  STATE MANAGEMENT
// ═══════════════════════════════════════════════════════════════
let appState = {
  currentUser: null,
  sessions: [],
  currentSession: null,
  currentInterviewType: 'technical',
};

function loadState() {
  try {
    const saved = localStorage.getItem('mockar_state');
    if (saved) {
      const p = JSON.parse(saved);
      appState.currentUser = p.currentUser || null;
      appState.sessions    = p.sessions    || [];
    }
  } catch(e) { console.warn('State load error:', e); }
}

function saveState() {
  try {
    localStorage.setItem('mockar_state', JSON.stringify({
      currentUser: appState.currentUser,
      sessions:    appState.sessions,
    }));
  } catch(e) { console.warn('State save error:', e); }
}

// ═══════════════════════════════════════════════════════════════
//  NAVIGATION
// ═══════════════════════════════════════════════════════════════
const screens = {
  login:'screen-login', register:'screen-register',
  dashboard:'screen-dashboard', interview:'screen-interview',
  feedback:'screen-feedback', history:'screen-history', profile:'screen-profile',
};
let navHistory = ['login'];

function navigate(name, pushState = true) {
  if (name !== 'interview') {
    stopTimer(); stopSpeech(); stopRecording();
    }
  Object.values(screens).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });
  const target = document.getElementById(screens[name]);
  if (target) target.classList.add('active');
  window.scrollTo(0, 0);
  if (pushState) {
    navHistory.push(name);
    history.pushState({ screen: name }, '', '#' + name);
  }
  if (name === 'dashboard') refreshDashboard();
  if (name === 'feedback')  refreshFeedback();
  if (name === 'history')   refreshHistory();
  if (name === 'profile')   refreshProfile();
}

window.onpopstate = function(e) {
  if (e.state && e.state.screen) { navigate(e.state.screen, false); }
  else if (navHistory.length > 1) { navHistory.pop(); navigate(navHistory[navHistory.length-1], false); }
};

// ═══════════════════════════════════════════════════════════════
//  AUTH
// ═══════════════════════════════════════════════════════════════
function handleLogin() {
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value.trim();
  let valid = true;
  ['login-email','login-password'].forEach(id => document.getElementById(id).classList.remove('error'));
  ['login-email-err','login-pass-err'].forEach(id => document.getElementById(id).classList.remove('visible'));
  document.getElementById('login-error').classList.remove('visible');

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    document.getElementById('login-email').classList.add('error');
    document.getElementById('login-email-err').classList.add('visible'); valid = false;
  }
  if (!password) {
    document.getElementById('login-password').classList.add('error');
    document.getElementById('login-pass-err').classList.add('visible'); valid = false;
  }
  if (!valid) return;

  const registered = JSON.parse(localStorage.getItem('mockar_users') || '[]');
  const found = registered.find(u => u.email === email && u.password === password);
  if (!found && registered.length > 0) {
    document.getElementById('login-error').classList.add('visible'); return;
  }
  const user = found || {
    name: email.split('@')[0].charAt(0).toUpperCase() + email.split('@')[0].slice(1),
    email, role: 'Software Engineer', college: '', degree: '',
    joinedAt: new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}),
  };
  appState.currentUser = user;
  saveState(); updateAllSidebars(); navigate('dashboard');
}

function handleRegister() {
  const name     = document.getElementById('reg-name').value.trim();
  const email    = document.getElementById('reg-email').value.trim();
  const role     = document.getElementById('reg-role').value.trim();
  const password = document.getElementById('reg-password').value.trim();
  let valid = true;
  ['reg-name','reg-email','reg-role','reg-password'].forEach(id => document.getElementById(id).classList.remove('error'));
  ['reg-name-err','reg-email-err','reg-role-err','reg-pass-err'].forEach(id => document.getElementById(id).classList.remove('visible'));
  if (!name)   { document.getElementById('reg-name').classList.add('error');     document.getElementById('reg-name-err').classList.add('visible');     valid=false; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { document.getElementById('reg-email').classList.add('error'); document.getElementById('reg-email-err').classList.add('visible'); valid=false; }
  if (!role)   { document.getElementById('reg-role').classList.add('error');     document.getElementById('reg-role-err').classList.add('visible');     valid=false; }
  if (!password || password.length < 6) { document.getElementById('reg-password').classList.add('error'); document.getElementById('reg-pass-err').classList.add('visible'); valid=false; }
  if (!valid) return;

  const user = { name, email, role, password, college:'', degree:'',
    joinedAt: new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) };
  const registered = JSON.parse(localStorage.getItem('mockar_users') || '[]');
  registered.push(user);
  localStorage.setItem('mockar_users', JSON.stringify(registered));
  appState.currentUser = user;
  saveState(); updateAllSidebars();
  showToast('✅ Account created! Welcome to MockAR.');
  navigate('dashboard');
}

function logout() {
  stopSpeech(); stopRecording(); stopTimer();
  appState.currentUser = null; saveState(); navigate('login');
}

// ═══════════════════════════════════════════════════════════════
//  USER UI HELPERS
// ═══════════════════════════════════════════════════════════════
function getUserInitial() { return appState.currentUser ? appState.currentUser.name.charAt(0).toUpperCase() : '?'; }
function getShortName() {
  if (!appState.currentUser) return 'Guest';
  const p = appState.currentUser.name.split(' ');
  return p[0] + (p[1] ? ' ' + p[1].charAt(0) + '.' : '');
}
function updateAllSidebars() {
  const i=getUserInitial(), n=getShortName(), r=appState.currentUser?appState.currentUser.role:'—';
  ['dash','iv','fb','hist','prof'].forEach(px => {
    const av=document.getElementById(px+'-avatar-letter');
    const sn=document.getElementById(px+'-sidebar-name');
    const sr=document.getElementById(px+'-sidebar-role');
    if(av)av.textContent=i; if(sn)sn.textContent=n; if(sr)sr.textContent=r;
  });
}

// ═══════════════════════════════════════════════════════════════
//  TEXT-TO-SPEECH  (ARIA VOICE)
// ═══════════════════════════════════════════════════════════════
let ttsVoice = null, ttsReady = false, ttsUtterance = null;

function initTTS() {
  const loadVoices = () => {
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return;
    const preferred = [
      'Google UK English Female',
      'Microsoft Aria Online (Natural) - English (United States)',
      'Microsoft Zira - English (United States)',
      'Samantha',
    ];
    for (const name of preferred) {
      const v = voices.find(v => v.name === name);
      if (v) { ttsVoice = v; break; }
    }
    if (!ttsVoice) {
      ttsVoice = voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('female'))
               || voices.find(v => v.lang.startsWith('en'))
               || voices[0];
    }
    ttsReady = true;
  };
  if (window.speechSynthesis) {
    if (window.speechSynthesis.getVoices().length) loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
  }
}

function setAriaState(state) {
  // ── existing 2D avatar CSS state ──────────────────────────────
  const avatar = document.querySelector('.aria-avatar');
  const liveEl = document.getElementById('iv-live-text');
  if (liveEl) {
    liveEl.className = 'live-text aria-status-text idle-state';
  }
  if (avatar) avatar.classList.remove('speaking');

  if (state === 'speaking') {
    if (avatar) avatar.classList.add('speaking');
    if (liveEl) { liveEl.classList.replace('idle-state','speaking-state'); liveEl.textContent = 'ARIA is speaking the question...'; }
  } else if (state === 'listening') {
    if (liveEl) { liveEl.classList.replace('idle-state','listening-state'); liveEl.textContent = 'AI analyzing your response in real-time...'; }
  } else {
    if (liveEl) liveEl.textContent = 'Click mic to start recording your response';
  }

  // ── 3D avatar state sync ──────────────────────────────────────
  // Sync container CSS class for CSS-driven ring/bar animations
  const c = document.getElementById('avatar3d-container');
  if (c) {
    c.classList.remove('speaking','listening');
    if (state === 'speaking' || state === 'listening') c.classList.add(state);
  }
}

function speakQuestion(text) {
  if (!window.speechSynthesis) { setAriaState('idle'); enableMicAfterSpeech(); return; }
  stopSpeech();
  setTimeout(() => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.voice  = ttsVoice || null;
    utter.rate   = 0.92;
    utter.pitch  = 1.05;
    utter.volume = 1.0;
    utter.onstart = () => { setAriaState('speaking'); if(window.ARModel) window.ARModel.setSpeaking(true); };
    utter.onend   = () => { ttsUtterance=null; setAriaState('idle'); if(window.ARModel) window.ARModel.setSpeaking(false); enableMicAfterSpeech(); };
    utter.onerror = (e) => { if(e.error!=='interrupted') console.warn('TTS:',e.error); ttsUtterance=null; setAriaState('idle'); if(window.ARModel) window.ARModel.setSpeaking(false); enableMicAfterSpeech(); };
    ttsUtterance = utter;
    window.speechSynthesis.speak(utter);
  }, 120);
}


// ─── Replay the current question aloud ───────────────────────────────────────
function replayQuestion() {
  if (currentQ < 0 || !currentQuestions[currentQ]) return;

  const btn   = document.getElementById('replay-btn');
  const label = document.getElementById('replay-btn-label');
  const hint  = document.getElementById('replay-hint');

  // If TTS is already speaking (first delivery), cancel so we can replay cleanly
  stopSpeech();

  if (btn) btn.classList.add('replaying');
  if (label) label.textContent = 'Replaying...';
  if (hint) hint.classList.add('hidden');

  const text = currentQuestions[currentQ];
  const utter = new SpeechSynthesisUtterance(text);
  utter.voice  = ttsVoice || null;
  utter.rate   = 0.90;   // slightly slower on replay — easier to follow
  utter.pitch  = 1.05;
  utter.volume = 1.0;

  utter.onstart = () => {
    setAriaState('speaking');
    if (window.ARModel) window.ARModel.setSpeaking(true);
    // Dim mic while ARIA is replaying
    const micBtn = document.getElementById('mic-btn');
    if (micBtn) { micBtn.style.opacity = '0.5'; micBtn.title = 'Wait for ARIA to finish'; }
  };

  utter.onend = () => {
    ttsUtterance = null;
    setAriaState('idle');
    if (window.ARModel) window.ARModel.setSpeaking(false);
    if (btn)   { btn.classList.remove('replaying'); }
    if (label) label.textContent = 'Replay Question';
    if (hint)  { hint.textContent = 'Replayed ✓'; hint.classList.remove('hidden'); hint.classList.add('ready'); }
    enableMicAfterSpeech();
    // Reset hint text after 3 s
    setTimeout(() => {
      if (hint) { hint.textContent = 'Click to hear again'; hint.classList.add('ready'); }
    }, 3000);
  };

  utter.onerror = (e) => {
    if (e.error !== 'interrupted') console.warn('Replay TTS error:', e.error);
    ttsUtterance = null;
    setAriaState('idle');
    if (window.ARModel) window.ARModel.setSpeaking(false);
    if (btn)   btn.classList.remove('replaying');
    if (label) label.textContent = 'Replay Question';
    if (hint)  { hint.textContent = 'Try again'; hint.classList.remove('hidden'); }
    enableMicAfterSpeech();
  };

  ttsUtterance = utter;
  window.speechSynthesis.speak(utter);
}

function stopSpeech() {
  if (window.speechSynthesis && window.speechSynthesis.speaking) window.speechSynthesis.cancel();
  ttsUtterance = null; setAriaState('idle');
}

function enableMicAfterSpeech() {
  const micBtn  = document.getElementById('mic-btn');
  const status  = document.getElementById('recording-status');
  const replayBtn = document.getElementById('replay-btn');
  const hint    = document.getElementById('replay-hint');
  if (micBtn)  { micBtn.style.opacity='1'; micBtn.title='Click to record your response'; }
  if (status)  status.textContent = 'Click mic to record your response';
  // Enable replay button once ARIA has spoken at least once
  if (replayBtn) { replayBtn.disabled = false; replayBtn.classList.remove('replaying'); }
  if (hint) {
    hint.textContent = 'Click to hear again';
    hint.classList.add('ready');
    hint.classList.remove('hidden');
  }
}

// ═══════════════════════════════════════════════════════════════
//  DASHBOARD
// ═══════════════════════════════════════════════════════════════
function refreshDashboard() {
  const user = appState.currentUser; if (!user) return;
  document.getElementById('dash-greeting-name').textContent = user.name.split(' ')[0] + '! 👋';
  const sessions = appState.sessions, count = sessions.length;
  document.getElementById('dash-sessions').textContent = count;
  if (count > 0) {
    const avg  = Math.round(sessions.reduce((a,s)=>a+s.score,0)/count);
    const best = Math.max(...sessions.map(s=>s.score));
    document.getElementById('dash-avg-score').textContent = avg+'%';
    document.getElementById('dash-best').textContent = best+'%';
    const today = new Date(); today.setHours(0,0,0,0);
    let streak=0; const dateSet=new Set(sessions.map(s=>s.dateKey));
    for(let i=0;i<30;i++){const d=new Date(today);d.setDate(d.getDate()-i);if(dateSet.has(d.toDateString()))streak++;else if(i>0)break;}
    document.getElementById('dash-streak').textContent = streak;
    const barsEl=document.getElementById('mini-bars'); barsEl.innerHTML='';
    const recent=sessions.slice(-7), max=Math.max(...recent.map(s=>s.score),1);
    recent.forEach((s,i)=>{const b=document.createElement('div');b.className='mini-bar '+(i===recent.length-1?'filled':'');b.style.height=((s.score/max)*100)+'%';b.style.opacity=i===recent.length-1?'1':(0.3+i*0.1);b.title=s.score+'%';barsEl.appendChild(b);});
    document.getElementById('dash-latest-score').innerHTML='Latest: <strong style="color:var(--primary)">'+sessions[sessions.length-1].score+'%</strong>';
  }
  const recentEl=document.getElementById('dash-recent-sessions');
  if(!sessions.length){
    recentEl.innerHTML='<div style="text-align:center;padding:24px;color:var(--text3);font-size:13px">No sessions yet. <a onclick="startInterview()" style="color:var(--primary);cursor:pointer;font-weight:600">Start your first interview →</a></div>';
  } else {
    recentEl.innerHTML=sessions.slice(-3).reverse().map(s=>`<div class="history-item" onclick="viewSessionReport('${s.id}')"><div class="history-icon">${getTypeEmoji(s.type)}</div><div class="history-info"><div class="history-role">${s.role}</div><div class="history-date">${s.date} · ${s.duration} min</div></div><div class="history-score">${s.score}%</div></div>`).join('');
  }
}

// ═══════════════════════════════════════════════════════════════
//  INTERVIEW DATA
// ═══════════════════════════════════════════════════════════════
const questionSets = {
  technical: [
    "Tell me about yourself and your experience with software development.",
    "Can you explain the concept of time complexity and how you would analyze the efficiency of an algorithm? Give an example using a sorting algorithm.",
    "Describe a challenging technical problem you've solved. What was your approach and the outcome?",
    "What is the difference between a stack and a queue? When would you use each one?",
    "How would you design a URL shortening service like bit.ly? Walk me through your architecture.",
    "Explain the concept of RESTful APIs. What are the key principles and best practices?",
    "What is your experience with version control systems like Git? Describe your branching strategy.",
    "Where do you see yourself in 5 years, and how does this role align with your career goals?",
  ],
  behavioural: [
    "Tell me about yourself and what draws you to this opportunity.",
    "Describe a time you handled a conflict with a team member. How did you resolve it?",
    "What is your greatest professional achievement and why does it stand out to you?",
    "Tell me about a time you failed. What did you learn from that experience?",
    "How do you prioritize tasks when managing multiple competing deadlines?",
    "Describe a situation where you showed leadership without having a formal title.",
    "How do you handle receiving critical feedback from a manager or peer?",
  ],
  'system-design': [
    "How would you design a scalable social media feed like Twitter or Instagram?",
    "Walk me through the design of a distributed caching system like Redis.",
    "How would you design a ride-sharing application from the ground up?",
    "Explain how you would architect a real-time messaging system for millions of users.",
    "How would you design a global content delivery network, or CDN?",
  ],
  mixed: [
    "Tell me about yourself and your technical background.",
    "Describe the most complex system you've ever designed or worked on.",
    "Walk me through how you would approach debugging a performance issue in production.",
    "Tell me about a time you disagreed with a technical decision. How did you handle it?",
    "How would you design a notification system for a large-scale application?",
    "Describe your approach to writing maintainable, readable code.",
    "Tell me about a time you had to learn a new technology quickly. What was your approach?",
    "What questions do you have for us about this role or the team?",
  ]
};
const roleNames  = { technical:'Software Engineer — Technical', behavioural:'Product Manager — Behavioural', 'system-design':'Backend Engineer — System Design', mixed:'Full Stack Engineer — Mixed' };
const roleEmojis = { technical:'💻', behavioural:'🤝', 'system-design':'📐', mixed:'🎯' };
function getTypeEmoji(type) { return roleEmojis[type] || '🎤'; }

// ═══════════════════════════════════════════════════════════════
//  INTERVIEW FLOW
// ═══════════════════════════════════════════════════════════════
let currentQ = 0, currentQuestions = [];
let mediaRecorder=null, recordedChunks=[], lastRecordingBlob=null;
let isRecording=false, recordingTimer=null, recordingSeconds=0;
let audioCtx=null, analyserNode=null, micStream=null, analysisRAF=null, analysisInterval=null;
let liveScores = { clarity:0, confidence:0, pace:0, samples:0 };

function startInterview(type) {
  type = type || 'technical';
  appState.currentInterviewType = type;
  currentQ = 0;
  currentQuestions = questionSets[type] || questionSets.technical;
  recordedChunks=[]; lastRecordingBlob=null; isRecording=false;
  liveScores = { clarity:0, confidence:0, pace:0, samples:0 };

  const micBtn=document.getElementById('mic-btn');
  const status=document.getElementById('recording-status');
  const playBtn=document.getElementById('playback-btn');
  const notice=document.getElementById('mic-notice');
  if(micBtn){micBtn.textContent='🎤';micBtn.classList.remove('recording');micBtn.style.opacity='0.5';micBtn.title='Wait for ARIA to finish speaking';}
  if(status){status.textContent='Waiting for ARIA to ask the question...';status.className='recording-status';}
  if(playBtn) playBtn.classList.remove('visible');
  if(notice)  notice.classList.remove('visible');

  const rb=document.getElementById('iv-role-badge');
  if(rb) rb.textContent=roleEmojis[type]+' '+roleNames[type];
  updateLiveAnalysis(0,0,0);
  const chips=document.getElementById('lf-chips');
  if(chips) chips.innerHTML='<div class="lf-chip blue">⏳ ARIA is preparing the question</div>';
  initWaveform();
  updateQuestion();
  resetTimer();
  navigate('interview');
}

function updateQuestion() {
  const el=document.getElementById('current-question');
  const counter=document.getElementById('q-counter');
  const numLabel=document.getElementById('question-num-label');
  const qText=currentQuestions[currentQ];
  if(el)       el.textContent='"'+qText+'"';
  if(counter)  counter.textContent='Question '+(currentQ+1)+' of '+currentQuestions.length;
  if(numLabel) numLabel.textContent='QUESTION '+(currentQ+1)+' OF '+currentQuestions.length;
  // Mirror into AR fullscreen overlay
  const arQnum=document.getElementById('ar-overlay-qnum');
  const arQtxt=document.getElementById('ar-overlay-qtext');
  const arCtr =document.getElementById('ar-overlay-counter');
  if(arQnum) arQnum.textContent='QUESTION '+(currentQ+1)+' OF '+currentQuestions.length;
  if(arQtxt) arQtxt.textContent='"'+qText+'"';
  if(arCtr)  arCtr.textContent='Question '+(currentQ+1)+' of '+currentQuestions.length;

  stopRecording(); stopAnalysis();
  const micBtn=document.getElementById('mic-btn');
  const status=document.getElementById('recording-status');
  const notice=document.getElementById('mic-notice');
  if(micBtn){micBtn.style.opacity='0.5';micBtn.title='Wait for ARIA to finish speaking';}
  if(status){status.textContent='ARIA is speaking... please wait';status.className='recording-status';}
  if(notice) notice.classList.remove('visible');
  // Reset replay button for new question
  const replayBtnEl = document.getElementById('replay-btn');
  const replayLbl   = document.getElementById('replay-btn-label');
  const replayHint  = document.getElementById('replay-hint');
  if(replayBtnEl){ replayBtnEl.disabled=true; replayBtnEl.classList.remove('replaying'); }
  if(replayLbl)  replayLbl.textContent='Replay Question';
  if(replayHint) { replayHint.textContent='Available after ARIA speaks'; replayHint.classList.remove('ready','hidden'); }
  liveScores={clarity:0,confidence:0,pace:0,samples:0};
  const chips=document.getElementById('lf-chips');
  if(chips) chips.innerHTML='<div class="lf-chip blue">⏳ ARIA is speaking the question</div>';
  speakQuestion(qText);
}

function nextQuestion() {
  if(currentQ<currentQuestions.length-1){currentQ++;updateQuestion();showToast('Question '+(currentQ+1)+' of '+currentQuestions.length);}
  else{finishInterview();}
}
function prevQuestion() { if(currentQ>0){currentQ--;updateQuestion();} }

function finishInterview() {
  stopSpeech(); stopRecording(); stopTimer(); stopAnalysis();
  const session=generateSession();
  appState.sessions.push(session);
  appState.currentSession=session;
  saveState();
  showToast('✅ Interview complete! Generating your report...');
  setTimeout(()=>navigate('feedback'),800);
}

function viewSessionReport(id) {
  const s=appState.sessions.find(s=>s.id===id);
  if(s){appState.currentSession=s;navigate('feedback');}
}

// ═══════════════════════════════════════════════════════════════
//  MICROPHONE — ENVIRONMENT-AWARE RECORDING
// ═══════════════════════════════════════════════════════════════
function isSecureEnv() {
  return window.isSecureContext ||
         location.protocol==='https:' ||
         location.hostname==='localhost' ||
         location.hostname==='127.0.0.1' ||
         location.hostname==='';
}
function isMicSupported() {
  return isSecureEnv() && !!navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia==='function';
}
function setMicNotice(msg, warn) {
  const el=document.getElementById('mic-notice');
  const tx=document.getElementById('mic-notice-text');
  if(!el||!tx) return;
  if(msg){tx.textContent=msg;el.classList.add('visible');el.classList.toggle('warn',!!warn);}
  else{el.classList.remove('visible');}
}

async function toggleMic() {
  if(isRecording){stopRecording();}else{await startRecording();}
}

async function startRecording() {
  if(isMicSupported()) {
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio:{ echoCancellation:true, noiseSuppression:true, sampleRate:44100 }
      });
      setMicNotice(null);
      recordedChunks=[];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus'
                     : MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      mediaRecorder = mimeType ? new MediaRecorder(micStream,{mimeType}) : new MediaRecorder(micStream);
      mediaRecorder.ondataavailable = e=>{ if(e.data&&e.data.size>0) recordedChunks.push(e.data); };
      mediaRecorder.onstop = ()=>{
        lastRecordingBlob=new Blob(recordedChunks,{type:mimeType||'audio/webm'});
        const pb=document.getElementById('playback-btn'); if(pb) pb.classList.add('visible');
      };
      mediaRecorder.start(200);
      startAudioAnalysis(micStream);
      _startRecordingUI();
      return;
    } catch(err) {
      console.warn('getUserMedia:',err.name);
      if(err.name==='NotAllowedError'||err.name==='PermissionDeniedError')
        setMicNotice('Microphone permission was denied. Please allow mic access in your browser settings and try again.',true);
      else if(err.name==='NotFoundError')
        setMicNotice('No microphone detected. Connect a mic and try again.',true);
      else if(err.name==='NotReadableError')
        setMicNotice('Microphone is in use by another app. Close it and try again.',true);
      else
        setMicNotice('Mic unavailable — running in practice mode with simulated input.',false);
    }
  } else {
    setMicNotice('Running in preview mode — open via localhost or https:// to enable real mic recording.',false);
  }
  startSimulationMode();
}

function _startRecordingUI() {
  isRecording=true;
  const micBtn=document.getElementById('mic-btn');
  if(micBtn){micBtn.textContent='⏹';micBtn.classList.add('recording');micBtn.style.opacity='1';micBtn.title='Click to stop';}
  setAriaState('listening');
  if (window.ARModel) window.ARModel.setListening(true);
  recordingSeconds=0; clearInterval(recordingTimer);
  recordingTimer=setInterval(()=>{
    recordingSeconds++;
    const m=Math.floor(recordingSeconds/60),s=recordingSeconds%60;
    const status=document.getElementById('recording-status');
    if(status){status.textContent='● Recording... '+m+':'+String(s).padStart(2,'0');status.className='recording-status active';}
  },1000);
  document.querySelectorAll('.wave-bar').forEach(b=>b.classList.remove('paused'));
  const chips=document.getElementById('lf-chips');
  if(chips) chips.innerHTML='<div class="lf-chip green"><span class="analysis-live-dot"></span>Recording your response</div>';
}

function startSimulationMode() {
  _startRecordingUI();
  let wavePhase=0;
  const bars=document.querySelectorAll('.wave-bar');
  const tick=()=>{ if(!isRecording)return; wavePhase+=0.18; bars.forEach((b,i)=>{ b.style.height=Math.max(4,Math.abs(Math.sin(wavePhase+i*0.4))*34+Math.random()*6)+'px'; }); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  startSimulatedAnalysis();
}

function stopRecording() {
  if(!isRecording) return;
  isRecording=false; clearInterval(recordingTimer);
  if(mediaRecorder&&mediaRecorder.state!=='inactive'){try{mediaRecorder.stop();}catch(e){}}
  if(micStream){micStream.getTracks().forEach(t=>t.stop());micStream=null;}
  stopAnalysis();
  const micBtn=document.getElementById('mic-btn');
  const status=document.getElementById('recording-status');
  if(micBtn){micBtn.textContent='🎤';micBtn.classList.remove('recording');micBtn.style.opacity='1';micBtn.title='Click to record';}
  if(status){
    const m=Math.floor(recordingSeconds/60),s=recordingSeconds%60;
    status.textContent=recordingSeconds>0?'◌ Recorded '+m+':'+String(s).padStart(2,'0')+' — click mic to re-record':'Click mic to record this response';
    status.className='recording-status';
  }
  document.querySelectorAll('.wave-bar').forEach(b=>{b.classList.add('paused');b.style.height='';});
  setAriaState('idle');
  if (window.ARModel) window.ARModel.setListening(false);
  if(recordingSeconds>2){
    const chips=document.getElementById('lf-chips');
    const m=Math.floor(recordingSeconds/60),s=recordingSeconds%60;
    if(chips) chips.innerHTML=`<div class="lf-chip green">✓ Response Recorded</div><div class="lf-chip blue">🎤 ${m}:${String(s).padStart(2,'0')} recorded</div>`;
  }
}

function playLastRecording() {
  if(!lastRecordingBlob){showToast('No recording available yet.');return;}
  const url=URL.createObjectURL(lastRecordingBlob);
  const audio=new Audio(url);
  audio.play().catch(e=>showToast('Playback error: '+e.message));
  showToast('▶ Playing your last recording...');
}

// ═══════════════════════════════════════════════════════════════
//  REAL-TIME AUDIO ANALYSIS
// ═══════════════════════════════════════════════════════════════
function startAudioAnalysis(stream) {
  try {
    audioCtx=new(window.AudioContext||window.webkitAudioContext)();
    analyserNode=audioCtx.createAnalyser();
    analyserNode.fftSize=1024; analyserNode.smoothingTimeConstant=0.75;
    const source=audioCtx.createMediaStreamSource(stream);
    source.connect(analyserNode);
    const bufLen=analyserNode.frequencyBinCount;
    const data=new Uint8Array(bufLen);
    const rmsWin=[];
    const tick=()=>{
      if(!isRecording) return;
      analysisRAF=requestAnimationFrame(tick);
      analyserNode.getByteFrequencyData(data);
      let sumSq=0; for(let i=0;i<bufLen;i++) sumSq+=data[i]*data[i];
      const rms=Math.sqrt(sumSq/bufLen);
      rmsWin.push(rms); if(rmsWin.length>40) rmsWin.shift();
      const sLow=Math.floor(300/(audioCtx.sampleRate/analyserNode.fftSize));
      const sHigh=Math.ceil(3400/(audioCtx.sampleRate/analyserNode.fftSize));
      let sE=0,nE=0;
      for(let i=sLow;i<=Math.min(sHigh,bufLen-1);i++) sE+=data[i];
      for(let i=0;i<sLow;i++) nE+=data[i];
      const snr=sE/(sE+nE+1);
      const mean=rmsWin.reduce((a,b)=>a+b,0)/rmsWin.length;
      const variance=rmsWin.reduce((a,b)=>a+(b-mean)**2,0)/rmsWin.length;
      const clarity   =Math.round(50+snr*48);
      const confidence=Math.round(40+Math.min(rms/120,1)*55);
      const pace      =Math.round(35+Math.min(variance/1000,1)*60);
      liveScores.clarity+=clarity; liveScores.confidence+=confidence; liveScores.pace+=pace; liveScores.samples++;
      const bars=document.querySelectorAll('.wave-bar');
      bars.forEach((bar,i)=>{ bar.style.height=Math.max(4,(data[Math.floor((i/bars.length)*bufLen)]/255)*44)+'px'; });
      updateLiveAnalysis(clarity,confidence,pace);
      updateLiveChips(clarity,confidence,pace);
    };
    analysisRAF=requestAnimationFrame(tick);
  } catch(e){ console.warn('AudioContext error:',e); startSimulatedAnalysis(); }
}

function stopAnalysis() {
  if(analysisRAF){cancelAnimationFrame(analysisRAF);analysisRAF=null;}
  clearInterval(analysisInterval);
  if(audioCtx&&audioCtx.state!=='closed'){try{audioCtx.close();}catch(e){} audioCtx=null;}
  analyserNode=null;
}

function startSimulatedAnalysis() {
  let elapsed=0; clearInterval(analysisInterval);
  analysisInterval=setInterval(()=>{
    if(!isRecording){clearInterval(analysisInterval);return;}
    elapsed++;
    const clarity   =Math.min(95,45+elapsed*2  +((Math.random()*12-6)|0));
    const confidence=Math.min(90,38+elapsed*1.8+((Math.random()*12-6)|0));
    const pace      =Math.min(92,50+elapsed*1.5+((Math.random()*14-7)|0));
    liveScores.clarity+=clarity; liveScores.confidence+=confidence; liveScores.pace+=pace; liveScores.samples++;
    updateLiveAnalysis(clarity,confidence,pace);
    updateLiveChips(clarity,confidence,pace);
  },1200);
}

function updateLiveAnalysis(clarity,confidence,pace) {
  const set=(scoreId,barId,val)=>{
    const el=document.getElementById(scoreId); const bar=document.getElementById(barId);
    if(el)  el.textContent=val>0?val:'—';
    if(bar) bar.style.width=(val>0?val:0)+'%';
  };
  // Main interview panel
  set('fb-clarity-val','fb-clarity',clarity);
  set('fb-confidence-val','fb-confidence',confidence);
  set('fb-pace-val','fb-pace',pace);
  // AR fullscreen overlay mirror
  set('ar-fb-clarity-val','ar-fb-clarity',clarity);
  set('ar-fb-conf-val','ar-fb-conf',confidence);
  set('ar-fb-pace-val','ar-fb-pace',pace);
}

function updateLiveChips(clarity,confidence,pace) {
  const chips=document.getElementById('lf-chips'); if(!chips) return;
  const out=[];
  if(clarity>=75)    out.push('<div class="lf-chip green">✓ Clear Speech</div>');
  else if(clarity>0) out.push('<div class="lf-chip orange">⚠ Speak Clearly</div>');
  if(confidence>=70) out.push('<div class="lf-chip blue">💪 Confident</div>');
  else if(confidence>0) out.push('<div class="lf-chip orange">⚠ Speak Louder</div>');
  if(pace>=65)       out.push('<div class="lf-chip green">✓ Good Pace</div>');
  else if(pace>0)    out.push('<div class="lf-chip orange">⚠ Vary Your Pace</div>');
  if(out.length) chips.innerHTML=out.join('');
}

// ═══════════════════════════════════════════════════════════════
//  SESSION REPORT GENERATION
// ═══════════════════════════════════════════════════════════════
function generateSession() {
  const type=appState.currentInterviewType;
  const clamp=v=>Math.min(100,Math.max(30,Math.round(v)));
  let comm,conf,pace;
  if(liveScores.samples>5){
    comm=clamp(liveScores.clarity/liveScores.samples);
    conf=clamp(liveScores.confidence/liveScores.samples);
    pace=clamp(liveScores.pace/liveScores.samples);
  } else {
    comm=clamp(60+Math.random()*25); conf=clamp(55+Math.random()*30); pace=clamp(58+Math.random()*28);
  }
  const rel =clamp((comm+conf)/2+(Math.random()*10-5));
  const tech=type==='technical'||type==='system-design'?clamp(conf+Math.random()*15-3):clamp(conf-5+Math.random()*10);
  const eng =clamp((comm+pace)/2+Math.random()*10-5);
  const score=clamp((comm+conf+rel+tech+eng+pace)/6);
  const now=new Date();
  const dateStr=now.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
  const duration=Math.floor(currentQuestions.length*2.5+Math.random()*10);

  const feedbackBank={
    technical:["You demonstrated solid foundational knowledge throughout. Your explanations were methodical and well-structured. Work on adding concrete implementation examples alongside your theoretical answers — it shows depth interviewers look for.","Strong technical grasp, especially in data structures and complexity analysis. Think aloud more when solving problems: interviewers value the reasoning process as much as the final answer.","Good understanding of core CS concepts. Your confidence grew as the session progressed. Focus on reducing filler words — brief pauses signal composure better than 'um' or 'like'."],
    behavioural:["Your STAR method usage was effective. Demonstrated clear self-awareness and thoughtful reflection. Make your stories more impactful by quantifying outcomes — numbers stick with interviewers.","You communicated with genuine enthusiasm and authenticity. Work on conciseness — aim to land the core point within 90 seconds, then offer to expand if asked.","Excellent emotional intelligence shown, particularly in conflict-handling scenarios. Prepare 6-8 diverse STAR stories to avoid using the same example across multiple questions."],
    'system-design':["Good high-level architectural thinking throughout. You correctly identified scalability concerns early. Strengthen your answers by explicitly discussing trade-offs between design choices.","Systematic approach to design problems with strong fundamentals. Always clarify scale requirements upfront before proposing a solution — numbers like QPS and data volume should drive your design.","Clear architectural communication. Practice describing components in a structured sequence: data flow → storage → compute → scaling → monitoring."],
    mixed:["Well-rounded performance across technical and behavioural dimensions. Slight inconsistency in pacing — bring the same energy and structure to the first question that you show in later ones.","You transitioned smoothly between problem-solving and interpersonal questions. Focus on tightening your opening statement for each answer.","Impressive versatility. For technical questions, practice thinking out loud at every step. For behavioural ones, always close with the outcome and what you learned."],
  };
  const suggestionsBank={
    technical:[["Always clarify problem constraints before diving into a solution.","Practice implementing data structures from scratch to reinforce memory.","Reduce filler words by pausing briefly before each answer.","Prepare 2-3 real project examples for common algorithm questions."],["Review common design patterns and when to apply each one.","Practice time complexity analysis out loud until it's second nature.","Add real-world context when explaining abstract concepts.","Study system design fundamentals — this often differentiates candidates."]],
    behavioural:[["Quantify your impact in every STAR story (e.g., reduced load time by 40%).","Prepare at least 8 distinct STAR stories covering key behavioural competencies.","Practice your answers aloud — reading and speaking feel very different.","Research the company values and align your stories accordingly."]],
    'system-design':[["Always ask about scale, latency, and consistency requirements first.","Practice drawing system diagrams and explaining each component clearly.","Study real architectures (Netflix, Uber, Discord) for practical inspiration.","Be explicit about trade-offs in every design decision you make."]],
    mixed:[["Build a bank of STAR stories covering at least 6 different scenarios.","Practice switching between technical depth and plain-language explanations.","Prepare 2-3 thoughtful questions to ask the interviewer at the end.","Identify your weakest domain and dedicate focused practice time there."]],
  };
  const hlMap=[[90,'🌟 Exceptional Performance!',"You're interview-ready for top companies. Polish the edges and you're golden."],[80,'🎉 Great Performance!',"Scored above 80% — interview-ready for most companies. Keep refining your answers."],[70,'👍 Good Effort!',"Solid foundation. Use the feedback below to push your score higher."],[60,'💪 Keep Practicing!',"Good start. The detailed feedback will help you identify key growth areas."],[0,'📈 Room to Grow!',"Every expert started somewhere. Build a targeted plan from this feedback."]];
  const hl=hlMap.find(([min])=>score>=min);
  const badges=[];
  if(tech>=78) badges.push('💪 Strong Technical');
  if(comm>=78) badges.push('🗣 Great Communication');
  if(conf>=73) badges.push('😎 Confident');
  if(pace>=78) badges.push('⏱ Excellent Pacing');
  if(!badges.length) badges.push('📈 Improving');
  const fList=feedbackBank[type]||feedbackBank.technical;
  const sList=suggestionsBank[type]||suggestionsBank.technical;
  return {
    id:'session_'+Date.now(), type, role:roleNames[type], emoji:roleEmojis[type],
    date:dateStr, dateKey:now.toDateString(), duration, score,
    metrics:{comm,conf,rel,pace,tech,eng},
    headline:hl[1], summary:hl[2],
    feedbackText:fList[Math.floor(Math.random()*fList.length)],
    suggestions:sList[Math.floor(Math.random()*sList.length)],
    badges, questionsCount:currentQuestions.length,
  };
}

// ═══════════════════════════════════════════════════════════════
//  PERFORMANCE REPORT
// ═══════════════════════════════════════════════════════════════
function refreshFeedback() {
  const session=appState.currentSession||(appState.sessions.length>0?appState.sessions[appState.sessions.length-1]:null);
  if(!session) return;
  document.getElementById('fb-report-meta').textContent=session.role+' · '+session.date;
  document.getElementById('score-ring-fill').style.strokeDashoffset=314-(314*session.score/100);
  document.getElementById('report-score-big').textContent=session.score;
  document.getElementById('report-headline').textContent=session.headline;
  document.getElementById('report-summary').textContent=session.summary;
  document.getElementById('report-badges').innerHTML=session.badges.map(b=>`<span class="perf-badge">${b}</span>`).join('');
  const m=session.metrics;
  [['m-comm',m.comm,'linear-gradient(to right,#26C485,#2ecc71)','↑ Communication'],
   ['m-conf',m.conf,'linear-gradient(to right,#4A90E2,#5C6BC0)','Confidence level'],
   ['m-rel', m.rel, 'linear-gradient(to right,#F5A623,#f39c12)','Answer relevance'],
   ['m-pace',m.pace,'linear-gradient(to right,#7E57C2,#5C6BC0)','Speaking rhythm'],
   ['m-tech',m.tech,'linear-gradient(to right,#26C485,#2ecc71)','Technical depth'],
   ['m-eng', m.eng, 'linear-gradient(to right,#4A90E2,#7E57C2)','Engagement level'],
  ].forEach(([id,val,grad,note])=>{
    document.getElementById(id).textContent=val;
    const bar=document.getElementById(id+'-bar'); if(bar){bar.style.width=val+'%';bar.style.background=grad;}
    const noteEl=document.getElementById(id+'-note'); if(noteEl) noteEl.textContent=note;
  });
  document.getElementById('report-ai-feedback').textContent=session.feedbackText;
  document.getElementById('report-suggestions').innerHTML='<div style="font-size:13px;font-weight:700;color:var(--text2);margin-bottom:8px">💡 Suggestions for Improvement</div>'+session.suggestions.map(s=>`<li><span class="sugg-icon">→</span> ${s}</li>`).join('');
}

// ═══════════════════════════════════════════════════════════════
//  HISTORY
// ═══════════════════════════════════════════════════════════════
let activeHistoryFilter='all';

function refreshHistory() {
  const sessions=appState.sessions;
  document.getElementById('history-count-label').textContent=sessions.length+' session'+(sessions.length!==1?'s':'')+' completed · All time';
  renderHistoryCards(sessions);
}

function renderHistoryCards(sessions) {
  const grid=document.getElementById('history-grid');
  if(!sessions.length){grid.innerHTML='<div style="text-align:center;padding:40px;color:var(--text3);font-size:14px">No sessions yet. <a onclick="startInterview()" style="color:var(--primary);cursor:pointer;font-weight:600">Start your first interview →</a></div>';return;}
  const cMap={technical:{bg:'rgba(74,144,226,.1)',scoreColor:'var(--primary)',tag:'tag-blue'},behavioural:{bg:'rgba(38,196,133,.1)',scoreColor:'var(--success)',tag:'tag-green'},'system-design':{bg:'rgba(126,87,194,.1)',scoreColor:'var(--purple)',tag:'tag-purple'},mixed:{bg:'rgba(245,166,35,.1)',scoreColor:'var(--warning)',tag:'tag-orange'}};
  grid.innerHTML=[...sessions].reverse().map(s=>{
    const c=cMap[s.type]||cMap.technical;
    const tl=s.type==='system-design'?'System Design':s.type.charAt(0).toUpperCase()+s.type.slice(1);
    return `<div class="hist-card" data-type="${tl}" onclick="viewSessionReport('${s.id}')"><div class="hist-card-icon" style="background:${c.bg}">${s.emoji}</div><div class="hist-card-info"><div class="hist-card-role">${s.role}</div><div class="hist-card-meta">${s.date} · ${s.duration} min · ${s.questionsCount} questions</div><div class="hist-card-tags"><span class="hist-tag ${c.tag}">${tl}</span></div></div><div class="hist-card-score"><div class="hist-score-val" style="color:${c.scoreColor}">${s.score}%</div><div class="hist-score-label">Overall</div></div><button class="view-btn" onclick="event.stopPropagation();viewSessionReport('${s.id}')">View Report</button></div>`;
  }).join('');
}

function filterHistory(filter,btn) {
  activeHistoryFilter=filter;
  document.querySelectorAll('.filter-btn').forEach(b=>{b.style.background='var(--surface)';b.style.color='var(--text2)';});
  if(btn){btn.style.background='var(--primary)';btn.style.color='#fff';}
  applyHistoryFilters();
}
function searchHistory() { applyHistoryFilters(); }
function applyHistoryFilters() {
  const q=(document.getElementById('history-search').value||'').toLowerCase().trim();
  let s=appState.sessions;
  if(activeHistoryFilter!=='all') s=s.filter(x=>{const tl=x.type==='system-design'?'System Design':x.type.charAt(0).toUpperCase()+x.type.slice(1);return tl===activeHistoryFilter;});
  if(q) s=s.filter(x=>x.role.toLowerCase().includes(q)||x.date.toLowerCase().includes(q)||x.type.toLowerCase().includes(q));
  renderHistoryCards(s);
}

// ═══════════════════════════════════════════════════════════════
//  PROFILE
// ═══════════════════════════════════════════════════════════════
function refreshProfile() {
  const user=appState.currentUser; if(!user) return;
  const sessions=appState.sessions, count=sessions.length;
  const avg=count>0?Math.round(sessions.reduce((a,s)=>a+s.score,0)/count):null;
  const best=count>0?Math.max(...sessions.map(s=>s.score)):null;
  const totalMin=sessions.reduce((a,s)=>a+s.duration,0);
  document.getElementById('profile-hero-avatar').textContent=getUserInitial();
  document.getElementById('profile-hero-name').textContent=user.name;
  document.getElementById('profile-hero-email').textContent=user.email;
  let level='Beginner',levelPct=0,nextLabel='Intermediate (3 sessions)';
  if(count>=25){level='Expert';levelPct=100;nextLabel="You're at the top! 🏆";}
  else if(count>=10){level='Advanced';levelPct=Math.min(100,((count-10)/15)*100);nextLabel='Expert (25 sessions)';}
  else if(count>=3){level='Intermediate';levelPct=Math.min(100,((count-3)/7)*100);nextLabel='Advanced (10 sessions)';}
  else{levelPct=(count/3)*100;}
  document.getElementById('profile-level-text').textContent=level;
  document.getElementById('profile-streak-text').textContent='0';
  document.getElementById('profile-sessions-text').textContent=count;
  document.getElementById('pv-name').textContent=user.name;
  document.getElementById('pv-email').textContent=user.email;
  document.getElementById('pv-college').textContent=user.college||'—';
  document.getElementById('pv-degree').textContent=user.degree||'—';
  document.getElementById('pv-role').textContent=user.role||'—';
  document.getElementById('pv-level').innerHTML=`<span class="tag tag-blue">${level}</span>`;
  document.getElementById('pe-name').value=user.name;
  document.getElementById('pe-email').value=user.email;
  document.getElementById('pe-college').value=user.college||'';
  document.getElementById('pe-degree').value=user.degree||'';
  document.getElementById('pe-role').value=user.role||'';
  document.getElementById('pov-sessions').textContent=count;
  document.getElementById('pov-avg').textContent=avg!==null?avg+'%':'—';
  document.getElementById('pov-best').textContent=best!==null?best+'%':'—';
  document.getElementById('pov-time').textContent=totalMin>=60?Math.floor(totalMin/60)+'h '+(totalMin%60)+'min':totalMin+' min';
  document.getElementById('pov-joined').textContent=user.joinedAt||'—';
  document.getElementById('level-progress-bar').style.width=levelPct+'%';
  document.getElementById('level-current-label').textContent=level;
  document.getElementById('level-next-label').textContent=nextLabel;
  const sd={ds:40,algo:35,sd:25,comm:45,beh:30};
  if(count>0){
    const aT=Math.round(sessions.reduce((a,s)=>a+s.metrics.tech,0)/count);
    const aC=Math.round(sessions.reduce((a,s)=>a+s.metrics.comm,0)/count);
    const aF=Math.round(sessions.reduce((a,s)=>a+s.metrics.conf,0)/count);
    sd.ds=aT; sd.algo=Math.round((aT+aF)/2); sd.comm=aC; sd.beh=Math.round(aC*0.9);
    const sdS=sessions.filter(s=>s.type==='system-design');
    sd.sd=sdS.length>0?Math.round(sdS.reduce((a,s)=>a+s.score,0)/sdS.length):Math.min(aT,65);
  }
  Object.entries(sd).forEach(([k,v])=>{
    const bar=document.getElementById('skill-'+k); const pct=document.getElementById('skill-'+k+'-pct');
    if(bar) bar.style.width=v+'%'; if(pct) pct.textContent=v+'%';
  });
  const ach=[
    {icon:'🎯',label:'First Interview',met:count>=1,desc:count>=1?'Completed!':'Not yet'},
    {icon:'🔥',label:'5-Day Streak',met:false,desc:'Keep going!'},
    {icon:'⭐',label:'80+ Score',met:best!==null&&best>=80,desc:best!==null&&best>=80?'Unlocked!':'Not yet'},
    {icon:'🏆',label:'10 Sessions',met:count>=10,desc:count>=10?'Achieved!':(10-count)+' to go'},
  ];
  document.getElementById('achievements-grid').innerHTML=ach.map(a=>`<div style="background:var(--surface2);border-radius:12px;padding:14px;text-align:center;${a.met?'':'opacity:0.45;border:1.5px dashed var(--border)'}"><div style="font-size:24px;margin-bottom:4px">${a.icon}</div><div style="font-size:12px;font-weight:600">${a.label}</div><div style="font-size:11px;color:var(--text3)">${a.desc}</div></div>`).join('');
}

let profileEditMode=false;
function toggleEditProfile(){
  profileEditMode=!profileEditMode;
  const sec=document.getElementById('personal-details-section');
  const btn=document.getElementById('edit-profile-btn');
  const sw=document.getElementById('save-profile-btn-wrap');
  if(profileEditMode){sec.classList.add('profile-edit-mode');btn.textContent='✖ Cancel';sw.style.display='block';}
  else{cancelEditProfile();}
}
function cancelEditProfile(){
  profileEditMode=false;
  document.getElementById('personal-details-section').classList.remove('profile-edit-mode');
  document.getElementById('edit-profile-btn').textContent='✏️ Edit Profile';
  document.getElementById('save-profile-btn-wrap').style.display='none';
}
function saveProfile(){
  const user=appState.currentUser; if(!user) return;
  user.name   =document.getElementById('pe-name').value.trim()   ||user.name;
  user.email  =document.getElementById('pe-email').value.trim()  ||user.email;
  user.college=document.getElementById('pe-college').value.trim();
  user.degree =document.getElementById('pe-degree').value.trim();
  user.role   =document.getElementById('pe-role').value.trim()   ||user.role;
  saveState(); updateAllSidebars(); cancelEditProfile(); refreshProfile();
  showToast('✅ Profile saved successfully!');
}

// ═══════════════════════════════════════════════════════════════
//  TIMER
// ═══════════════════════════════════════════════════════════════
let interviewTimerInterval=null, interviewTimerSecs=0;
function resetTimer(){
  stopTimer(); interviewTimerSecs=20*60; updateTimerDisplay();
  interviewTimerInterval=setInterval(()=>{
    if(interviewTimerSecs>0){interviewTimerSecs--;updateTimerDisplay();
      if(interviewTimerSecs===60) showToast('⏰ 1 minute remaining!');
      if(interviewTimerSecs===0){showToast('⏰ Time\'s up!');finishInterview();}
    }
  },1000);
}
function stopTimer(){ clearInterval(interviewTimerInterval); interviewTimerInterval=null; }
function updateTimerDisplay(){
  const el=document.getElementById('timer-display'); if(!el) return;
  const m=Math.floor(interviewTimerSecs/60),s=interviewTimerSecs%60;
  el.textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}

// ═══════════════════════════════════════════════════════════════
//  WAVEFORM + MINI BARS
// ═══════════════════════════════════════════════════════════════
function initWaveform(){
  const el=document.getElementById('waveform'); if(!el) return; el.innerHTML='';
  for(let i=0;i<28;i++){const b=document.createElement('div');b.className='wave-bar paused';b.style.animationDelay=(i*0.06)+'s';b.style.animationDuration=(0.8+Math.random()*0.8)+'s';el.appendChild(b);}
}
function initMiniBars(){
  const el=document.getElementById('mini-bars'); if(!el) return; el.innerHTML='';
  for(let i=0;i<7;i++){const b=document.createElement('div');b.className='mini-bar';b.style.height='20%';b.style.opacity='0.15';el.appendChild(b);}
}

// ═══════════════════════════════════════════════════════════════
//  TOAST
// ═══════════════════════════════════════════════════════════════
function showToast(msg,dur=3200){
  document.querySelectorAll('.toast').forEach(t=>t.remove());
  const t=document.createElement('div');t.className='toast';t.textContent=msg;
  document.body.appendChild(t);
  setTimeout(()=>{t.style.transition='opacity .3s';t.style.opacity='0';setTimeout(()=>t.remove(),300);},dur);
}

// ═══════════════════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  initTTS();
  initWaveform();
  initMiniBars();
  if(appState.currentUser){ updateAllSidebars(); navigate('dashboard',false); }
  else { navigate('login',false); }
  history.replaceState({screen:appState.currentUser?'dashboard':'login'},'','');
});
