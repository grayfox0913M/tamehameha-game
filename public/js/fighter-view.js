// 軽量パーツグラフィック描画＆モーション制御
// 構成パーツ：「オーラ」＋「頭＋胴体ベース」＋「表情差分」＋「左手パーツ」＋「右手パーツ」

const FACE_SVGS = {
  // 通常（落ち着き）
  normal: `
    <g stroke="#1b1f2a" stroke-width="2.6" stroke-linecap="round" fill="none">
      <path d="M37 46 L46 47" />
      <path d="M63 46 L54 47" />
      <circle cx="42" cy="52" r="3.2" fill="#1b1f2a" stroke="none" />
      <circle cx="58" cy="52" r="3.2" fill="#1b1f2a" stroke="none" />
      <circle cx="41" cy="50.8" r="1.1" fill="#ffffff" stroke="none" />
      <circle cx="57" cy="50.8" r="1.1" fill="#ffffff" stroke="none" />
      <path d="M46 62 Q50 64.5 54 62" />
    </g>
  `,
  // 手拍子リズム中（軽快）
  clap: `
    <g stroke="#1b1f2a" stroke-width="2.6" stroke-linecap="round" fill="none">
      <path d="M36 45 Q42 42 46 45" />
      <path d="M54 45 Q58 42 64 45" />
      <circle cx="42" cy="51.5" r="3.4" fill="#1b1f2a" stroke="none" />
      <circle cx="58" cy="51.5" r="3.4" fill="#1b1f2a" stroke="none" />
      <circle cx="40.8" cy="50.2" r="1.2" fill="#ffffff" stroke="none" />
      <circle cx="56.8" cy="50.2" r="1.2" fill="#ffffff" stroke="none" />
      <path d="M45 61 Q50 66 55 61" fill="#ef6c6c" />
    </g>
  `,
  // 気ため（集中・気合）
  charge: `
    <g stroke="#1b1f2a" stroke-width="2.8" stroke-linecap="round" fill="none">
      <path d="M35 45 L47 49" />
      <path d="M65 45 L53 49" />
      <ellipse cx="42" cy="53" rx="3.2" ry="2.4" fill="#1b1f2a" stroke="none" />
      <ellipse cx="58" cy="53" rx="3.2" ry="2.4" fill="#1b1f2a" stroke="none" />
      <path d="M44 62 L56 62" stroke-width="3" />
      <path d="M33 56 L35 59" stroke="#f59e0b" stroke-width="1.8" />
    </g>
  `,
  // 攻撃（咆哮！）
  attack: `
    <g stroke="#1b1f2a" stroke-width="2.8" stroke-linecap="round" fill="none">
      <path d="M34 43 L47 49" />
      <path d="M66 43 L53 49" />
      <circle cx="42" cy="52" r="3.5" fill="#1b1f2a" stroke="none" />
      <circle cx="58" cy="52" r="3.5" fill="#1b1f2a" stroke="none" />
      <circle cx="42" cy="52" r="1.3" fill="#fff" stroke="none" />
      <circle cx="58" cy="52" r="1.3" fill="#fff" stroke="none" />
      <rect x="43" y="59" width="14" height="9" rx="4" fill="#dc2626" stroke="#1b1f2a" stroke-width="2.4" />
      <path d="M45 61.5 L55 61.5" stroke="#fff" stroke-width="2" />
    </g>
  `,
  // ガード（歯を食いしばる真剣顔）
  guard: `
    <g stroke="#1b1f2a" stroke-width="2.8" stroke-linecap="round" fill="none">
      <path d="M35 46 L46 49" />
      <path d="M65 46 L54 49" />
      <path d="M38 53 L46 53" stroke-width="3" />
      <path d="M54 53 L62 53" stroke-width="3" />
      <rect x="43" y="60" width="14" height="5" rx="2" fill="#ffffff" stroke="#1b1f2a" stroke-width="2.2" />
      <path d="M47 60 L47 65 M50 60 L50 65 M53 60 L53 65" stroke-width="1.4" />
    </g>
  `,
  // 被弾（＞＜ダメージ顔）
  hit: `
    <g stroke="#1b1f2a" stroke-width="2.8" stroke-linecap="round" fill="none">
      <path d="M37 48 L45 52 L37 56" />
      <path d="M63 48 L55 52 L63 56" />
      <path d="M43 64 Q50 58 57 64" fill="#991b1b" />
      <circle cx="67" cy="45" r="2.2" fill="#38bdf8" stroke="none" />
    </g>
  `,
  // 勝利（満面の笑み）
  win: `
    <g stroke="#1b1f2a" stroke-width="2.8" stroke-linecap="round" fill="none">
      <path d="M37 51 Q42 45 47 51" />
      <path d="M53 51 Q58 45 63 51" />
      <path d="M42 60 Q50 69 58 60 Z" fill="#f87171" stroke="#1b1f2a" stroke-width="2.2" />
    </g>
  `,
  // 敗北（ガックリ）
  lose: `
    <g stroke="#1b1f2a" stroke-width="2.6" stroke-linecap="round" fill="none">
      <path d="M36 49 L46 46" />
      <path d="M64 49 L54 46" />
      <path d="M39 54 L45 54" />
      <path d="M55 54 L61 54" />
      <path d="M44 65 Q50 60 56 65" />
      <path d="M66 52 Q68 58 66 60" stroke="#60a5fa" stroke-width="2.2" />
    </g>
  `
};

