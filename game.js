/* =============================================
   타이밍 인형뽑기 - game.js
   ============================================= */

// ── 상수 정의 ──────────────────────────────────
const MAX_TIME   = 20;       // 타이머 최대 초
const TICK_MS    = 16;       // 업데이트 간격 (약 60fps)
const COST       = 10;       // 1회 비용
const INITIAL_COINS = 100;

// 등급 정의: 오차(초) 기준
const GRADES = [
  { id: 'S',  maxDiff: 0.10, label: '★ S',  color: '#ffd700', doll: '🏆', name: '황금 트로피 인형',   reward: 50 },
  { id: 'A',  maxDiff: 0.30, label: '▲ A',  color: '#ff6b6b', doll: '🦄', name: '유니콘 인형',        reward: 30 },
  { id: 'B',  maxDiff: 0.60, label: '◆ B',  color: '#a78bfa', doll: '🐻', name: '큰 곰돌이 인형',     reward: 20 },
  { id: 'C',  maxDiff: 1.00, label: '● C',  color: '#60a5fa', doll: '🐰', name: '토끼 인형',          reward: 10 },
  { id: 'D',  maxDiff: 2.00, label: '▼ D',  color: '#4ade80', doll: '🐸', name: '개구리 인형',        reward: 5  },
  { id: 'F',  maxDiff: Infinity, label: '✕ F', color: '#94a3b8', doll: '🧦', name: '짝짝이 양말...',  reward: 0  },
];

// 기계 안에 배치할 인형 이모지 목록
const DISPLAY_DOLLS = ['🐻','🐼','🐨','🦊','🐰','🦁','🐯','🐸','🐧','🦄','🐱','🐶'];

// ── 게임 상태 ───────────────────────────────────
let state = {
  phase:      'idle',   // idle | running | animating
  currentTime: 0,
  targetTime:  7.00,
  coins:       INITIAL_COINS,
  collection:  {},      // { dolName: count }
  totalDolls:  0,
  lastTimestamp: null,
};

// ── DOM 참조 ────────────────────────────────────
const $ = id => document.getElementById(id);
const coinDisplay       = $('coinDisplay');
const dollCountDisplay  = $('dollCount');
const targetTimeDisplay = $('targetTimeDisplay');
const currentTimeDisplay= $('currentTimeDisplay');
const timerBarFill      = $('timerBarFill');
const targetMarker      = $('targetMarker');
const currentMarkerDot  = $('currentMarkerDot');
const grabBtn           = $('grabBtn');
const startBtn          = $('startBtn');
const customTargetInput = $('customTargetInput');
const setTargetBtn      = $('setTargetBtn');
const randomTargetBtn   = $('randomTargetBtn');
const crane             = $('crane');
const craneWire         = $('craneWire');
const craneClaw         = $('craneClaw');
const dollsContainer    = $('dollsContainer');
const grabbedDoll       = $('grabbedDoll');
const resultOverlay     = $('resultOverlay');
const resultCard        = $('resultCard');
const resultSparks      = $('resultSparks');
const resultDollDisplay = $('resultDollDisplay');
const resultGrade       = $('resultGrade');
const resultDiff        = $('resultDiff');
const resultName        = $('resultName');
const nextBtn           = $('nextBtn');
const collectionOverlay = $('collectionOverlay');
const collectionGrid    = $('collectionGrid');
const openCollection    = $('openCollection');
const closeCollection   = $('closeCollection');
const toast             = $('toast');
const gradeList         = $('gradeList');
const machineLights     = $('machineLights');

let rafId = null;

// ── 초기화 ──────────────────────────────────────
function init() {
  buildBgStars();
  buildMachineLights();
  buildGradeList();
  buildDollsDisplay();
  updateUI();
  updateTargetMarker();
}

function buildBgStars() {
  const container = $('bgStars');
  for (let i = 0; i < 80; i++) {
    const star = document.createElement('div');
    star.className = 'star';
    const size = Math.random() * 3 + 1;
    star.style.cssText = `
      width:${size}px; height:${size}px;
      top:${Math.random()*100}%; left:${Math.random()*100}%;
      --dur:${(Math.random()*3+2).toFixed(1)}s;
    `;
    container.appendChild(star);
  }
}

