/* セトリバ（デモ）「空中さんぽ」の道すじと動き。
   座標は camp_model.js と同じ実寸（m＝入口から上流へ・w＝土手のふもとから川へ・h＝高さ、単位メートル）。
   ・カメラなし：この道すじを「自分の目」が飛ぶ（一人称）
   ・AR：この道すじを案内役の鳥が飛ぶ（スマホの視点は動かせないため）
   区画図（camp_model.js）を直したら、ここの点も合わせて直す。 */
import { toModel, SCALE, LIFT } from './camp_model.js';

// 立ち寄るポイント。cam＝浮かぶ位置、look＝見る先、say＝一言
export const STOPS = [
  // 高さは模型の強調（建物・木は実際の約4倍）に合わせて高め。屋根や木にぶつからない高さ＝28m 前後
  { cam: [-12, 0, 30], look: [8, 20, 3], say: '① 入口・ハブ', sub: '受付・炊事場・トイレが集まる' },
  { cam: [-6, 36, 28], look: [6, 62, 1], say: '🛶 カヤック乗り場', sub: '川べりで30分レッスン、そのあと2時間' },
  { cam: [22, 26, 28], look: [40, 46, 1], say: 'みんなの原っぱ', sub: 'キャンプしない人も無料・噴水あり' },
  { cam: [40, 0, 30], look: [50, 24, 2], say: '② ファミリー', sub: 'テント8m四方＋車の区画が12' },
  { cam: [80, 22, 28], look: [98, 43, 0], say: 'じゃぶじゃぶ池', sub: 'はだしで水あそびできる池' },
  { cam: [120, 20, 28], look: [139, 40, 2], say: '③ 焚き火ひろば', sub: '区画から離して、煙が届きにくい' },
  { cam: [160, 22, 28], look: [178, 42, 0], say: 'いきもの池', sub: '長靴をはいて生き物さがし' },
  { cam: [192, 32, 28], look: [175, 12, 2], say: '④ ソロ', sub: '1人用の静かなミニ区画' },
  { cam: [212, 6, 30], look: [232, 32, 2], say: '⑤ 川側ワイド・グループ', sub: '川の見える区画と、2〜3家族用' },
];

const START = { cam: [-4, -40, 34], look: [-2, 2, 8] };          // 土手の上の道（入口の手前）
const GATE_IN = { cam: [-2, -6, 25], look: [4, 16, 6] };          // ゲートの真上を越える
export const GATE = { m: -2, w: 0, width: 12, height: 3 };        // 入口の坂のふもと（実寸・高さは LIFT 倍で建てる）
const CENTER = [136, 22, 0];
const RING = { r: 180, h: 100 };                                   // 最後にぐるりと回る輪（実寸）
const T = { intro: 3.2, gate: 2.6, move: 2.4, dwell: 2.6, rise: 3.6, lap: 9.0, end: 1.6 };  // 秒

const V = ([m, w, h]) => toModel(m, w, h);

/* 道すじを作る。返す関数 at(t) で、t 秒目の { pos, look, say, sub, phase } が分かる */
// ring：AR では鳥が画面の外へ出ないよう、小さく低い輪を渡す（{ r, h }）
export function makeTour(THREE, ring = RING) {
  const RING = ring;
  const vec = a => new THREE.Vector3(...V(a));
  const camPts = [START.cam, GATE_IN.cam, ...STOPS.map(s => s.cam)].map(vec);
  const lookPts = [START.look, GATE_IN.look, ...STOPS.map(s => s.look)].map(vec);
  const curve = new THREE.CatmullRomCurve3(camPts, false, 'centripetal', 0.5);
  const center = vec(CENTER);
  const th0 = Math.atan2(-(STOPS.at(-1).cam[1] - CENTER[1]), STOPS.at(-1).cam[0] - CENTER[0]);   // 最後のポイントの方角から輪に入る
  const ringAt = th => new THREE.Vector3(center.x + Math.cos(th) * RING.r * SCALE, RING.h * SCALE, center.z + Math.sin(th) * RING.r * SCALE);

  // 区間の並び：導入 → ゲート → (移動・立ち寄り)×N → 舞い上がる → ぐるり → おわり
  const segs = [];
  segs.push({ kind: 'move', i: 0, dur: T.intro, say: 'セトリバへ ようこそ', sub: '土手の上から、入口のゲートへ' });
  segs.push({ kind: 'move', i: 1, dur: T.gate, say: 'ゲートを こえて 中へ', sub: '' });
  STOPS.forEach((s, k) => {
    segs.push({ kind: 'move', i: k + 2, dur: T.move, say: s.say, sub: s.sub, stop: k });
    segs.push({ kind: 'dwell', i: k + 2, dur: T.dwell, say: s.say, sub: s.sub, stop: k });
  });
  segs.push({ kind: 'rise', dur: T.rise, say: '空へ 舞い上がって', sub: 'キャンプ場を ぐるりと' });
  segs.push({ kind: 'lap', dur: T.lap, say: 'セトリバ ぜんたい', sub: '5ゾーン・30区画・長さ 約272m' });
  segs.push({ kind: 'end', dur: T.end, say: 'セトリバ ぜんたい', sub: '5ゾーン・30区画・長さ 約272m' });
  let acc = 0; segs.forEach(s => { s.t0 = acc; acc += s.dur; });
  const total = acc;
  const ease = x => x * x * (3 - 2 * x);
  const n = camPts.length - 1;

  function at(t) {
    t = Math.max(0, Math.min(total - 1e-6, t));
    const s = segs.find(g => t >= g.t0 && t < g.t0 + g.dur) || segs.at(-1);
    const u = (t - s.t0) / s.dur;
    const out = { say: s.say, sub: s.sub, phase: s.kind, stop: s.stop ?? -1, total, seg: s };
    if (s.kind === 'move' && s.i === 0) {          // 導入：土手の上で、少し高いところから降りてくる
      out.pos = camPts[0].clone(); out.pos.y += (1 - ease(u)) * 10 * SCALE;
      out.look = lookPts[0].clone();
    } else if (s.kind === 'move') {
      const a = s.i - 1, e = ease(u);
      out.pos = curve.getPoint((a + e) / n);
      out.look = lookPts[a].clone().lerp(lookPts[s.i], e);
    } else if (s.kind === 'dwell') {
      out.pos = camPts[s.i].clone(); out.look = lookPts[s.i].clone();
      out.pos.y += Math.sin(u * Math.PI) * 1.2 * SCALE;      // ふわっと浮く
    } else if (s.kind === 'rise') {
      const e = ease(u); out.pos = camPts[n].clone().lerp(ringAt(th0), e);
      out.pos.y += Math.sin(u * Math.PI) * 20 * SCALE;
      out.look = lookPts[n].clone().lerp(center, e);
    } else {   // lap：輪を1周（少し早め・出だしだけ加速）／end：惰性で少し進んで止まる
      const k = 0.1;
      const lap = s.kind === 'lap' ? (u < k ? u * u / (2 * k) : u - k / 2) / (1 - k / 2) : 1 + 0.12 * Math.sin(u * Math.PI / 2);
      out.pos = ringAt(th0 + lap * Math.PI * 2);
      out.look = center.clone();
    }
    return out;
  }
  return { at, total, segs, stops: STOPS.map(s => vec(s.look)), center };
}