// 手パーツ差分（右手基準で描画し、左手はCSSで水平反転して共用・軽量化）
const HAND_SVGS = {
  // パー（手拍子用）
  open: `
    <svg viewBox="0 0 64 64" class="hand-svg">
      <g stroke="#1b1f2a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <path d="M22 48 C15 44 13 33 17 26 C19 22 23 24 23 29 L24 20 C24 15 30 15 30 20 L32 18 C33 13 39 14 38 20 L41 21 C43 16 48 18 46 24 L48 28 C51 25 54 28 51 34 C48 43 42 50 32 50 Z" fill="#ffdfc4" />
        <path d="M25 36 Q33 33 41 38" fill="none" stroke="#eab396" stroke-width="2" />
      </g>
    </svg>
  `,
  // グー（基本待機・構え）
  fist: `
    <svg viewBox="0 0 64 64" class="hand-svg">
      <g stroke="#1b1f2a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <rect x="16" y="22" width="32" height="26" rx="11" fill="#ffdfc4" />
        <path d="M22 23 L22 33 M30 22 L30 33 M38 23 L38 33" />
        <path d="M18 35 Q30 31 44 35" fill="#f5cca8" />
      </g>
    </svg>
  `,
  // 気練り手（ためる用の丸めた掌＋気グロー）
  charge: `
    <svg viewBox="0 0 64 64" class="hand-svg">
      <circle cx="32" cy="34" r="18" fill="rgba(56, 189, 248, 0.28)" />
      <g stroke="#1b1f2a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <path d="M16 38 C14 26 22 18 34 18 C45 18 50 26 47 36 C45 43 39 47 30 47 C22 47 18 43 16 38 Z" fill="#ffdfc4" />
        <circle cx="32" cy="33" r="8" fill="#fef08a" stroke="#38bdf8" stroke-width="2.4" />
      </g>
    </svg>
  `,
  // ガード手（バリアを張る開掌）
  guard: `
    <svg viewBox="0 0 64 64" class="hand-svg">
      <polygon points="32,8 54,20 54,44 32,56 10,44 10,20" fill="rgba(96, 165, 250, 0.28)" stroke="#60a5fa" stroke-width="2.5" />
      <g stroke="#1b1f2a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <rect x="19" y="18" width="26" height="30" rx="9" fill="#ffdfc4" />
        <path d="M25 19 L25 30 M32 18 L32 30 M39 19 L39 30" />
      </g>
    </svg>
  `,
  // 波突き出し手（かめはめ波発射掌！）
  thrust: `
    <svg viewBox="0 0 64 64" class="hand-svg">
      <circle cx="32" cy="32" r="23" fill="rgba(250, 204, 21, 0.35)" />
      <g stroke="#1b1f2a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <path d="M14 34 C14 20 23 13 33 13 C43 13 51 21 51 34 C51 45 43 52 32 52 C21 52 14 45 14 34 Z" fill="#ffdfc4" />
        <path d="M22 25 Q32 20 42 25" fill="none" />
        <circle cx="32" cy="34" r="9.5" fill="#ffffff" stroke="#38bdf8" stroke-width="3" />
      </g>
    </svg>
  `
};