function buildMachineLights() {
  const colors = ['#ff2d78','#00f5ff','#ffe600','#39ff14','#bf00ff','#ff6b00'];
  for (let i = 0; i < 6; i++) {
    const light = document.createElement('div');
    light.className = 'machine-light';
    light.style.cssText = `background:${colors[i]};color:${colors[i]};--delay:${(i*0.3+0.5).toFixed(1)}s;`;
    machineLights.appendChild(light);
  }
}

function buildGradeList() {
  gradeList.innerHTML = '';
  GRADES.forEach(g => {
    const item = document.createElement('div');
    item.className = 'grade-item';
    item.style.borderLeftColor = g.color;
    const rangeText = g.maxDiff === Infinity
      ? `±2.00초 이상`
      : `±${g.maxDiff.toFixed(2)}초 이내`;
    item.innerHTML = `
      <span class="grade-badge pixel-font" style="color:${g.color}">${g.label}</span>
      <div class="grade-info">
        <span class="grade-range pixel-font">${rangeText}</span>
      </div>
      <span class="grade-doll">${g.doll}</span>
    `;
    gradeList.appendChild(item);
  });
}

function buildDollsDisplay() {
  dollsContainer.innerHTML = '';
  const count = 8;
  const pool = [...DISPLAY_DOLLS].sort(() => Math.random() - 0.5).slice(0, count);
  pool.forEach((emoji, i) => {
    const el = document.createElement('div');
    el.className = 'doll-item';
    el.textContent = emoji;
    el.style.animationDelay = `${(i * 0.25).toFixed(2)}s`;
    el.style.animationDuration = `${(1.5 + Math.random()).toFixed(2)}s`;
    dollsContainer.appendChild(el);
  });
}

// ── 타이머 루프 ─────────────────────────────────
function startTimer() {
  if (state.phase !== 'idle') return;
  if (state.coins < COST) {
    showToast('코인이 부족합니다! 🪙');
    return;
  }
  state.coins -= COST;
  state.phase = 'running';
  state.currentTime = 0;
  state.lastTimestamp = null;

  // 크레인 초기 상태
  setCranePosition(50);
  craneWire.style.height = '80px';
  craneClaw.className = 'crane-claw claw-open';
  grabbedDoll.classList.add('hidden');

  startBtn.disabled = true;
  grabBtn.disabled = false;
  grabBtn.classList.add('pulse');
  updateUI();

  rafId = requestAnimationFrame(timerLoop);
}

function timerLoop(timestamp) {
  if (!state.lastTimestamp) state.lastTimestamp = timestamp;
  const delta = (timestamp - state.lastTimestamp) / 1000;
  state.lastTimestamp = timestamp;

  state.currentTime += delta;
  if (state.currentTime >= MAX_TIME) {
    state.currentTime = 0; // 루프
  }

  updateTimerDisplay();

  if (state.phase === 'running') {
    rafId = requestAnimationFrame(timerLoop);
  }
}

function stopAndGrab() {
  if (state.phase !== 'running') return;
  cancelAnimationFrame(rafId);
  rafId = null;
  state.phase = 'animating';

  grabBtn.disabled = true;
  grabBtn.classList.remove('pulse');

  const diff = Math.abs(state.currentTime - state.targetTime);
  const grade = getGrade(diff);

  // 크레인 애니메이션 후 결과 표시
  runCraneAnimation(grade, diff);
}

function getGrade(diff) {
  return GRADES.find(g => diff <= g.maxDiff) || GRADES[GRADES.length - 1];
}

// ── UI 업데이트 ─────────────────────────────────
function updateUI() {
  coinDisplay.textContent = state.coins;
  dollCountDisplay.textContent = state.totalDolls;
}

function updateTimerDisplay() {
  const t = state.currentTime;
  currentTimeDisplay.textContent = t.toFixed(2);
  // 바 너비
  const pct = (t / MAX_TIME) * 100;
  timerBarFill.style.width = pct + '%';
  currentMarkerDot.style.left = pct + '%';
}

function updateTargetMarker() {
  const pct = (state.targetTime / MAX_TIME) * 100;
  targetMarker.style.left = pct + '%';
  targetTimeDisplay.textContent = state.targetTime.toFixed(2);
}