/* 入口のゲート（模型には無いので、ここで建てる） */
export function makeGate(THREE) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 0.9 });
  const sign = new THREE.MeshStandardMaterial({ color: '#F2CB45', roughness: 0.7 });
  const H = GATE.height * LIFT, W = GATE.width;
  const post = () => new THREE.Mesh(new THREE.BoxGeometry(0.9, H, 0.9), wood);
  const p1 = post(); p1.position.set(-W / 2, H / 2, 0); g.add(p1);
  const p2 = post(); p2.position.set(W / 2, H / 2, 0); g.add(p2);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 1.1, 1.1), wood); beam.position.set(0, H, 0); g.add(beam);
  const board = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 2.6, 0.5), sign); board.position.set(0, H - 2.2, 0); g.add(board);
  // 文字の札（キャンバスで描く）
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const x = c.getContext('2d'); x.fillStyle = '#F2CB45'; x.fillRect(0, 0, 512, 160);
  x.fillStyle = '#3B3226'; x.font = 'bold 92px "Zen Maru Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('セトリバ', 256, 84);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  for (const side of [1, -1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.68, 2.4), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.set(0, H - 2.2, side * 0.27); if (side < 0) face.rotation.y = Math.PI; g.add(face);
  }
  // 実寸の組 → 模型へ（ゲートは w 方向に向かって立つ＝m 方向に横長）
  g.scale.setScalar(SCALE);
  const p = toModel(GATE.m, GATE.w, 0.6 + 1.2);
  g.position.set(p[0], p[1], p[2]);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/* 案内役の鳥（AR で道すじを飛ぶ）。大きさは実寸のつばさ 16m 相当 */
export function makeBird(THREE) {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
  const yel = new THREE.MeshStandardMaterial({ color: '#F2CB45', roughness: 0.6 });
  const ink = new THREE.MeshStandardMaterial({ color: '#3B3226', roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), white); body.scale.set(1.1, 0.9, 2.0); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), white); head.position.set(0, 0.7, -1.9); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 8), yel); beak.rotation.x = -Math.PI / 2; beak.position.set(0, 0.6, -2.95); g.add(beak);
  [-0.38, 0.38].forEach(xx => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), ink); e.position.set(xx, 0.95, -2.55); g.add(e); });
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 4), yel); tail.rotation.x = Math.PI / 2; tail.position.set(0, 0.1, 2.3); g.add(tail);
  const wingGeo = new THREE.BoxGeometry(4.2, 0.18, 1.6); wingGeo.translate(2.1, 0, 0);
  const wl = new THREE.Mesh(wingGeo, white), wr = new THREE.Mesh(wingGeo, white);
  wl.position.set(0.6, 0.3, -0.2); wr.position.set(-0.6, 0.3, -0.2); wr.rotation.y = Math.PI;
  g.add(wl, wr);
  g.userData.flap = t => { const a = Math.sin(t * 9) * 0.55; wl.rotation.z = a; wr.rotation.z = a; };
  g.scale.setScalar(SCALE * 2.0);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