function createBodySvg(theme) {
  const isPlayer = theme === 'player';
  const giMain = isPlayer ? '#2563eb' : '#e11d48';
  const giDark = isPlayer ? '#1d4ed8' : '#be123c';
  const belt = isPlayer ? '#facc15' : '#fde047';
  const hair = isPlayer ? '#0f172a' : '#31102f';
  const band = isPlayer ? '#38bdf8' : '#fb7185';

  // 頭＋胴体一体型SVG（中央の <g class="face-slot"> に表情パーツを差し込む）
  return `
    <svg viewBox="0 0 100 115" class="body-svg" aria-hidden="true">
      <!-- 胴体（道着） -->
      <g stroke="#1b1f2a" stroke-width="3" stroke-linejoin="round">
        <path d="M22 108 L27 74 Q50 67 73 74 L78 108 Z" fill="${giMain}" />
        <!-- 襟・インナー -->
        <polygon points="38,73 50,91 62,73" fill="#ffdfc4" />
        <path d="M36 73 L50 93 L64 73" fill="none" stroke="${giDark}" stroke-width="4" />
        <!-- 帯 -->
        <rect x="26" y="96" width="48" height="8" rx="3" fill="${belt}" />
      </g>

      <!-- 頭部輪郭 -->
      <g stroke="#1b1f2a" stroke-width="3" stroke-linejoin="round">
        <circle cx="27" cy="52" r="5" fill="#f5cca8" />
        <circle cx="73" cy="52" r="5" fill="#f5cca8" />
        <rect x="30" y="28" width="40" height="42" rx="18" fill="#ffdfc4" />
        <!-- 鉢巻・バンダナ -->
        <rect x="29" y="34" width="42" height="7" rx="3" fill="${band}" />
        <!-- 髪パーツ -->
        <path d="M26 37 L20 24 L33 28 L37 14 L48 25 L56 12 L62 26 L77 20 L73 37 Q50 32 26 37 Z" fill="${hair}" />
      </g>

      <!-- 表情差し替えスロット -->
      <g class="face-slot">${FACE_SVGS.normal}</g>
    </svg>
  `;
}

export class FighterView {
  constructor(mountEl, role = 'player') {
    this.mountEl = mountEl;
    this.role = role; // 'player' | 'cpu'
    this.currentFace = 'normal';
    this.currentHand = 'fist';
    this.currentPose = 'idle';
    this.renderBase();
  }

  renderBase() {
    this.mountEl.innerHTML = `
      <div class="fighter-rig role-${this.role} pose-idle" data-pose="idle">
        <div class="part-aura"></div>
        <div class="part-guard-dome"></div>
        <div class="part-clap-ring"></div>
        <div class="part-charge-orb"></div>
        <div class="part-body-wrap">
          ${createBodySvg(this.role)}
        </div>
        <div class="part-hand part-hand-left">${HAND_SVGS.fist}</div>
        <div class="part-hand part-hand-right">${HAND_SVGS.fist}</div>
        <div class="fighter-popup" aria-live="polite"></div>
      </div>
    `;

    this.rigEl = this.mountEl.querySelector('.fighter-rig');
    this.auraEl = this.mountEl.querySelector('.part-aura');
    this.faceSlotEl = this.mountEl.querySelector('.face-slot');
    this.leftHandEl = this.mountEl.querySelector('.part-hand-left');
    this.rightHandEl = this.mountEl.querySelector('.part-hand-right');
    this.popupEl = this.mountEl.querySelector('.fighter-popup');
  }