// ── 크레인 애니메이션 ───────────────────────────
function setCranePosition(pct) {
  crane.style.left = pct + '%';
}

function runCraneAnimation(grade, diff) {
  const grabbed = grade.id !== 'F';

  // 1) 크레인 랜덤 위치로 이동
  crane.style.transition = 'left 0.5s cubic-bezier(0.4,0,0.2,1)';
  const targetX = 15 + Math.random() * 55; // 15%~70% 범위
  setCranePosition(targetX);

  setTimeout(() => {
    // 2) 집게 내려가기
    craneWire.style.transition = 'height 0.6s ease-in-out';
    craneWire.style.height = '175px';

    setTimeout(() => {
      // 3) 집게 닫기
      craneClaw.className = 'crane-claw claw-closed';

      // 성공 시 인형 크레인에 붙임
      if (grabbed) {
        grabbedDoll.textContent = grade.doll;
        grabbedDoll.style.transition = 'none';
        grabbedDoll.style.left = targetX + '%';
        grabbedDoll.style.top  = '178px';
        grabbedDoll.classList.remove('hidden');
      }

      setTimeout(() => {
        // 4) 크레인 올라가기
        craneWire.style.height = '80px';
        if (grabbed) {
          grabbedDoll.style.transition = 'top 0.6s ease-in-out';
          grabbedDoll.style.top = '68px';
        }

        setTimeout(() => {
          // 5) 출구(오른쪽)로 이동
          crane.style.transition = 'left 0.5s ease';
          setCranePosition(85);
          if (grabbed) {
            grabbedDoll.style.transition = 'left 0.5s ease';
            grabbedDoll.style.left = '85%';
          }

          setTimeout(() => {
            // 6) 집게 열고 인형 낙하
            craneClaw.className = 'crane-claw claw-open';
            if (grabbed) {
              grabbedDoll.style.transition = 'top 0.4s ease-in';
              grabbedDoll.style.top = '240px';
            }

            setTimeout(() => {
              // 7) 결과 표시
              showResult(grade, diff);
            }, 600);
          }, 650);
        }, 750);
      }, 450);
    }, 300);
  }, 600);
}

// ── 결과 화면 ───────────────────────────────────
function showResult(grade, diff) {
  // 컬렉션 업데이트
  if (grade.id !== 'F') {
    state.collection[grade.name] = (state.collection[grade.name] || 0) + 1;
    state.totalDolls++;
    state.coins += grade.reward; // 보상 코인
  }
  updateUI();

  // 결과 카드 설정
  resultDollDisplay.textContent = grade.doll;
  resultGrade.textContent = grade.label;
  resultGrade.style.color = grade.color;
  resultDiff.textContent  = `오차: ±${diff.toFixed(2)}초`;
  resultName.textContent  = grade.name;

  if (grade.reward > 0) {
    resultName.textContent += `  (+${grade.reward}🪙)`;
  }

  // 결과 카드 테두리 색상 변경
  resultCard.style.borderColor = grade.color;
  resultCard.style.boxShadow   = `0 0 40px ${grade.color}66, inset 0 0 30px rgba(0,0,50,0.5)`;

  // 파티클 연출 (S/A 등급만)
  resultSparks.innerHTML = '';
  if (grade.id === 'S' || grade.id === 'A') {
    spawnSparks(grade.color, grade.id === 'S' ? 30 : 18);
  }

  resultOverlay.classList.remove('hidden');
}

function spawnSparks(color, count) {
  const colors = color === '#ffd700'
    ? ['#ffd700','#fff700','#ffaa00','#ff6600']
    : ['#ff6b6b','#ff2d78','#ff9900','#ffcc00'];

  for (let i = 0; i < count; i++) {
    const spark = document.createElement('div');
    spark.className = 'spark';
    const angle = (Math.random() * 360) * (Math.PI / 180);
    const dist  = 100 + Math.random() * 150;
    spark.style.cssText = `
      left: ${40 + Math.random()*20}%;
      top:  ${30 + Math.random()*20}%;
      background: ${colors[Math.floor(Math.random()*colors.length)]};
      --tx: ${(Math.cos(angle)*dist).toFixed(0)}px;
      --ty: ${(Math.sin(angle)*dist).toFixed(0)}px;
      --dur: ${(0.5 + Math.random()*0.8).toFixed(2)}s;
      width: ${4 + Math.random()*6}px;
      height: ${4 + Math.random()*6}px;
      animation-delay: ${(Math.random()*0.3).toFixed(2)}s;
    `;
    resultSparks.appendChild(spark);
  }
}