  setFace(faceKey) {
    const key = FACE_SVGS[faceKey] ? faceKey : 'normal';
    if (this.currentFace === key) return;
    this.currentFace = key;
    this.faceSlotEl.innerHTML = FACE_SVGS[key];
  }

  setHands(leftKey, rightKey = leftKey) {
    const lHtml = HAND_SVGS[leftKey] || HAND_SVGS.fist;
    const rHtml = HAND_SVGS[rightKey] || HAND_SVGS.fist;
    this.leftHandEl.innerHTML = lHtml;
    this.rightHandEl.innerHTML = rHtml;
  }

  setPose(poseName, faceKey, leftHandKey, rightHandKey = leftHandKey) {
    // 同じクラップポーズを連続再生できるよう一度クラスを付け直す
    this.rigEl.className = `fighter-rig role-${this.role}`;
    void this.rigEl.offsetWidth; // reflow for animation re-trigger
    this.rigEl.classList.add(`pose-${poseName}`);
    this.rigEl.dataset.pose = poseName;
    this.setFace(faceKey);
    this.setHands(leftHandKey, rightHandKey);
  }

  updateKiAura(ki) {
    const ratio = Math.min(1, Math.max(0, ki / 4));
    const scale = (0.75 + ratio * 0.65).toFixed(2);
    const opacity = ki > 0.05 ? (0.25 + ratio * 0.65).toFixed(2) : '0';
    this.auraEl.style.setProperty('--aura-scale', scale);
    this.auraEl.style.setProperty('--aura-opacity', opacity);
  }

  showPopup(text, tone = 'info') {
    if (!text) {
      this.popupEl.className = 'fighter-popup';
      this.popupEl.textContent = '';
      return;
    }
    this.popupEl.className = 'fighter-popup';
    void this.popupEl.offsetWidth;
    this.popupEl.textContent = text;
    this.popupEl.classList.add('show', `tone-${tone}`);
  }

  // リズムビートに応じたモーション再生
  playBeat(beatType) {
    if (beatType === 'pan1' || beatType === 'pan2') {
      this.setPose('clap', 'clap', 'open', 'open');
    } else if (beatType === 'act') {
      this.setPose('act-ready', 'charge', 'fist', 'fist');
    } else {
      this.setPose('idle', 'normal', 'fist', 'fist');
    }
  }

  // 行動処理フェーズのモーション再生
  playAction(action, tookCleanDamage = false) {
    if (tookCleanDamage && action.type !== 'attack') {
      this.setPose('hit', 'hit', 'open', 'open');
      return;
    }

    if (action.type === 'charge') {
      this.setPose('charge', 'charge', 'charge', 'charge');
    } else if (action.type === 'guard') {
      this.setPose('guard', 'guard', 'guard', 'guard');
    } else if (action.type === 'attack') {
      this.setPose('wave2', 'attack', 'thrust', 'thrust');
    } else {
      this.setPose('idle', 'normal', 'fist', 'fist');
    }
  }

  triggerHitShake() {
    this.rigEl.classList.add('is-damaged');
    this.setFace('hit');
    setTimeout(() => {
      this.rigEl.classList.remove('is-damaged');
    }, 520);
  }

  playMatchEnd(didWin, isDraw = false) {
    if (isDraw) {
      this.setPose('idle', 'guard', 'fist', 'fist');
    } else if (didWin) {
      this.setPose('win', 'win', 'open', 'open');
    } else {
      this.setPose('lose', 'lose', 'fist', 'fist');
    }
  }
}