function hideResult() {
  resultOverlay.classList.add('hidden');
  state.phase = 'idle';
  startBtn.disabled = false;
  grabBtn.disabled  = true;
  // 크레인 리셋
  crane.classList.remove('moving');
  crane.style.transition = 'none';
  setCranePosition(50);
  setTimeout(() => { crane.style.transition = ''; }, 50);
  craneWire.style.transition = 'none';
  craneWire.style.height = '80px';
  setTimeout(() => { craneWire.style.transition = ''; }, 50);
  craneClaw.className = 'crane-claw claw-open';
  grabbedDoll.classList.add('hidden');
  // 현재 시간 표시 리셋
  state.currentTime = 0;
  updateTimerDisplay();
}

// ── 컬렉션 패널 ─────────────────────────────────
function openCollectionPanel() {
  collectionGrid.innerHTML = '';
  const entries = Object.entries(state.collection);
  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'collection-empty pixel-font';
    empty.textContent = '아직 인형이 없어요 😢';
    collectionGrid.appendChild(empty);
  } else {
    // 등급 순으로 정렬
    const gradeOrder = { '황금 트로피 인형': 0, '유니콘 인형': 1, '큰 곰돌이 인형': 2, '토끼 인형': 3, '개구리 인형': 4 };
    entries.sort((a, b) => (gradeOrder[a[0]] ?? 99) - (gradeOrder[b[0]] ?? 99));
    entries.forEach(([name, count]) => {
      const grade = GRADES.find(g => g.name === name) || GRADES[GRADES.length - 1];
      const item  = document.createElement('div');
      item.className = 'collection-item';
      item.innerHTML = `
        <div class="coll-doll">${grade.doll}</div>
        <div class="coll-name pixel-font">${name}</div>
        <div class="coll-count pixel-font">×${count}</div>
      `;
      collectionGrid.appendChild(item);
    });
  }
  collectionOverlay.classList.remove('hidden');
}

// ── 토스트 메시지 ───────────────────────────────
let toastTimer = null;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 2500);
}

// ── 이벤트 바인딩 ───────────────────────────────
startBtn.addEventListener('click', startTimer);

grabBtn.addEventListener('click', stopAndGrab);

// 키보드 스페이스바/엔터로도 GRAB 가능
document.addEventListener('keydown', e => {
  if ((e.code === 'Space' || e.code === 'Enter') && state.phase === 'running') {
    e.preventDefault();
    stopAndGrab();
  }
  if (e.code === 'Space' && state.phase === 'idle' && !startBtn.disabled) {
    e.preventDefault();
    startTimer();
  }
});

randomTargetBtn.addEventListener('click', () => {
  const t = (Math.floor(Math.random() * 195) / 10 + 0.5); // 0.5 ~ 19.5
  state.targetTime = parseFloat(t.toFixed(1));
  updateTargetMarker();
  showToast(`목표 시간: ${state.targetTime.toFixed(2)}초 🎲`);
});

setTargetBtn.addEventListener('click', () => {
  const val = parseFloat(customTargetInput.value);
  if (isNaN(val) || val < 0.5 || val > 19.5) {
    showToast('0.5 ~ 19.5 사이로 입력하세요!');
    return;
  }
  state.targetTime = parseFloat(val.toFixed(2));
  updateTargetMarker();
  customTargetInput.value = '';
  showToast(`목표 시간: ${state.targetTime.toFixed(2)}초 ✅`);
});

customTargetInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') setTargetBtn.click();
});

nextBtn.addEventListener('click', hideResult);

openCollection.addEventListener('click', openCollectionPanel);
closeCollection.addEventListener('click', () => collectionOverlay.classList.add('hidden'));

// ── 시작 ────────────────────────────────────────
init();
