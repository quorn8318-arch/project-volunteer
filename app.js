/* =================== 설정 =================== */
const CONFIG = {
  // 구글 Apps Script 웹 앱 주소(…/exec). 비워 두면 '체험 모드'(이 브라우저에만 저장)로 동작합니다.
  API_URL: 'https://script.google.com/macros/s/AKfycbx2XdS2C5xSGVaHfiCPWTHtZYsDt69XJIpPKB2oJFj66qZNMdGyjVGUDZydZx5cgl5Q5g/exec',
  SCHOOL: '면목고등학교'
};

const IS_TEACHER = window.PAGE === 'teacher';   // teacher.html이면 선생님 전용
const qs = new URLSearchParams(location.search);
const API = qs.get('api') === 'demo' ? '' : (qs.get('api') || CONFIG.API_URL || '');
const SCHOOL = qs.get('school') || CONFIG.SCHOOL;

/* =================== 기준 자료(서울교육 2026-68 가이드 서식) =================== */
const DQ = [
  ['problem', '우리 주변의 문제들이 무엇인가?', true],
  ['why', '왜 이런 일이 생길까?', true],
  ['what', '이 문제를 해결하기 위해 어떤 봉사활동을 할 것인가?', true],
  ['goal', '봉사활동의 목표는?', true],
  ['target', '봉사활동의 대상(수혜자)은 누구인가?'],
  ['place', '봉사활동 장소는 어디인가?'],
  ['times', '봉사활동은 몇 번 할까?'],
  ['supplies', '봉사활동을 위해 필요한 준비물들은 무엇인가?'],
  ['agree', '사전에 동의/협조가 필요한 곳이 있을까?'],
  ['safety', '안전 문제는 확인했나?'],
  ['etc', '그 외에 준비해야 할 다른 것이 있을까?'],
  ['hard', '[마음의 준비] 무엇이 제일 힘들까?'],
  ['learn', '[마음의 준비] 미리 배워 둬야 하는 건?'],
  ['benefit', '[마음의 준비] 봉사활동은 우리(나)에게 어떤 도움이 될까?']
];
const SAFETY = [
  ['edu', '활동 전에 안전교육을 받는다(받을 예정이다).'],
  ['risk', '활동 장소의 위험 요소를 미리 확인했다.'],
  ['move', '이동·야외·대면 활동이 있으면 인솔과 보호 조치를 지도교사와 정했다(없으면 체크).'],
  ['hours', '하루 활동 시간은 수업 시간을 포함해 8시간을 넘지 않는다.'],
  ['org', '활동 장소·기관에 미리 연락해 협조를 받았다(교내 활동이면 체크).'],
  ['photo', '사진·영상을 찍을 때 찍히는 사람에게 동의를 받는다.'],
  ['principle', '무보수성·자발성·공익성·비영리성·비정파성·비종파성 원칙을 지킨다.']
];
const MAX_SESS = 10;   // 계획 차시 수 선택 상한(학교 계획서 양식 10차시)
const AREAS = ['캠페인 활동', '이웃돕기 활동', '환경보호 활동', '교육·멘토링 활동', '지역사회 활동', '기타'];
const TYPES = [
  ['개인', '학생 한 명이 자기 흥미·특기와 연계해 계획하고 진행'],
  ['모둠', '흥미·특기가 비슷한 학생들이 모여 함께 진행']
];
const ROLES = ['학생', '지도교사', '기타'];
const TABS = [
  ['plan', '① 활동 계획서', '계획'], ['members', '② 참여자·안전', '계획'],
  ['records', '③ 활동 기록', '실행'], ['report', '④ 보고서 작성·제출', '평가']
];
const STAGES = { prep: '1. 준비하기', act: '2. 활동하기', eval: '3. 평가하기' };
const NEIS_BAD = ['깨달', '느꼈', '느낌', '배웠', '성장', '보람', '뿌듯', '감동'];

/* =================== 도우미 =================== */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const clone = o => JSON.parse(JSON.stringify(o));
function getPath(o, p) { return p.split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
function setPath(o, p, v) {
  const ks = p.split('.'); let a = o;
  for (let i = 0; i < ks.length - 1; i++) {
    if (a[ks[i]] == null) a[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {};
    a = a[ks[i]];
  }
  a[ks[ks.length - 1]] = v;
}
const WD = '일월화수목금토';
function parseD(d) { if (!d) return null; const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd); }
function fmtDate(d) { const x = parseD(d); return x ? `${x.getFullYear()}. ${x.getMonth() + 1}. ${x.getDate()}.(${WD[x.getDay()]})` : ''; }
function md(d) { const x = parseD(d); return x ? `${x.getMonth() + 1}/${x.getDate()}(${WD[x.getDay()]})` : ''; }
function korDate(d) { const x = d instanceof Date ? d : parseD(d); return x ? `${x.getFullYear()}년 ${x.getMonth() + 1}월 ${x.getDate()}일` : '20    년    월    일'; }
function dayCount(a, b) { const x = parseD(a), y = parseD(b); return x && y && y >= x ? Math.round((y - x) / 864e5) + 1 : ''; }
function today() { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; }
/* 계획 기간 = 차시 날짜 중 가장 이른 날 ~ 가장 늦은 날 */
function planSpan(pl) {
  if (pl.startDate && pl.endDate) return { start: pl.startDate, end: pl.endDate };
  const ds = (pl.sessions || []).flatMap(x => [x.date, x.dateEnd]).filter(Boolean).sort();
  return { start: ds[0] || '', end: ds[ds.length - 1] || '' };
}
function periodText(pl) {
  const total = coreRound((pl.sessions || []).reduce((s, x) => s + (+x.hours || 0), 0));
  const n = dayCount(pl.startDate, pl.endDate);
  return `${n ? n + '일간, ' : ''}총 ${total}시간`;
}
function hm(t) { const x = new Date(t); return isNaN(x) ? '' : `${x.getMonth() + 1}/${x.getDate()} ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; }
function hoursBetween(a, b) {
  if (!a || !b) return '';
  const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number);
  const min = (h2 * 60 + m2) - (h1 * 60 + m1);
  return min > 0 ? Math.round(min / 30) / 2 : '';
}
const nl = s => esc(s).replace(/\n/g, '<br>');
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms); }

/* =================== 체험 모드(서버 없이 이 브라우저에 저장) =================== */
const Demo = {
  load() { try { return JSON.parse(localStorage.getItem('pv-demo')) || { projects: {}, photos: {} }; } catch (e) { return { projects: {}, photos: {} }; } },
  put(db) {
    try { localStorage.setItem('pv-demo', JSON.stringify(db)); }
    catch (e) { throw new Error('체험 모드 저장 공간이 가득 찼습니다. 사진을 줄여 주세요.'); }
  },
  code() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]; return s; },
  async call(q) {
    await new Promise(r => setTimeout(r, 120));
    const db = this.load();
    const key = String(q.code || '').trim().toUpperCase();
    const auth = () => {
      const r = db.projects[key];
      if (!r) throw new Error('코드를 찾을 수 없습니다. 코드 6자리를 다시 확인해 주세요.');
      if (r.pin !== String(q.pin)) throw new Error('PIN이 맞지 않습니다.');
      return r;
    };
    const teach = () => { if (q.password !== 'demo') throw new Error('선생님 비밀번호가 맞지 않습니다. (체험 모드 비밀번호: demo)'); };
    const must = () => { const r = db.projects[key]; if (!r) throw new Error('그 코드의 프로젝트가 없습니다.'); return r; };
    const write = (r, d) => { d.updatedAt = coreNow(); r.data = d; this.put(db); return clone(d); };
    let r, d;
    switch (q.action) {
      case 'create': {
        if (!/^\d{4,6}$/.test(q.pin || '')) throw new Error('PIN은 숫자 4~6자리로 정해 주세요.');
        d = q.project; d.status = 'draft'; d.review = {}; d.teacherFeedback = ''; d.history = []; d.createdAt = coreNow();
        coreLog(d, '학생', '프로젝트 만들기');
        let code; do { code = this.code(); } while (db.projects[code]);
        r = db.projects[code] = { pin: q.pin };
        return { ok: true, code, project: write(r, d) };
      }
      case 'load': r = auth(); return { ok: true, code: key, project: clone(r.data) };
      case 'save': r = auth(); return { ok: true, project: write(r, coreSave(r.data, q.project, !!q.force)) };
      case 'submit': r = auth(); return { ok: true, project: write(r, coreSubmit(clone(r.data), q.stage)) };
      case 'unsubmit': r = auth(); return { ok: true, project: write(r, coreUnsubmit(clone(r.data))) };
      case 'findCode': {
        const n_ = x => String(x || '').replace(/\s/g, '');
        if (!n_(q.sid) || !n_(q.name) || !q.pin) throw new Error('대표 학생의 학번, 이름, PIN을 모두 적어 주세요.');
        const found = Object.entries(db.projects).filter(([, x]) => { const L = (x.data.members || []).find(m => m.leader) || {}; return n_(L.sid) === n_(q.sid) && n_(L.name) === n_(q.name) && x.pin === String(q.pin); })
          .map(([code, x]) => ({ code, name: x.data.plan.name || '', status: STATUS_LABEL[x.data.status] }));
        if (!found.length) throw new Error('맞는 프로젝트가 없습니다. 대표 학생의 학번·이름과 PIN을 다시 확인해 주세요. 그래도 안 되면 담당 선생님께 문의하세요.');
        return { ok: true, found };
      }
      case 'consentInfo': r = must(); return { ok: true, code: key, info: coreConsentInfo(r.data, q.sid, q.name) };
      case 'consent': r = must(); d = write(r, coreConsent(clone(r.data), q.sid, q.name)); return { ok: true, code: key, info: coreConsentInfo(d, q.sid, q.name) };
      case 'uploadPhoto': {
        r = auth();
        if (RUN_EDIT.indexOf(r.data.status) < 0) throw new Error('지금은 사진을 올릴 수 없는 상태입니다.');
        const id = 'demo' + uid(); db.photos[id] = { code: key, mime: q.mime, data: q.data }; this.put(db);
        return { ok: true, id };
      }
      case 'uploadFile': {
        r = auth();
        if (RUN_EDIT.indexOf(r.data.status) < 0) throw new Error('지금은 파일을 올릴 수 없는 상태입니다.');
        const id = 'demo' + uid(); db.photos[id] = { code: key, mime: q.mime || 'application/octet-stream', data: q.data };
        try { this.put(db); } catch (e) { throw new Error('체험 모드에서는 작은 파일만 올릴 수 있어요.'); }
        return { ok: true, id };
      }
      case 'photo': {
        if (q.teacher) teach(); else auth();
        const ph = db.photos[q.id]; if (!ph || ph.code !== key) throw new Error('이 프로젝트의 사진이 아닙니다.');
        return { ok: true, photo: { mime: ph.mime, data: ph.data } };
      }
      case 'tList': teach(); return { ok: true, list: Object.entries(db.projects).map(([code, x]) => Object.assign(coreSummary(x.data), { code, review: x.data.review || {} })) };
      case 'tLoad': teach(); r = must(); return { ok: true, code: key, project: clone(r.data) };
      case 'tReview': teach(); r = must(); return { ok: true, project: write(r, coreReview(clone(r.data), q.stage, q.decision, q.comment)) };
      case 'tFeedback': teach(); r = must(); d = clone(r.data); d.teacherFeedback = q.text || ''; coreLog(d, '교사', '지도교사 피드백 저장'); return { ok: true, project: write(r, d) };
      case 'tResetPin':
        teach(); r = must();
        if (!/^\d{4,6}$/.test(String(q.newPin || ''))) throw new Error('새 PIN은 숫자 4~6자리로 정해 주세요.');
        r.pin = String(q.newPin); d = clone(r.data); coreLog(d, '교사', 'PIN 재설정'); write(r, d); return { ok: true };
      case 'tExport': teach(); return { ok: true, rows: Object.entries(db.projects).flatMap(([code, x]) => coreExportRows(code, x.data)) };
    }
    throw new Error('알 수 없는 요청입니다.');
  }
};

/* =================== 서버 호출 =================== */
async function api(action, data = {}) {
  const q = Object.assign({ action }, data);
  if (!API) return Demo.call(q);
  let res;
  try { res = await fetch(API, { method: 'POST', body: JSON.stringify(q) }); }
  catch (e) { throw new Error('서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.'); }
  let j;
  try { j = await res.json(); } catch (e) { throw new Error('서버 응답을 읽지 못했습니다. 잠시 후 다시 해 보세요.'); }
  if (!j.ok) throw new Error(j.error || '알 수 없는 오류');
  return j;
}
const sapi = (a, d = {}) => api(a, Object.assign({ code: S.code, pin: S.pin }, d));
const tapi = (a, d = {}) => api(a, Object.assign({ password: S.tpw }, d));

/* =================== 상태 =================== */
const S = {
  view: 'home', code: '', pin: '', project: null, tab: 'plan', teacherView: false,
  dirty: false, saving: false, again: false, savedAt: null,
  tpw: sessionStorage.getItem('pv-tpw') || '', list: [], filter: 'todo', search: '',
  photos: {}, openRec: new Set(), newCode: ''
};
const P = () => S.project;
const planEd = () => !S.teacherView && PLAN_EDIT.includes(P().status);
const runEd = () => !S.teacherView && RUN_EDIT.includes(P().status);
const students = p => (p.members || []).filter(m => m.role === '학생');

function blankProject(type, lead) {
  const leadId = uid();
  return {
    v: 1, type,
    discovery: { date: '', time: '', place: '', answers: {} },
    plan: {
      topic: '', name: '', motive: '', startDate: '', endDate: '', activities: '', teacher: '',
      sessions: [{ id: uid(), date: '', dateEnd: '', area: '', content: '', org: '(학교)' + SCHOOL, place: '교내', hours: '' }],
      safety: {}
    },
    members: [{ id: leadId, role: '학생', name: lead.name, sid: lead.sid, org: SCHOOL, consent: false, leader: true }],
    records: [], evaluation: { good: '', improve: '', change: '' },
    report: { topic: '', neis: '', summary: '', photoStage: {} }
  };
}

/* =================== 화면 그리기 =================== */
const app = $('#app');
function render() {
  const v = S.view;
  app.innerHTML = v === 'home' ? vHome() : v === 'new' ? vNew() : v === 'created' ? vCreated() : v === 'open' ? vOpen() : v === 'mconsent' ? vMConsent() : v === 'find' ? vFind()
    : v === 'tlogin' ? vTLogin() : v === 'tlist' ? vTList() : v === 'project' ? vProject() : '';
  afterRender();
}
function afterRender() {
  loadPhotos(app);
  setSave();
  const f = app.querySelector('[autofocus]'); if (f) f.focus();
}
function rerenderTab() {
  const y = window.scrollY;
  const t = $('#tabBody'); if (!t) return render();
  t.innerHTML = vTab();
  $('#statusBox').outerHTML = vStatus();
  loadPhotos(t); window.scrollTo(0, y);
}

function vHome() {
  return `
  <section class="hero">
    <h1>2027학년도 3학년 프로젝트형 봉사활동</h1>
    <p>${esc(SCHOOL)} · 학교 속, 자기주도적 프로젝트형 봉사활동</p>
  </section>
  <div class="cards3">
    <div class="card">
      <h2>새 프로젝트 시작</h2>
      <p class="muted">팀 대표 한 명이 만들고, 나오는 <b>프로젝트 코드</b>와 <b>PIN</b>을 팀원과 나눠요.</p>
      <div class="sp"></div>
      <button class="pri" data-act="go" data-v="new">시작하기</button>
    </div>
    <div class="card">
      <h2>이어서 쓰기</h2>
      <p class="muted">코드 6자리와 PIN으로 계획서·활동 기록·보고서를 이어서 씁니다.</p>
      <div class="sp"></div>
      <button class="pri" data-act="go" data-v="open">코드로 열기</button>
    </div>
    <div class="card">
      <h2>팀원 동의하기</h2>
      <p class="muted">대표가 계획서를 완성했으면, 팀원은 코드와 <b>내 학번·이름</b>으로 계획서를 보고 개인정보 수집·이용에 동의해요.</p>
      <div class="sp"></div>
      <button class="pri" data-act="go" data-v="mconsent">동의하러 가기</button>
    </div>
  </div>
  <div class="card" style="margin-top:16px">
    <h2 style="font-size:18px">진행 순서</h2>
    <div class="flow">
      <div class="st"><b>1. 계획</b>
        <ul><li>활동 계획서·참여자 명단·안전 점검</li><li><b>팀원 전원 동의</b> → 승인 요청</li><li>봉사활동추진위원회 심의·승인</li></ul></div>
      <div class="st"><b>2. 실행</b>
        <ul><li>지도교사 지도 아래 활동</li><li>활동한 날마다 <b>활동 기록</b></li><li>사진 등 증빙 자료 올리기</li></ul></div>
      <div class="st"><b>3. 평가</b>
        <ul><li>잘된 점·아쉬운 점·변화 정리</li><li><b>결과 보고서 제출</b></li><li>결과 심의 → 실적 인정</li></ul></div>
    </div>
    <ul class="rules muted">
      <li>계획서가 <b>먼저 승인</b>되어야 봉사 실적으로 인정됩니다.</li>
      <li>하루 활동 시간은 수업 시간을 포함해 <b>8시간 이내</b>입니다.</li>
      <li>무보수성·자발성·공익성·비영리성·비정파성·비종파성 원칙을 지켜야 합니다.</li>
    </ul>
  </div>
  <p style="text-align:center;margin-top:14px"><button class="link sm" data-act="showConsent">개인정보 수집·이용 안내</button></p>`;
}

/* 개인정보 수집·이용 동의서 (보유 기간: 해당 학년도 말) */
function consentText() {
  return `
  <table class="t consent">
    <tr><th>수집·이용 목적</th><td>프로젝트형 봉사활동 계획 심의·승인, 활동 지도·확인, 봉사활동 실적 인정 및 학교생활기록부 기재</td></tr>
    <tr><th>수집 항목</th><td>학번, 성명, 소속, 봉사활동 계획서·활동 기록·한줄평가·평가·보고서 내용, 활동 사진(얼굴이 나올 수 있음)</td></tr>
    <tr><th>보유·이용 기간</th><td><b>해당 학년도 말(2월 말)까지</b> 보관한 뒤 파기합니다. 학교생활기록부에 기재된 내용은 관련 법령에 따라 따로 관리됩니다.</td></tr>
    <tr><th>보관 방법</th><td>${esc(SCHOOL)} 담당 교사의 구글 계정(구글 시트·드라이브)에 저장되며, 담당 교사만 열람합니다. 구글 서버는 국외에 있을 수 있습니다.</td></tr>
    <tr><th>동의 거부 권리</th><td>동의하지 않을 수 있습니다. 다만 동의하지 않으면 이 앱으로 계획서·보고서를 제출할 수 없으니 담당 선생님과 다른 제출 방법을 상의해 주세요.</td></tr>
  </table>
  <p class="muted" style="font-size:13.5px;margin:8px 0 0">다른 사람이 나오는 사진은 찍힌 사람의 동의를 받은 뒤에 올려 주세요.</p>`;
}
/* 팀원 동의하기: 코드 + 학번·이름 → 계획서 요약과 동의서 → 동의 */
function vMConsent() {
  const mc = S.mc || {}, info = mc.info;
  const back = `<div class="bar"><button class="link" data-act="mcHome">← 처음으로</button></div>`;
  if (!info) return `${back}
  <div class="card stack" style="max-width:460px">
    <h2>팀원 동의하기</h2>
    <p class="muted" style="margin:0">대표 학생이 알려 준 <b>프로젝트 코드</b>와 <b>내 학번·이름</b>을 넣으면 계획서를 보고 개인정보 수집·이용에 동의할 수 있어요.</p>
    <label class="f"><span class="l">프로젝트 코드(6자리)</span><input id="mcode" maxlength="6" style="text-transform:uppercase;letter-spacing:.15em" value="${esc(mc.code || '')}" autofocus></label>
    <div class="grid g2">
      <label class="f"><span class="l">내 학번</span><input id="msid" inputmode="numeric" value="${esc(mc.sid || '')}"></label>
      <label class="f"><span class="l">내 이름</span><input id="mname" value="${esc(mc.name || '')}"></label>
    </div>
    <div class="row"><span class="sp"></span><button class="pri" data-act="mcheck">확인</button></div>
  </div>`;
  const me = info.me;
  const row = (k, v) => v ? `<tr><th>${k}</th><td>${v}</td></tr>` : '';
  let state;
  if (me.consent) {
    state = `<div class="note ok"><b>${esc(hm(me.consentAt))}에 동의했어요.</b> ${info.status === 'plan_consent' ? `아직 동의하지 않은 팀원이 있어요. 모두 동의하면 선생님께 승인 요청이 자동으로 올라갑니다.` : '팀원 모두 동의해서 선생님께 계획서 승인 요청이 올라갔어요.'}</div>`;
  } else if (info.status === 'plan_consent') {
    state = `<label class="chk" style="font-weight:600"><input type="checkbox" id="magree"> 계획서를 확인했고, <span class="nw">개인정보 수집·이용에</span> <span class="nw">동의합니다. (필수)</span></label>
      <div class="row"><span class="sp"></span><button class="pri" data-act="mconsent">동의합니다</button></div>`;
  } else {
    state = `<div class="note warn">아직 동의를 받는 단계가 아니에요. 대표 학생이 계획서를 완성하고 <b>[팀원 동의 받기]</b>를 누른 뒤에 다시 들어와 주세요.</div>`;
  }
  return `${back}
  <div class="card stack" style="max-width:760px">
    <h2>${esc(me.name)} 님, 이 계획서에 함께하나요?</h2>
    <table class="t consent">
      ${row('주제', esc(info.topic))}
      ${row('프로젝트명', `<b>${esc(info.name)}</b>`)}
      ${row('활동 기간', info.startDate ? `${esc(fmtDate(info.startDate))} ~ ${esc(fmtDate(info.endDate))}` : '')}
      ${row('동기 및 목표', nl(info.motive))}
      ${row('차시별 계획', info.sessions.map((s, i) => `${i + 1}. ${esc(md(s.date))}${s.dateEnd ? '~' + esc(md(s.dateEnd)) : ''} ${esc(s.content)} ${s.hours ? `(${s.hours}시간)` : ''}`).join('<br>'))}
      ${row('참여 학생', info.students.map(s => `${esc(s.name)}${s.leader ? '(대표)' : ''} ${s.consent ? '✓' : '<span class="muted">대기</span>'}`).join(', '))}
    </table>
    <h3 style="font-size:16px">개인정보 수집·이용 동의서</h3>
    ${consentText()}
    ${state}
  </div>`;
}

function vNew() {
  return `
  <div class="bar"><button class="link" data-act="go" data-v="home">← 처음으로</button></div>
  <div class="card stack" style="max-width:620px">
    <h2>새 프로젝트 만들기</h2>
    <div class="f"><span class="l">봉사활동 유형 <em>*</em></span>
      ${TYPES.map(([t, d], i) => `<label class="chk"><input type="radio" name="ntype" value="${t}" ${i === 1 ? 'checked' : ''}><span><b>${t}형</b> <span class="muted">— ${d}</span></span></label>`).join('')}
    </div>
    <div class="grid g2">
      <label class="f"><span class="l">대표 학생 학번 <em>*</em></span><input id="nsid" inputmode="numeric" placeholder="예: 30315" autofocus></label>
      <label class="f"><span class="l">대표 학생 이름 <em>*</em></span><input id="nname" placeholder="이름"></label>
      <label class="f"><span class="l">PIN 정하기 <em>*</em></span><input id="npin" type="password" inputmode="numeric" maxlength="6" placeholder="숫자 4~6자리"></label>
      <label class="f"><span class="l">PIN 한 번 더</span><input id="npin2" type="password" inputmode="numeric" maxlength="6"></label>
    </div>
    <p class="muted" style="margin:0">PIN은 팀원과 함께 쓰는 비밀번호예요. 생일·전화번호는 피해 주세요.</p>
    <div class="row"><span class="sp"></span><button class="pri" data-act="create">프로젝트 만들기</button></div>
  </div>`;
}

function vCreated() {
  return `
  <div class="card stack" style="max-width:560px;margin:30px auto;text-align:center">
    <h2>프로젝트가 만들어졌어요</h2>
    <div class="big-code">${esc(S.code)}</div>
    <div class="note warn" style="text-align:left">이 <b>프로젝트 코드</b>와 정한 <b>PIN</b>을 꼭 적어 두고 팀원에게 알려 주세요.
      둘 다 있어야 다시 열 수 있습니다. PIN을 잊으면 선생님께 재설정을 부탁하세요.</div>
    <div><button class="pri" data-act="enter">계획서 쓰러 가기 →</button></div>
  </div>`;
}

function vOpen() {
  return `
  <div class="bar"><button class="link" data-act="go" data-v="home">← 처음으로</button></div>
  <div class="card stack" style="max-width:460px">
    <h2>코드로 열기</h2>
    <label class="f"><span class="l">프로젝트 코드(6자리)</span><input id="ocode" maxlength="6" style="text-transform:uppercase;letter-spacing:.15em" value="${esc(localStorage.getItem('pv-code') || '')}" autofocus></label>
    <label class="f"><span class="l">PIN</span><input id="opin" type="password" inputmode="numeric" maxlength="6"></label>
    <div class="row"><button class="link sm" data-act="go" data-v="find" style="padding:0">코드를 잊었나요?</button><span class="sp"></span><button class="pri" data-act="open">열기</button></div>
  </div>`;
}

/* 코드 찾기: 대표 학번·이름 + PIN */
function vFind() {
  const f = S.found;
  return `
  <div class="bar"><button class="link" data-act="go" data-v="open">← 코드로 열기</button></div>
  <div class="card stack" style="max-width:460px">
    <h2>프로젝트 코드 찾기</h2>
    <p class="muted" style="margin:0"><b>대표 학생</b>의 학번·이름과 프로젝트를 만들 때 정한 <b>PIN</b>을 넣으세요.</p>
    <div class="grid g2">
      <label class="f"><span class="l">대표 학번</span><input id="fsid" inputmode="numeric"></label>
      <label class="f"><span class="l">대표 이름</span><input id="fname"></label>
    </div>
    <label class="f"><span class="l">PIN</span><input id="fpin" type="password" inputmode="numeric" maxlength="6"></label>
    <div class="row"><span class="sp"></span><button class="pri" data-act="findCode">코드 찾기</button></div>
    ${f ? `<div class="note ok">${f.map(x => `<div class="row" style="margin:4px 0"><div><b style="font-size:20px;letter-spacing:.15em">${esc(x.code)}</b><br><span class="muted" style="font-size:13.5px">${esc(x.name || '(프로젝트명 없음)')} · ${esc(x.status)}</span></div><span class="sp"></span><button class="sm" data-act="useCode" data-code="${esc(x.code)}">이 코드로 열기</button></div>`).join('')}</div>` : ''}
    <p class="muted" style="font-size:13.5px;margin:0">PIN까지 잊었으면 담당 선생님께 PIN 재설정을 부탁하세요.</p>
  </div>`;
}

function vTLogin() {
  return `
  <section class="hero">
    <h1>선생님 관리 화면</h1>
    <p>${esc(SCHOOL)} · 프로젝트형 봉사활동 계획서·보고서 검토</p>
  </section>
  <div class="card stack" style="max-width:420px">
    <h2>로그인</h2>
    <label class="f"><span class="l">선생님 비밀번호</span><input id="tpw" type="password" autofocus></label>
    ${API ? '' : '<p class="muted" style="margin:0">체험 모드 비밀번호는 <b>demo</b>입니다.</p>'}
    <div class="row"><span class="sp"></span><button class="pri" data-act="tlogin">들어가기</button></div>
  </div>`;
}

/* ---------- 선생님 목록 ---------- */
const FILTERS = [
  ['todo', '검토할 것', s => s === 'plan_submitted' || s === 'report_submitted'],
  ['all', '전체', () => true],
  ['planning', '계획 작성·동의 중', s => s === 'draft' || s === 'plan_returned' || s === 'plan_consent'],
  ['running', '활동 중', s => s === 'plan_approved' || s === 'report_returned'],
  ['done', '완료', s => s === 'done']
];
function statusChip(s) {
  const cls = { plan_submitted: 'blue', report_submitted: 'blue', plan_returned: 'orange', plan_consent: 'orange', report_returned: 'orange', plan_approved: 'green', done: 'green' }[s] || '';
  return `<span class="chip ${cls}">${esc(STATUS_LABEL[s] || s)}</span>`;
}
/* 선생님 목록 위쪽: 제목줄 + 요약 칸(누르면 그 항목으로 목록을 거른다) */
function tHead() {
  const L = S.list;
  const stat = (f, label, n, cls = '') => `<button class="stat ${cls} ${S.filter === f ? 'on' : ''}" data-act="tfilter" data-f="${f}"><div class="n">${n}</div><div class="muted">${label}</div></button>`;
  return `
  <div class="bar">
    <div class="title">선생님 관리 화면</div><span class="sp"></span>
    <button data-act="trefresh">새로고침</button>
    <button class="link" data-act="tlogout">로그아웃</button>
  </div>
  <div class="stats">
    ${stat('all', '전체 프로젝트', L.length)}
    ${stat('todo', '검토할 것', L.filter(x => x.status === 'plan_submitted' || x.status === 'report_submitted').length, 'blue')}
    ${stat('running', '활동 중', L.filter(x => x.status === 'plan_approved' || x.status === 'report_returned').length)}
    ${stat('done', '실적 인정 완료', L.filter(x => x.status === 'done').length, 'green')}
    ${stat('students', '참여 학생', L.reduce((s, x) => s + (x.studentCount || 0), 0) + '명')}
  </div>`;
}
/* 참여 학생 명단: 학생 한 명이 한 줄, 누르면 그 프로젝트를 연다 */
function vTList2() {
  const q = S.search.trim();
  const rows = S.list.flatMap(x => String(x.students || '').split(', ').filter(Boolean).map(t => {
    const m = t.match(/^(\S+)\s+(.*)$/) || [t, '', t];
    return { sid: /\d/.test(m[1]) ? m[1] : '', name: /\d/.test(m[1]) ? m[2] : t, x };
  })).filter(r => !q || [r.sid, r.name, r.x.name, r.x.code].join(' ').includes(q))
    .sort((a, b) => String(a.sid).localeCompare(String(b.sid)) || a.name.localeCompare(b.name));
  return `${tHead()}
  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <b>참여 학생 명단</b><span class="muted">${rows.length}명 · 학번 순</span>
      <button class="sm" data-act="tfilter" data-f="all">프로젝트 목록으로</button>
      <span class="sp"></span>
      <input id="tsearch" placeholder="이름·학번·프로젝트명 찾기" style="max-width:240px" value="${esc(S.search)}">
    </div>
    ${rows.length ? `<div style="overflow-x:auto"><table class="t">
      <tr><th>학번</th><th>이름</th><th>프로젝트명</th><th>상태</th><th class="num">계획/기록 시간</th><th>코드</th></tr>
      ${rows.map(r => `<tr class="click" data-act="topen" data-code="${esc(r.x.code)}">
        <td>${esc(r.sid)}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.x.name || '(이름 없음)')}</td><td>${statusChip(r.x.status)}</td>
        <td class="num">${r.x.planHours} / ${r.x.recHours}시간</td><td><span class="chip">${esc(r.x.code)}</span></td></tr>`).join('')}
    </table></div>` : `<div class="empty">${S.list.length ? '해당하는 학생이 없습니다.' : '아직 만들어진 프로젝트가 없습니다.'}</div>`}
  </div>`;
}
function vTList() {
  if (S.filter === 'students') return vTList2();
  const f = FILTERS.find(x => x[0] === S.filter) || FILTERS[0];
  const q = S.search.trim();
  const rows = S.list.filter(x => f[2](x.status))
    .filter(x => !q || [x.name, x.students, x.teacher, x.code].join(' ').includes(q))
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const L = S.list;
  return `${tHead()}
  <div class="card">
    <div class="row" style="margin-bottom:12px">
      ${FILTERS.map(([k, label, fn]) => `<button class="sm ${S.filter === k ? 'pri' : ''}" data-act="tfilter" data-f="${k}">${label} ${S.list.filter(x => fn(x.status)).length}</button>`).join('')}
      <span class="sp"></span>
      <input id="tsearch" placeholder="프로젝트명·이름·학번 찾기" style="max-width:240px" value="${esc(S.search)}">
    </div>
    ${rows.length ? `<div style="overflow-x:auto"><table class="t">
      <tr><th>상태</th><th>프로젝트명</th><th>유형</th><th>참여 학생</th><th>지도교사</th><th class="num">계획/기록 시간</th><th class="num">기록</th><th>최종 수정</th><th>코드</th></tr>
      ${rows.map(x => `<tr class="click" data-act="topen" data-code="${esc(x.code)}">
        <td>${statusChip(x.status)}</td><td><b>${esc(x.name || '(이름 없음)')}</b></td><td>${esc(x.type)}</td>
        <td>${esc(x.students)}</td><td>${esc(x.teacher)}</td>
        <td class="num">${x.planHours} / ${x.recHours}시간</td><td class="num">${x.recCount}회</td>
        <td>${esc(hm(x.updatedAt))}</td><td><span class="chip">${esc(x.code)}</span></td></tr>`).join('')}
    </table></div>` : `<div class="empty">${S.list.length ? '해당하는 프로젝트가 없습니다.' : '아직 만들어진 프로젝트가 없습니다.'}</div>`}
  </div>`;
}

/* ---------- 프로젝트 ---------- */
function vProject() {
  const p = P();
  return `
  <div class="bar">
    ${S.teacherView ? '<button class="link" data-act="tback">← 목록으로</button>' : '<button class="link" data-act="exit">← 처음으로</button>'}
    <div class="title" id="ptitle">${esc(p.plan.name || '프로젝트명을 정해 주세요')}</div>
    <span class="chip">코드 ${esc(S.code)}</span><span class="chip">${esc(p.type)}형</span>
    <span class="sp"></span><span id="savestate" class="save"></span>
  </div>
  ${vStatus()}
  <nav class="tabs">
    ${TABS.map(([k, label, g], i) => `${i === 0 || TABS[i - 1][2] !== g ? `<span class="grp">${g}</span>` : ''}<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${label}</button>`).join('')}
  </nav>
  <section class="tab" id="tabBody">${vTab()}</section>`;
}

function stepIndex(s) { return { draft: 0, plan_returned: 0, plan_consent: 1, plan_submitted: 2, plan_approved: 3, report_returned: 3, report_submitted: 4, done: 6 }[s] ?? 0; }

/* 학생별 동의 현황 */
function consentList(p) {
  return students(p).map(m => `<span class="chip ${m.consent ? 'green' : ''}">${esc(m.name || '(이름)')}${m.leader ? '(대표)' : ''} ${m.consent ? '✓ 동의' : '대기'}</span>`).join(' ');
}
const solo = p => students(p).length <= 1;

/* 선생님: 단계 칸을 누르면 그 단계의 내역을 보여 준다 */
function stepDetail(p, i) {
  const rv = p.review || {}, pl = p.plan || {}, t = x => String(x || '').trim();
  const none = '<p class="muted">아직 해당 사항이 없습니다.</p>';
  const H = re => (p.history || []).filter(h => re.test(h.what));
  const hl = list => list.length ? `<ul class="hlist">${list.map(h => `<li><span class="muted">${esc(hm(h.at))} · ${esc(h.who)}</span> ${esc(h.what)}</li>`).join('')}</ul>` : '';
  const kv = rows => `<table class="t kv">${rows.filter(Boolean).map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>`;
  const go = (tab, label) => `<button class="sm" data-act="tstepgo" data-tab="${tab}">${label}</button>`;
  const cmt = r => r && t(r.comment) ? nl(r.comment) : '<span class="muted">없음</span>';
  const titles = ['계획서 작성', '팀원 동의', '계획 승인', '활동 기록', '보고서 제출', '실적 인정'];
  let body = '', btn = '';
  if (i === 0) {
    const ses = pl.sessions || [], hrs = ses.reduce((a, x) => a + (+x.hours || 0), 0);
    body = t(pl.name) || ses.length ? kv([['주제', esc(pl.topic || '')], ['프로젝트명', esc(pl.name || '')], ['유형', esc(p.type || '') + '형'],
      ['활동 기간', pl.startDate ? `${md(pl.startDate)} ~ ${md(pl.endDate)}` : ''], ['계획 차시', `${ses.length}차시 · 총 ${hrs}시간`],
      ['참여 학생', esc(students(p).map(m => m.name + (m.leader ? '(대표)' : '')).join(', '))]]) + hl(H(/계획서 (완성|제출 취소)/)) : none;
    btn = go('plan', '① 계획서 보기');
  } else if (i === 1) {
    const st = students(p);
    body = st.some(m => m.consent) ? kv(st.map(m => [esc(m.name || '(이름)') + (m.leader ? '(대표)' : ''), m.consent ? `✓ 동의 <span class="muted">${esc(hm(m.consentAt))}</span>` : '<span class="muted">대기</span>'])) + hl(H(/동의/)) : none;
  } else if (i === 2) {
    const r = rv.plan || {};
    body = r.decision ? kv([['결과', r.decision === 'approve' ? '<b style="color:var(--ok)">승인</b>' : '<b style="color:var(--bad)">보완 요청</b>'], ['처리 시각', esc(hm(r.at))], ['선생님 의견', cmt(r)]]) + hl(H(/^계획서 (승인|보완)/)) : none;
  } else if (i === 3) {
    const recs = (p.records || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    body = recs.length ? `<table class="t"><tr><th>날짜</th><th class="num">시간</th><th>활동 내용</th><th class="num">사진</th><th class="num">파일</th></tr>${recs.map(r => `<tr><td class="nw">${esc(md(r.date))}</td><td class="num">${+r.hours || 0}</td><td>${esc(t(r.content).split('\n')[0])}</td><td class="num">${(r.photos || []).length}</td><td class="num">${(r.files || []).length}</td></tr>`).join('')}</table>
      <p class="muted">총 ${recs.length}회 · ${recs.reduce((a, x) => a + (+x.hours || 0), 0)}시간</p>` : none;
    btn = go('records', '③ 활동 기록 보기');
  } else if (i === 4) {
    const r = rv.report || {}, h = H(/보고서 (제출|보완)|결과 보고서 제출/);
    body = r.submittedAt || h.length ? kv([['제출 시각', esc(hm(r.submittedAt)) || '<span class="muted">(제출 취소됨)</span>'], ['활동평가', t((p.report || {}).summary) ? nl(p.report.summary) : '<span class="muted">없음</span>']]) + hl(h) : none;
    btn = go('report', '④ 보고서 보기');
  } else if (i === 5) {
    const r = rv.report || {};
    body = p.status === 'done' ? kv([['인정 시각', esc(hm(r.at))], ['학생별 시간', esc(coreStudentHours(p).map(x => `${x.name} ${x.hours}시간`).join(', '))], ['선생님 의견', cmt(r)]]) + hl(H(/실적 인정/)) : none;
  }
  modal(`<h3>${titles[i]}</h3>${body}<div class="acts">${btn}<button class="pri" data-act="closeModal">닫기</button></div>`);
}
function vStatus() {
  const p = P(), s = p.status, rv = p.review || {};
  const idx = stepIndex(s);
  const steps = ['계획서 작성', '팀원 동의', '계획 승인', '활동 기록', '보고서 제출', '실적 인정'];
  let msg = '', acts = '';
  const cmt = (r) => r && r.comment ? `<div style="margin-top:6px"><b>선생님 의견:</b> ${nl(r.comment)}</div>` : '';
  const submitLabel = solo(p) ? '계획서 제출하기' : '팀원 동의 받기';
  if (s === 'draft') { msg = `<div class="note">①·②를 채운 뒤 <b>[${submitLabel}]</b>를 누르세요. ${solo(p) ? '대표 학생이 동의하면 바로 선생님께 승인 요청이 올라가요.' : '팀원이 <b>각자</b> 동의하면 선생님께 승인 요청이 자동으로 올라가요.'} 승인을 받은 뒤에 활동을 시작해야 봉사 실적으로 인정됩니다.</div>`; acts = `<button class="pri" data-act="submit" data-stage="plan">${submitLabel}</button>`; }
  if (s === 'plan_returned') { msg = `<div class="note warn"><b>계획서 보완 요청</b>이 왔어요. 고친 뒤 다시 [${submitLabel}]를 누르세요. 팀원 동의는 다시 받아야 해요.${cmt(rv.plan)}</div>`; acts = `<button class="pri" data-act="submit" data-stage="plan">고쳐서 ${submitLabel}</button>`; }
  if (s === 'plan_consent') {
    const left = students(p).filter(m => !m.consent).length;
    msg = `<div class="note warn"><b>팀원 동의를 기다리고 있어요</b> (남은 사람 ${left}명)<br>
      팀원에게 알려 주세요: 학생 사이트 첫 화면 <b>[팀원 동의하기]</b> → 코드 <b style="letter-spacing:.1em">${esc(S.code)}</b> + 자기 학번·이름 → 동의.
      모두 동의하면 선생님께 승인 요청이 자동으로 올라가요.
      <div class="row" style="margin-top:8px">${consentList(p)}</div></div>`;
    acts = `<button data-act="reloadProject">동의 현황 새로고침</button><button data-act="unsubmit">제출 취소(받은 동의 초기화)</button>`;
  }
  if (s === 'plan_submitted') { msg = `<div class="note">${solo(p) ? '' : '팀원 모두 동의해서 '}선생님께 계획서 승인 요청이 올라갔어요. 승인되면 ③ 활동 기록을 쓸 수 있어요.</div>`; acts = `<button data-act="unsubmit">제출 취소</button>`; }
  if (s === 'plan_approved') { msg = `<div class="note ok"><b>계획이 승인됐어요.</b> 활동한 날마다 ③에 기록하고 사진을 올리세요.<br>활동을 마치면 ④ 보고서 작성·제출에서 활동평가를 쓰고 보고서를 제출합니다.${cmt(rv.plan)}</div>`; acts = `<button class="pri" data-act="submit" data-stage="report">결과 보고서 제출하기</button>`; }
  if (s === 'report_returned') { msg = `<div class="note warn"><b>보고서 보완 요청</b>이 왔어요. 고친 뒤 다시 제출하세요.${cmt(rv.report)}</div>`; acts = `<button class="pri" data-act="submit" data-stage="report">고쳐서 다시 제출하기</button>`; }
  if (s === 'report_submitted') { msg = `<div class="note">선생님이 결과 보고서를 검토하고 있어요.</div>`; acts = `<button data-act="unsubmit">제출 취소</button>`; }
  if (s === 'done') { msg = `<div class="note ok"><b>봉사활동 실적이 인정되었습니다.</b> 수고했어요!${cmt(rv.report)}</div>`; }
  if (S.teacherView) acts = '';
  return `
  <div class="card status" id="statusBox">
    <div class="steps">${steps.map((t, i) => S.teacherView
      ? `<button class="s ${i < idx ? 'done' : i === idx ? 'now' : ''}" data-act="tstep" data-i="${i}" title="눌러서 내역 보기">${i < idx ? '✓ ' : ''}${t}</button>`
      : `<div class="s ${i < idx ? 'done' : i === idx ? 'now' : ''}">${i < idx ? '✓ ' : ''}${t}</div>`).join('')}</div>
    ${S.teacherView ? vTeacherPanel() : msg}
    <div class="row">${acts}<span class="sp"></span>
      ${IS_TEACHER ? `<div class="outwrap"><div class="outbtns">
        <span class="ol">인쇄·PDF</span>
        <button class="sm" data-act="print" data-kind="plan">계획서</button>
        <button class="sm" data-act="print" data-kind="records">차시별 활동기록</button>
        <button class="sm" data-act="print" data-kind="report">보고서</button></div>
        <div class="outbtns"><span class="ol">한글 파일</span>
        <button class="sm" data-act="hwpx" data-kind="plan">계획서</button>
        <button class="sm" data-act="hwpx" data-kind="records">차시별 활동기록</button>
        <button class="sm" data-act="hwpx" data-kind="report">보고서</button></div></div>`
      : `<button data-act="print" data-kind="plan">계획서 인쇄·PDF</button>
      <button data-act="print" data-kind="records">차시별 활동기록 인쇄·PDF</button>
      <button data-act="print" data-kind="report">보고서 인쇄·PDF</button>`}
    </div>
  </div>`;
}

function vTeacherPanel() {
  const p = P(), s = p.status;
  let body = '';
  const box = (stage, okLabel) => `
    <textarea id="tcomment" rows="2" placeholder="학생에게 남길 말(보완 요청이면 고칠 점을 적어 주세요)"></textarea>
    <div class="row" style="margin-top:8px">
      <button class="ok" data-act="treview" data-stage="${stage}" data-d="approve">${okLabel}</button>
      <button class="bad" data-act="treview" data-stage="${stage}" data-d="return">보완 요청</button>
    </div>`;
  if (s === 'plan_submitted') body = `<div><b>계획서가 제출되었습니다.</b> 봉사활동추진위원회 사전 심의 결과를 반영해 처리하세요.</div>${box('plan', '계획서 승인')}`;
  else if (s === 'report_submitted') body = `<div><b>결과 보고서가 제출되었습니다.</b> 결과 심의 뒤 실적을 인정하세요.</div>${box('report', '실적 인정(완료)')}`;
  else if (s === 'plan_approved') body = `<div>승인된 계획으로 활동 중입니다. 계획을 고쳐야 하면 보완 요청을 보낼 수 있어요.</div>
    <details style="margin-top:6px"><summary class="muted" style="cursor:pointer">계획서 다시 보완 요청</summary>
    <textarea id="tcomment" rows="2" placeholder="고칠 점"></textarea>
    <div class="row" style="margin-top:8px"><button class="bad" data-act="treview" data-stage="plan" data-d="return">계획서 보완 요청</button></div></details>`;
  else if (s === 'done') body = `<div>실적 인정이 끝난 프로젝트입니다.</div>
    <details style="margin-top:6px"><summary class="muted" style="cursor:pointer">보고서 다시 열기</summary>
    <textarea id="tcomment" rows="2" placeholder="고칠 점"></textarea>
    <div class="row" style="margin-top:8px"><button class="bad" data-act="treview" data-stage="report" data-d="return">보고서 보완 요청</button></div></details>`;
  else if (s === 'plan_consent') body = `<div><b>팀원 동의를 받는 중입니다.</b> 학생 모두 동의하면 자동으로 ‘계획서 제출(검토 중)’이 됩니다.</div><div class="row" style="margin-top:6px">${consentList(p)}</div>`;
  else body = `<div>학생이 ${s === 'draft' || s === 'plan_returned' ? '계획서를' : '보고서를'} 작성하고 있습니다.</div>`;
  const hist = (p.history || []).slice().reverse();
  return `
  <div class="note tpanel" style="color:var(--ink)">
    ${body}
    <div class="row" style="margin-top:10px">
      <details><summary class="muted" style="cursor:pointer">처리 기록 ${hist.length}건</summary>
        <ul style="margin:6px 0;padding-left:18px">${hist.map(h => `<li>${esc(hm(h.at))} · ${esc(h.who)} · ${esc(h.what)}</li>`).join('')}</ul></details>
      <span class="sp"></span><button class="sm" data-act="tresetpin">학생 PIN 재설정</button>
    </div>
  </div>`;
}

/* ---------- 입력칸 ---------- */
function inp(path, o = {}) {
  const v = getPath(P(), path) ?? '';
  return `<input type="${o.type || 'text'}" data-b="${path}" value="${esc(v)}" placeholder="${esc(o.ph || '')}" ${o.ed === false ? 'disabled' : ''} ${o.num ? 'data-num step="0.5" min="0" inputmode="decimal"' : ''} ${o.attrs || ''} class="${o.cls || ''}">`;
}
function area(path, o = {}) {
  return `<textarea data-b="${path}" rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}" ${o.ed === false ? 'disabled' : ''}>${esc(getPath(P(), path) ?? '')}</textarea>`;
}
function sel(path, opts, o = {}) {
  const v = getPath(P(), path) ?? '';
  return `<select data-b="${path}" ${o.ed === false ? 'disabled' : ''}>${o.blank !== false ? `<option value="">${o.blank || '선택'}</option>` : ''}${opts.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
}
function fld(label, ctl, o = {}) {
  return `<label class="f"><span class="l">${label}${o.req ? ' <em>*</em>' : ''}</span>${ctl}${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
}
function lockNote(kind) {
  if (S.teacherView) return '';
  const s = P().status;
  if (kind === 'plan' && s === 'plan_consent') return `<div class="note" style="margin-bottom:14px">팀원 동의를 받는 중이라 고칠 수 없어요. 고치려면 위의 <b>제출 취소</b>를 누르세요(받은 동의는 초기화돼요).</div>`;
  if (kind === 'plan' && !PLAN_EDIT.includes(s)) return `<div class="note" style="margin-bottom:14px">계획서를 제출해서 지금은 고칠 수 없어요. ${s === 'plan_submitted' ? '검토 전이면 위의 <b>제출 취소</b>로 다시 고칠 수 있어요.' : '고쳐야 하면 선생님께 보완 요청을 부탁하세요.'}</div>`;
  if (kind === 'run' && !RUN_EDIT.includes(s)) {
    if (['draft', 'plan_returned', 'plan_submitted'].includes(s)) return `<div class="note warn" style="margin-bottom:14px">계획서가 <b>승인된 뒤에</b> 쓸 수 있어요. 승인 전에 한 활동은 봉사 실적으로 인정되지 않습니다.</div>`;
    return `<div class="note" style="margin-bottom:14px">보고서를 제출해서 지금은 고칠 수 없어요.</div>`;
  }
  return '';
}

function vTab() {
  return ({ discover: tDiscover, plan: tPlan, members: tMembers, records: tRecords, report: tReport, evaluate: tReport }[S.tab] || tPlan)();
}

function tDiscover() {
  const ed = planEd();
  return `${lockNote('plan')}
  <h3>1단계 ① 발견하기 및 사전 준비하기</h3>
  <p class="muted" style="margin-top:0">우리 주변의 문제를 찾고, 어떤 봉사로 해결할지 팀이 함께 이야기한 내용을 적어요. <b>*</b> 표시는 꼭 답해야 합니다.</p>
  <div class="grid g3" style="margin-bottom:16px">
    ${fld('회의 날짜', inp('discovery.date', { type: 'date', ed }))}
    ${fld('회의 시간', inp('discovery.time', { ph: '예: 16:00~18:00 / 2시간', ed }))}
    ${fld('회의 장소', inp('discovery.place', { ph: '예: 3학년 5반 교실', ed }))}
  </div>
  <div class="qa">
    ${DQ.map(([k, q, req]) => `<div class="q">${esc(q)}${req ? ' <em style="color:var(--bad);font-style:normal">*</em>' : ''}</div><div>${area('discovery.answers.' + k, { rows: 2, ed })}</div>`).join('')}
  </div>`;
}

function tPlan() {
  const p = P(), ed = planEd(), pl = p.plan;
  const total = coreRound((pl.sessions || []).reduce((s, x) => s + (+x.hours || 0), 0));
  return `${lockNote('plan')}
  <h3>1단계 활동 계획서</h3>
  <p class="muted" style="margin-top:0">무엇을 왜 할지, 언제 어떻게 할지가 드러나게 써요.</p>
  <div class="stack">
    ${fld('주제', inp('plan.topic', { ph: '예: 공정무역, 환경, 경제', ed }), { req: 1, hint: '계획서 맨 위 ‘주제 :’ 칸에 들어가요. 활동의 큰 주제를 짧게 적어요.' })}
    <div class="f"><span class="l">봉사활동 유형 <em>*</em></span>
      <div class="row">${TYPES.map(([t]) => `<label class="chk" style="padding:2px 10px 2px 0"><input type="radio" name="ptype" data-b="type" value="${t}" ${p.type === t ? 'checked' : ''} ${ed ? '' : 'disabled'}><span>${t}형</span></label>`).join('')}</div></div>
    ${fld('프로젝트명(봉사활동명)', inp('plan.name', { ph: '예: 우리 동네 배리어프리 지도 만들기', ed }), { req: 1 })}
    ${fld('활동 동기 및 활동 목표', area('plan.motive', { rows: 4, ed, ph: '왜 이 활동을 하려는지, 무엇을 이루고 싶은지' }), { req: 1, hint: '동아리 특성, 진로·특기와 연계해 구체적으로 써요.' })}
    <div class="grid g3">
      ${fld('활동 시작일', inp('plan.startDate', { type: 'date', ed }), { req: 1 })}
      ${fld('활동 종료일', inp('plan.endDate', { type: 'date', ed }), { req: 1 })}
      <div class="f"><span class="l">활동 기간 및 시간</span><div style="padding-top:8px" id="planDays">${periodText(pl)}</div></div>
    </div>
    <div>
      <div class="row" style="margin-bottom:6px"><span class="l" style="font-weight:600">세부 활동 계획(차시별) <em style="color:var(--bad);font-style:normal">*</em></span>
        <label class="row" style="gap:6px;font-weight:600">몇 차시로 할까요?
          <select data-act="sessCount" style="width:auto" ${ed ? '' : 'disabled'}>
            ${Array.from({ length: MAX_SESS }, (_, k) => k + 1).map(n => `<option value="${n}" ${n === (pl.sessions || []).length ? 'selected' : ''}>${n}차시</option>`).join('')}
          </select></label>
        <span class="sp"></span><span class="muted" id="planTotal">총 ${(pl.sessions || []).length}차시 · ${total}시간</span></div>
      ${(pl.sessions || []).map((x, i) => `
        <div class="box"><div class="sess">
          <div class="n">${i + 1}차시</div>
          <div><span class="mini">날짜</span>${inp(`plan.sessions.${i}.date`, { type: 'date', ed })}</div>
          <div><span class="mini">봉사활동 영역</span>${sel(`plan.sessions.${i}.area`, AREAS, { ed })}</div>
          <div><span class="mini">봉사활동 내용</span>${inp(`plan.sessions.${i}.content`, { ph: '예: 분리배출 캠페인(포스터 홍보, 퀴즈)', ed })}</div>
          <div class="wide">
            <div></div>
            <div><span class="mini">봉사주관기관</span>${inp(`plan.sessions.${i}.org`, { ed })}</div>
            <div><span class="mini">봉사 장소</span>${inp(`plan.sessions.${i}.place`, { ed })}</div>
            <div><span class="mini">시간</span>${inp(`plan.sessions.${i}.hours`, { type: 'number', num: 1, ed, cls: +x.hours > 8 ? 'bad' : '' })}</div>
            <div style="align-self:end">${ed && pl.sessions.length > 1 ? `<button class="sm bad" data-act="delSession" data-i="${i}">삭제</button>` : ''}</div>
          </div>
        </div></div>`).join('')}
      ${ed && pl.sessions.length < MAX_SESS ? '<div style="margin-top:10px"><button data-act="addSession">+ 차시 추가</button></div>' : ''}
      <small class="muted">봉사주관기관은 ‘(학교)${esc(SCHOOL)}’, 봉사 장소는 ‘교내’가 기본으로 들어가 있어요. 다를 때만 고치세요. 하루 8시간을 넘길 수 없습니다.</small>
    </div>
  </div>`;
}

function tMembers() {
  const p = P(), ed = planEd();
  return `${lockNote('plan')}
  <h3>참여자 명단</h3>
  <p class="muted" style="margin-top:0">함께하는 학생 모두와 지도교사를 적어요. 대표 학생을 한 명 골라 주세요. 학번·이름은 팀원이 동의할 때 본인 확인에 쓰이니 정확히 적어 주세요.</p>
  <div class="mem head"><div>구분</div><div>성명</div><div>학번</div><div>소속(학교·동아리 등)</div><div>대표</div><div>개인정보 동의</div><div></div></div>
  ${(p.members || []).map((m, i) => `
    <div class="mem" style="margin-top:8px">
      <div>${sel(`members.${i}.role`, ROLES, { ed, blank: false })}</div>
      <div>${inp(`members.${i}.name`, { ph: '성명', ed })}</div>
      <div>${inp(`members.${i}.sid`, { ph: m.role === '학생' ? '학번' : '', ed: ed && m.role === '학생' })}</div>
      <div>${inp(`members.${i}.org`, { ph: '소속', ed })}</div>
      <div>${m.role === '학생' ? `<label class="chk"><input type="radio" name="leader" data-act="leader" data-i="${i}" ${m.leader ? 'checked' : ''} ${ed ? '' : 'disabled'}> 대표</label>` : ''}</div>
      <div>${m.role !== '학생' ? '<span class="muted">—</span>' : m.consent ? `<span class="chip green" title="${esc(hm(m.consentAt))}">✓ ${esc(hm(m.consentAt))}</span>` : `<span class="chip">${['draft', 'plan_returned'].includes(p.status) ? '제출 후 받음' : '대기'}</span>`}</div>
      <div>${ed && (p.members.length > 1) ? `<button class="sm bad" data-act="delMember" data-i="${i}" title="삭제">✕</button>` : ''}</div>
    </div>`).join('')}
  ${ed ? `<div style="margin-top:10px" class="row"><button data-act="addMember" data-role="학생">+ 학생 추가</button><button data-act="addMember" data-role="지도교사">+ 지도교사 추가</button></div>` : ''}
  <div class="note" style="margin-top:12px;font-size:14px"><b>개인정보 동의는 이렇게 받아요.</b> 대표가 계획서를 완성해 <b>[${solo(p) ? '계획서 제출하기' : '팀원 동의 받기'}]</b>를 누르면서 먼저 동의합니다.
    ${solo(p) ? '' : '그다음 팀원이 학생 사이트 첫 화면의 <b>[팀원 동의하기]</b>에서 코드와 자기 학번·이름으로 계획서를 보고 <b>각자 직접</b> 동의합니다. 모두 동의하면 선생님께 승인 요청이 자동으로 올라가요.'}
    <button class="link sm" data-act="showConsent" style="padding:0">동의서 내용 보기</button></div>

  <h3 style="margin-top:22px">안전관리 체크리스트</h3>
  <p class="muted" style="margin-top:0">모두 확인해야 계획서를 제출할 수 있어요.</p>
  ${SAFETY.map(([k, t]) => `<label class="chk"><input type="checkbox" data-b="plan.safety.${k}" ${p.plan.safety && p.plan.safety[k] ? 'checked' : ''} ${ed ? '' : 'disabled'}><span>${esc(t)}</span></label>`).join('')}`;
}

function hoursChips(p) {
  const hs = coreStudentHours(p);
  return hs.length ? hs.map(h => `<span class="chip">${esc(h.name || '(이름)')} ${h.count}회 · ${h.hours}시간</span>`).join(' ') : '';
}

function tRecords() {
  const p = P(), ed = runEd();
  const recs = (p.records || []).map((r, i) => ({ r, i })).sort((a, b) => (sessNo(p, a.r) || 99) - (sessNo(p, b.r) || 99) || String(a.r.date).localeCompare(String(b.r.date)));
  const total = coreRound((p.records || []).reduce((s, r) => s + (+r.hours || 0), 0));
  return `${lockNote('run')}
  <h3>2단계 활동 기록하기</h3>
  <p class="muted" style="margin-top:0">계획서에 쓴 차시별로 활동한 뒤 <b>[기록하기]</b>를 눌러 기록해요. 날짜·시간·장소·계획한 내용이 미리 채워지니 실제와 다르면 고치세요. 참여한 사람을 체크하고 각자 한줄평가(잘된 점/아쉬운 점)를 남겨요.</p>
  ${planSessionList(p, ed)}
  <div class="row" style="margin-bottom:6px">
    <b>기록 ${(p.records || []).length}회 · 총 ${total}시간</b>
    <span class="sp"></span>${ed ? '<button data-act="addRecord">+ 계획에 없던 활동 추가</button>' : ''}
  </div>
  <div class="row" id="hourChips">${hoursChips(p)}</div>
  ${recs.length ? recs.map(({ r, i }) => vRecord(r, i, ed)).join('') : '<div class="empty">아직 활동 기록이 없습니다.</div>'}`;
}

/* 기록이 몇 차시 것인지(계획서 차시 순서) */
function sessNo(p, r) {
  const k = r && r.sessionId ? (p.plan.sessions || []).findIndex(x => x.id === r.sessionId) : -1;
  return k >= 0 ? k + 1 : 0;
}
/* 계획서 차시 목록: 차시·날짜·시간·계획 내용 + 기록 여부 */
function planSessionList(p, ed) {
  const ss = p.plan.sessions || [];
  if (!ss.length) return '';
  return `<div class="box" style="margin-bottom:12px">
    <div style="font-weight:700;margin-bottom:6px">계획한 차시 (${ss.filter(x => (p.records || []).some(r => r.sessionId === x.id)).length}/${ss.length} 기록)</div>
    <table class="t sesslist">
      <tr><th>차시</th><th>날짜</th><th>시간</th><th>계획한 활동 내용</th><th></th></tr>
      ${ss.map((x, k) => {
        const ri = (p.records || []).findIndex(r => r.sessionId === x.id);
        const act = ri >= 0 ? `<button class="sm" data-act="openRec" data-rid="${esc(p.records[ri].id)}">✓ 기록함 · 보기</button>`
          : ed ? `<button class="sm pri" data-act="recSession" data-sid="${esc(x.id)}">기록하기</button>` : '<span class="muted">기록 전</span>';
        return `<tr><td class="c">${k + 1}</td><td class="c nw">${esc(md(x.date) || '—')}</td><td class="c">${x.hours ? esc(x.hours) + '시간' : ''}</td><td>${esc(x.content || '')}</td><td class="c nw">${act}</td></tr>`;
      }).join('')}
    </table></div>`;
}

function vRecord(r, i, ed) {
  const p = P();
  const first = String(r.content || '').split('\n')[0].slice(0, 40);
  const open = S.openRec.has(r.id);
  return `
  <details class="rec" data-rid="${r.id}" ${open ? 'open' : ''}>
    <summary>${sessNo(p, r) ? `<span class="chip blue">${sessNo(p, r)}차시</span>` : (r.sessionId === undefined ? '' : '<span class="chip">계획 외</span>')}<span>${esc(md(r.date) || '날짜 미정')}${r.dateEnd ? ' ~ ' + esc(md(r.dateEnd)) : ''}</span>
      <span class="chip">${r.hours ? r.hours + '시간' : '시간 미정'}</span>
      <span class="muted" style="font-weight:400">${esc(first)}</span>
      <span class="sp"></span>${(r.photos || []).length ? `<span class="chip">사진 ${r.photos.length}</span>` : ''}${(r.files || []).length ? `<span class="chip">파일 ${r.files.length}</span>` : ''}</summary>
    <div class="in stack">
      <div class="grid g2">
        ${fld('활동 날짜', inp(`records.${i}.date`, { type: 'date', ed }), { req: 1 })}
        ${fld('끝 날짜(기간으로 묶을 때만)', inp(`records.${i}.dateEnd`, { type: 'date', ed }))}
      </div>
      <div class="grid g3">
        ${fld('시작 시각', inp(`records.${i}.start`, { type: 'time', ed }))}
        ${fld('끝 시각', inp(`records.${i}.end`, { type: 'time', ed }))}
        ${fld('봉사 시간', inp(`records.${i}.hours`, { type: 'number', num: 1, ed, cls: +r.hours > 8 ? 'bad' : '' }), { req: 1, hint: '시작·끝 시각을 넣으면 30분 단위로 계산돼요.' })}
      </div>
      ${fld('활동 장소', inp(`records.${i}.place`, { ed }), { req: 1 })}
      ${fld('활동 내용', area(`records.${i}.content`, { rows: 4, ed, ph: '<활동 제목>\n• 한 일\n• 결과' }), { req: 1 })}
      <div class="f"><span class="l">참여자 · 한줄평가(잘된 점/아쉬운 점) <em>*</em></span>
        <div class="att">
          ${(p.members || []).map(m => `
            <input type="checkbox" data-act="att" data-i="${i}" data-mid="${m.id}" ${(r.attendees || []).includes(m.id) ? 'checked' : ''} ${ed ? '' : 'disabled'} style="width:17px;height:17px">
            <span>${esc(m.name || '(이름)')} <span class="muted" style="font-size:13px">${esc(m.role === '학생' ? m.sid : m.role)}</span></span>
            ${inp(`records.${i}.evals.${m.id}`, { ph: '한줄평가', ed })}`).join('')}
        </div>
      </div>
      <div class="f"><span class="l">활동 사진, 포스터 <span class="muted" style="font-weight:400">(증빙 자료 · JPG, PNG, GIF 등 모든 그림 파일)</span></span>
        <div class="photos">
          ${(r.photos || []).map((ph, k) => `
            <div class="ph"><img data-photo="${esc(ph.id)}" alt="">
              <div class="cap">${inp(`records.${i}.photos.${k}.caption`, { ph: '사진 설명(간략)', ed })}
              <div class="row" style="gap:6px"><button class="sm" data-act="getPhoto" data-i="${i}" data-k="${k}">내려받기</button>
              ${ed ? `<button class="sm bad" data-act="delPhoto" data-i="${i}" data-k="${k}">사진 빼기</button>` : ''}</div></div></div>`).join('')}
        </div>
        ${ed ? `<label class="upl" style="margin-top:8px">📷 사진·그림 올리기<input type="file" accept="image/*,.heic,.heif,.tif,.tiff,.bmp,.svg,.webp,.avif" multiple data-act="upload" data-i="${i}"></label>
        <small>얼굴이 나오는 사진은 찍힌 사람의 동의를 받아 주세요.</small>` : ''}
      </div>
      <div class="f"><span class="l">첨부 파일 <span class="muted" style="font-weight:400">(증빙 자료 · 엑셀, PDF, 한글, 그림 등 모든 파일)</span></span>
        ${(r.files || []).length ? `<div class="files">${r.files.map((fl, k) => `
          <div class="fl"><span class="fi">${fileIcon(fl.name)}</span>
            <span class="fn">${esc(fl.name)} <span class="muted">${fsize(fl.size)}</span></span>
            <button class="sm" data-act="getFile" data-i="${i}" data-k="${k}">내려받기</button>
            ${ed ? `<button class="sm bad" data-act="delFile" data-i="${i}" data-k="${k}">빼기</button>` : ''}</div>`).join('')}</div>`
          : ed ? '' : '<span class="muted">없음</span>'}
        ${ed ? `<label class="upl" style="margin-top:8px">📎 파일 올리기<input type="file" multiple data-act="uploadAny" data-i="${i}"></label>
        <small>파일 하나에 10MB까지 올릴 수 있어요.</small>` : ''}
      </div>
      ${ed ? `<div class="row"><span class="sp"></span><button class="sm bad" data-act="delRecord" data-i="${i}">이 기록 삭제</button></div>` : ''}
    </div>
  </details>`;
}

/* ④ 탭 맨 아래 제출 칸: 상태에 따라 제출 / 제출 취소 / 안내 */
function reportSubmitBox(p) {
  const s = p.status;
  const n = (p.records || []).length;
  if (s === 'plan_approved' || s === 'report_returned') return `
    <div class="box submitbox">
      <div><b>보고서 제출</b> <span class="muted">· 활동 기록 ${n}개${s === 'report_returned' ? ' · 선생님이 보완을 요청했어요' : ''}</span></div>
      <p class="muted" style="margin:6px 0 10px">활동을 모두 마쳤으면 제출하세요. 계획서와 다른 날짜·차시로 활동했어도 제출할 수 있어요.<br>제출 후 선생님이 확인한 뒤 이상이 없으면 실적으로 인정될 수 있습니다.</p>
      <button class="pri" data-act="submit" data-stage="report">${s === 'report_returned' ? '고쳐서 다시 제출하기' : '보고서 제출하기'}</button>
    </div>`;
  if (s === 'report_submitted') return `<div class="note">보고서를 제출했어요. 선생님이 확인하고 있습니다. 고칠 것이 있으면 <button class="sm" data-act="unsubmit">제출 취소</button></div>`;
  if (s === 'done') return `<div class="note ok"><b>봉사활동 실적이 인정되었습니다.</b> 수고했어요!</div>`;
  return `<div class="note">계획서가 승인되고 ③ 활동 기록을 쓴 뒤에 여기서 보고서를 제출할 수 있어요.</div>`;
}
function tReport() {
  const p = P(), ed = runEd(), d = finalReportBase(p);
  const nPh = d.photos.length;
  return `${lockNote('run')}
  <h3>3단계 봉사활동 보고서 작성하기</h3>
  <p class="muted" style="margin-top:0">새로 쓸 것은 <b>활동평가</b> 하나뿐이에요. 나머지는 ① 계획서와 ③ 활동 기록·사진에서 자동으로 채워집니다.</p>
  <div class="stack">
    ${fld('활동평가', area('report.summary', { rows: 6, ed, ph: '목표를 얼마나 이뤘는지, 활동 전과 비교해 달라진 점, 참여한 학생들이 보여 준 태도와 배운 점' }), { req: 1, hint: '보고서 맨 아래 ‘활동평가’ 칸에 들어가요.' })}
    <div class="box">
      <div class="row" style="margin-bottom:6px"><b>보고서에 자동으로 들어가는 내용</b><span class="sp"></span>
        <button class="sm" data-act="print" data-kind="report">보고서 미리보기(인쇄·PDF)</button></div>
      <table class="t sesslist">
        <tr><th>활동주제</th><td>${esc(d.topic) || '<span class="muted">① 계획서의 주제</span>'}</td></tr>
        <tr><th>프로젝트명</th><td>${esc(d.name)}</td></tr>
        <tr><th>활동기간</th><td>${esc(d.period)} · 활동횟수 ${d.count}회 · 총 ${d.hours}시간</td></tr>
        <tr><th>봉사장소</th><td>${esc(d.places)}</td></tr>
        <tr><th>봉사인원</th><td>${esc(d.people)}</td></tr>
        <tr><th>세부 활동내용</th><td>③ 활동 기록 ${d.rows.length}개</td></tr>
        <tr><th>활동사진</th><td>${nPh ? `③에 올린 사진 ${nPh}장` : '<span class="muted">③ 활동 기록에 사진을 올리면 들어가요.</span>'}</td></tr>
      </table>
    </div>
    ${S.teacherView ? '' : reportSubmitBox(p)}
    ${S.teacherView ? `<div class="f"><span class="l">지도교사 피드백(보고서에는 들어가지 않아요)</span>
      <textarea id="tfb" rows="3" placeholder="지도교사 피드백">${esc(p.teacherFeedback || '')}</textarea>
      <div class="row" style="margin-top:8px"><span class="sp"></span><button class="pri" data-act="tfeedback">피드백 저장</button></div></div>`
      : p.teacherFeedback ? `<div class="f"><span class="l">지도교사 피드백</span><div class="box">${nl(p.teacherFeedback)}</div></div>` : ''}
  </div>`;
}

/* =================== 사진 =================== */
async function getPhoto(id) {
  if (S.photos[id]) return S.photos[id];
  const r = S.teacherView ? await tapi('photo', { code: S.code, id, teacher: true }) : await sapi('photo', { id });
  return (S.photos[id] = `data:${r.photo.mime};base64,${r.photo.data}`);
}
function loadPhotos(root) {
  root.querySelectorAll('img[data-photo]:not([src])').forEach(async img => {
    try { img.src = await getPhoto(img.dataset.photo); } catch (e) { img.alt = '사진을 불러오지 못함'; }
  });
}
function compress(file) {
  const max = API ? 1600 : 900, q = API ? 0.82 : 0.7;
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(file.name + ': 사진 파일을 읽지 못했습니다.')); };
    img.src = url;
  });
}
async function uploadFiles(i, files) {
  const rec = P().records[i];
  for (const f of files) {
    toast(`사진 올리는 중… (${f.name})`, 60000);
    try {
      let dataUrl;
      try { dataUrl = await compress(f); }
      catch (e) {
        // 브라우저가 화면에 못 그리는 그림 형식(HEIC·TIFF 등): 원본 그대로 첨부 파일로 올림
        if (f.size > FILE_MAX) throw new Error(`${f.name} (${fsize(f.size)}): 파일 하나에 10MB까지 올릴 수 있어요.`);
        const r2 = await sapi('uploadFile', { name: f.name, mime: f.type || 'application/octet-stream', data: await readB64(f) });
        (rec.files = rec.files || []).push({ id: r2.id, name: f.name, size: f.size, mime: f.type || '' });
        markDirty();
        alertBox('첨부 파일로 올렸어요', `${esc(f.name)}<br>이 그림 형식은 화면에서 미리 볼 수 없어서, 아래 <b>첨부 파일</b> 칸에 원본 그대로 올렸어요. 보고서 사진 칸에 넣으려면 JPG나 PNG로 바꿔 다시 올려 주세요.`);
        continue;
      }
      const r = await sapi('uploadPhoto', { name: f.name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', data: dataUrl.split(',')[1] });
      S.photos[r.id] = dataUrl;
      (rec.photos = rec.photos || []).push({ id: r.id, caption: '' });
      markDirty();
    } catch (e) { alertBox('사진을 올리지 못했어요', esc(e.message)); }
  }
  toast('사진을 올렸어요.');
  S.openRec.add(rec.id);
  rerenderTab();
}

/* =================== 첨부 파일 =================== */
const FILE_MAX = 10 * 1024 * 1024;
function fsize(n) { n = +n || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }
function fileIcon(name) {
  const x = (String(name).match(/\.(\w+)$/) || [])[1] || ''; const e = x.toLowerCase();
  return /^(xlsx?|csv|cell)$/.test(e) ? '📊' : e === 'pdf' ? '📕' : /^(hwpx?|docx?|txt|show|pptx?)$/.test(e) ? '📄' : /^(jpe?g|png|gif|webp|heic|bmp)$/.test(e) ? '🖼️' : /^(mp4|mov|avi|mp3|m4a|wav)$/.test(e) ? '🎞️' : /^(zip|7z|rar)$/.test(e) ? '🗜️' : '📎';
}
function readB64(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result).split(',')[1] || '');
    fr.onerror = () => rej(new Error(file.name + ': 파일을 읽지 못했습니다.'));
    fr.readAsDataURL(file);
  });
}
async function uploadAnyFiles(i, files) {
  const rec = P().records[i];
  for (const f of files) {
    if (f.size > FILE_MAX) { alertBox('파일이 너무 커요', `${esc(f.name)} (${fsize(f.size)})<br>파일 하나에 10MB까지 올릴 수 있어요.`); continue; }
    if (!f.size) { alertBox('빈 파일이에요', esc(f.name)); continue; }
    toast(`파일 올리는 중… (${f.name})`, 120000);
    try {
      const data = await readB64(f);
      let r;
      try { r = await sapi('uploadFile', { name: f.name, mime: f.type || 'application/octet-stream', data }); }
      catch (e) { if (/알 수 없는 요청/.test(e.message)) throw new Error('서버가 아직 파일 올리기를 지원하지 않아요. 담당 선생님께 알려 주세요.'); throw e; }
      (rec.files = rec.files || []).push({ id: r.id, name: f.name, size: f.size, mime: f.type || '' });
      markDirty();
    } catch (e) { alertBox('파일을 올리지 못했어요', esc(e.message)); }
  }
  toast('파일을 올렸어요.');
  S.openRec.add(rec.id);
  rerenderTab();
}
async function downloadFile(fl) {
  toast(`파일 받는 중… (${fl.name})`, 60000);
  const r = S.teacherView ? await tapi('photo', { code: S.code, id: fl.id, teacher: true }) : await sapi('photo', { id: fl.id });
  const bin = atob(r.photo.data), u8 = new Uint8Array(bin.length);
  for (let j = 0; j < bin.length; j++) u8[j] = bin.charCodeAt(j);
  const url = URL.createObjectURL(new Blob([u8], { type: r.photo.mime || fl.mime || 'application/octet-stream' }));
  const a = document.createElement('a'); a.href = url; a.download = fl.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('내려받았어요.');
}

/* =================== 저장 =================== */
let saveTimer = null;
function setSave(text, err) {
  const el = $('#savestate'); if (!el) return;
  if (S.teacherView) { el.textContent = '선생님 보기(읽기 전용)'; el.className = 'save'; return; }
  el.textContent = text || (S.savedAt ? `저장됨 ${String(S.savedAt.getHours()).padStart(2, '0')}:${String(S.savedAt.getMinutes()).padStart(2, '0')}` : '');
  el.className = 'save' + (err ? ' err' : '');
}
function markDirty() {
  if (S.teacherView) return;
  S.dirty = true; setSave('저장 대기…');
  clearTimeout(saveTimer); saveTimer = setTimeout(() => saveNow(), 1200);
}
async function saveNow(force) {
  if (S.teacherView || !P()) return true;
  clearTimeout(saveTimer);
  if (S.saving) { S.again = true; return waitSaved(); }
  if (!S.dirty && !force) return true;
  S.saving = true; S.dirty = false; setSave('저장 중…');
  let ok = true;
  try {
    const r = await sapi('save', { project: P(), force: !!force });
    const cur = P(), sv = r.project, changed = sv.status !== cur.status;
    ['editedAt', 'updatedAt', 'status', 'review', 'teacherFeedback', 'history'].forEach(k => { cur[k] = sv[k]; });
    S.savedAt = new Date(); setSave();
    if (changed) {
      S.project = sv; S.dirty = false; render();
      toast('선생님이 진행 상태를 바꿔서 최신 내용으로 새로 불러왔어요.', 5000);
    }
  } catch (e) {
    ok = false; S.dirty = true;
    if (e.message === 'CONFLICT') showConflict();
    else setSave('저장 실패: ' + e.message, true);
  } finally {
    S.saving = false;
    if (S.again) { S.again = false; if (S.dirty) return saveNow(); }
  }
  return ok;
}
function waitSaved() {
  return new Promise(res => { const t = setInterval(() => { if (!S.saving) { clearInterval(t); res(!S.dirty); } }, 100); });
}
function showConflict() {
  setSave('다른 곳에서 먼저 저장됨', true);
  modal(`<h3>다른 곳에서 먼저 저장했어요</h3>
    <p>다른 팀원(또는 다른 창)에서 같은 프로젝트를 먼저 저장해서 내용이 바뀌었습니다.</p>
    <ul><li><b>최신 내용 불러오기</b>: 서버 내용을 가져옵니다. 방금 내가 고친 내용은 사라져요.</li>
    <li><b>내 화면 내용으로 저장</b>: 내 화면의 내용으로 덮어씁니다. 팀원이 고친 내용이 사라질 수 있어요.</li></ul>
    <p class="muted">같은 시간에는 한 사람만 고치는 것이 안전해요.</p>
    <div class="acts"><button data-act="conflictForce">내 화면 내용으로 저장</button><button class="pri" data-act="conflictReload">최신 내용 불러오기</button></div>`);
}
window.addEventListener('beforeunload', e => { if (S.dirty || S.saving) { e.preventDefault(); e.returnValue = ''; } });

/* =================== 창 =================== */
function modal(html) {
  closeModal();
  const ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'ov';
  ov.innerHTML = `<div class="modal">${html}</div>`;
  ov.addEventListener('click', e => { if (e.target === ov) closeModal(); });
  ov.addEventListener('click', onClick);
  document.body.appendChild(ov);
  return ov;
}
function closeModal() { const o = $('#ov'); if (o) o.remove(); }
function alertBox(title, body) { modal(`<h3>${title}</h3><div>${body}</div><div class="acts"><button class="pri" data-act="closeModal">확인</button></div>`); }
function ask(title, body, ok = '확인', cls = 'pri', guard) {
  return new Promise(res => {
    const ov = modal(`<h3>${title}</h3><div>${body}</div><div class="acts"><button data-r="0">취소</button><button class="${cls}" data-r="1">${ok}</button></div>`);
    ov.querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.r === '1' && guard && !guard()) return;
      closeModal(); res(b.dataset.r === '1');
    }));
  });
}

/* =================== 점검 =================== */
function checkPlan(p) {
  const e = [], w = [], pl = p.plan || {}, a = (p.discovery || {}).answers || {};
  const t = s => String(s || '').trim();
  if (!t(pl.topic)) e.push(['plan', '주제를 적어 주세요.']);
  if (!t(pl.name)) e.push(['plan', '프로젝트명을 적어 주세요.']);
  if (!t(pl.motive)) e.push(['plan', '활동 동기 및 목표를 적어 주세요.']);
  if (!pl.startDate || !pl.endDate) e.push(['plan', '활동 시작일과 종료일을 정해 주세요.']);
  else if (pl.endDate < pl.startDate) e.push(['plan', '활동 종료일이 시작일보다 빠릅니다.']);
  (pl.sessions || []).forEach((x, i) => {
    if (!x.date || !t(x.content) || !(+x.hours > 0)) e.push(['plan', `${i + 1}차시의 날짜·내용·시간을 채워 주세요.`]);
    if (+x.hours > 8) e.push(['plan', `${i + 1}차시가 8시간을 넘습니다.`]);
    if (x.date && x.dateEnd && x.dateEnd < x.date) e.push(['plan', `${i + 1}차시의 끝나는 날짜가 시작 날짜보다 빠릅니다.`]);
    if (x.date && pl.startDate && pl.endDate && (x.date < pl.startDate || (x.dateEnd || x.date) > pl.endDate)) w.push(['plan', `${i + 1}차시 날짜가 활동 기간 밖에 있어요.`]);
    if (!t(x.org) || !t(x.place)) e.push(['plan', `${i + 1}차시의 봉사주관기관과 봉사 장소를 채워 주세요.`]);
  });
  if (!(pl.sessions || []).length) e.push(['plan', '세부 활동 계획을 한 차시 이상 적어 주세요.']);
  const st = students(p);
  if (!st.length) e.push(['members', '학생 참여자가 없습니다.']);
  st.forEach((m, i) => { if (!t(m.name) || !t(m.sid)) e.push(['members', `학생 ${i + 1}의 성명과 학번을 채워 주세요.`]); });
  if (!st.some(m => m.leader)) e.push(['members', '대표 학생을 골라 주세요.']);
  if (p.type === '모둠' && st.length < 2) w.push(['members', '모둠형인데 학생이 1명입니다.']);
  if (p.type === '개인' && st.length > 1) w.push(['members', '개인형인데 학생이 여러 명입니다.']);
  SAFETY.forEach(([k, s]) => { if (!(pl.safety || {})[k]) e.push(['members', `안전 점검: ${s}`]); });
  return { e, w };
}
function checkReport(p) {
  // 제출을 막는 것은 '활동 기록이 하나도 없음'과 '활동평가 없음'뿐. 계획과 다른 날짜·차시여도 제출할 수 있다.
  const e = [], w = [], t = s => String(s || '').trim();
  const recs = p.records || [];
  if (!recs.length) e.push(['records', '활동 기록이 하나도 없습니다. ③ 활동 기록을 먼저 써 주세요.']);
  if (!t((p.report || {}).summary)) e.push(['report', '활동평가를 적어 주세요.']);
  recs.forEach(r => {
    const d = md(r.date) || '날짜 없는 기록';
    const miss = [!r.date && '날짜', !(+r.hours > 0) && '봉사 시간', !t(r.content) && '활동 내용', !t(r.place) && '장소', !(r.attendees || []).length && '참여자'].filter(Boolean);
    if (miss.length) w.push(['records', `${d}: ${miss.join('·')} 칸이 비어 있어요.`]);
    if (+r.hours > 8 && !r.dateEnd) w.push(['records', `${d}: 하루 8시간을 넘습니다.`]);
  });
  if (recs.length && !recs.some(r => (r.photos || []).length)) w.push(['records', '사진이 하나도 없어요. 보고서 활동사진 칸이 비게 됩니다.']);
  if (!t((p.plan || {}).topic)) w.push(['plan', '① 계획서의 주제가 비어 있어 보고서 ‘활동주제’ 칸이 빕니다.']);
  return { e, w };
}
function issueList(list) {
  const name = k => (TABS.find(t => t[0] === k) || [])[1];
  return `<ul>${list.map(([tab, m]) => `<li><button class="link sm" data-act="tabFromModal" data-tab="${tab}">${name(tab)}</button> ${esc(m)}</li>`).join('')}</ul>`;
}

/* =================== 인쇄 =================== */
function signBox() { return `<table class="sign"><tr><th rowspan="2" style="width:7mm">결<br>재</th><th>담임</th><th>부장</th><th>교감</th><th>교장</th></tr><tr><td></td><td></td><td></td><td></td></tr></table>`; }
const isLead = (p, id) => !!((p.members || []).find(m => m.id === id) || {}).leader;
function memberType(p) {
  const st = students(p).length;
  const box = t => p.type === t ? '■' : '□';
  return `${box('개인')} 개인　${box('모둠')} 모둠(${p.type === '모둠' ? st : 0}명)`;
}
function printPlan(p) {
  const pl = p.plan, st = students(p);
  const ss = pl.sessions || [];
  const total = coreRound(ss.reduce((s, x) => s + (+x.hours || 0), 0));
  const pairs = []; for (let i = 0; i < Math.max(2, st.length); i += 2) pairs.push([st[i], st[i + 1]]);
  const cell = m => m ? `<td class="c">${esc(m.sid)}</td><td class="c">${esc(m.name)}${m.leader ? ' (대표)' : ''}</td><td class="c"></td>` : '<td></td><td></td><td></td>';
  const lead = st.find(m => m.leader) || st[0] || {};
  const sub = (p.review && p.review.plan && p.review.plan.submittedAt) ? new Date(p.review.plan.submittedAt) : new Date();
  const mdS = d => { const x = parseD(d); return x ? `${x.getMonth() + 1}/${x.getDate()} (${WD[x.getDay()]})` : ''; };
  const rows = ss.map((x, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(mdS(x.date))}${x.dateEnd ? '~' + esc(mdS(x.dateEnd)) : ''}</td><td class="c">${x.hours || ''}</td><td class="c">${esc(x.area)}</td><td class="pre">${esc(x.content)}</td><td class="c">${esc(x.org)}</td><td class="c">${esc(x.place)}</td></tr>`);
  while (rows.length < 6) rows.push('<tr><td class="c">' + (rows.length + 1) + '</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>');
  const a = (p.discovery || {}).answers || {};
  return `
  <div class="pg">
    <div class="ptopic">주제 : ${esc(pl.topic || '')}</div>
    ${signBox()}
    <h1>학생주도 프로젝트 봉사활동 계획서</h1>
    <div class="sub">(${esc(p.type)}형)</div>
    <table class="pt">
      <colgroup><col style="width:17%"><col><col><col style="width:9%"><col><col><col style="width:9%"></colgroup>
      <tr><th>프로젝트명</th><td colspan="6">${esc(pl.name)}</td></tr>
      <tr><th rowspan="${pairs.length + 1}">인적사항</th><th>학 번</th><th>성 명</th><th>비 고</th><th>학 번</th><th>성 명</th><th>비 고</th></tr>
      ${pairs.map(([a1, b1]) => `<tr>${cell(a1)}${cell(b1)}</tr>`).join('')}
      <tr><th>활동 기간<br>및 시간</th><td colspan="6">${planSpan(pl).start ? `${korDate(planSpan(pl).start)}부터 ${korDate(planSpan(pl).end)}까지 ( ${dayCount(planSpan(pl).start, planSpan(pl).end)} )일간, ` : ''}총 ( ${total} )시간</td></tr>
      <tr><th>활동 동기 및<br>활동 목표</th><td colspan="6" class="pre">${esc(pl.motive)}</td></tr>
    </table>
    <table class="pt">
      <colgroup><col style="width:6%"><col style="width:12%"><col style="width:6%"><col style="width:14%"><col><col style="width:17%"><col style="width:10%"></colgroup>
      <tr class="nw"><th>차시</th><th>활동일시<br>(월/일)</th><th>시간</th><th>봉사활동영역</th><th>봉사활동 내용</th><th>봉사주관기관</th><th>봉사장소</th></tr>
      ${rows.join('')}
      <tr><th colspan="2">합계활동시간</th><td colspan="5" class="c">${total} 시간</td></tr>
    </table>
    <div class="submit">
      <p>위와 같이 학생주도 프로젝트형 봉사활동 계획서를 제출합니다.</p>
      <div class="dt">${korDate(sub)}</div>
      <div class="who">대표학생 성명 : ${esc(lead.name || '')}　　( 서명 )</div>
      <div class="to">${esc(SCHOOL)}장 귀하</div>
    </div>
  </div>
  <div class="pg">
    <h2>자기주도적 프로젝트형 봉사활동 참여자 명단</h2>
    <table class="pt">
      <colgroup><col style="width:7%"><col style="width:12%"><col style="width:16%"><col style="width:14%"><col><col style="width:18%"></colgroup>
      <tr><th>연번</th><th>구분</th><th>성명</th><th>학번</th><th>소속</th><th>개인정보수집동의</th></tr>
      ${(p.members || []).map((m, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(m.role)}</td><td class="c">${esc(m.name)}</td><td class="c">${esc(m.sid)}</td><td>${esc(m.org)}</td><td class="c">${m.consent ? '동의' + (m.consentAt ? ` (${new Date(m.consentAt).getMonth() + 1}/${new Date(m.consentAt).getDate()})` : '') : ''}</td></tr>`).join('')}
    </table>
    <h2 style="margin-top:6mm">안전관리 체크리스트</h2>
    <table class="pt"><colgroup><col><col style="width:12%"></colgroup>
      ${SAFETY.map(([k, s]) => `<tr><td>${esc(s)}</td><td class="c">${(pl.safety || {})[k] ? '확인' : ''}</td></tr>`).join('')}
    </table>
  </div>`;
}
function printRecords(p) {
  const d = reportFormBase(p);
  if (!d.pages.length) return '<div class="pg"><p>아직 활동 기록이 없습니다. ③ 활동 기록을 쓰면 차시마다 보고서가 한 장씩 만들어집니다.</p></div>';
  return d.pages.map(g => {
    const per = photoRows(g.photos.length);
    let k = 0;
    const photoTrs = per.map(n => {
      const cs = 6 / n, items = [];
      for (let j = 0; j < n; j++) items.push(g.photos[k++]);
      return `<tr class="ph${n}"><th>활동 사진</th>${items.map(ph => `<td colspan="${cs}" class="c rph">${ph ? `<img data-photo="${esc(ph.id)}" alt="">` : ''}</td>`).join('')}</tr>
      <tr><th>사진 설명</th>${items.map(ph => `<td colspan="${cs}" class="c">${ph ? esc(ph.caption) : ''}</td>`).join('')}</tr>`;
    }).join('');
    return `
  <div class="pg">
    <div class="rhead">${esc(g.title)}</div>
    <table class="pt rform">
      <colgroup><col style="width:15.8%"><col><col><col><col><col><col></colgroup>
      <tr><th>프로젝트명</th><td colspan="6">${esc(g.name)}</td></tr>
      <tr><th>인적사항</th><td colspan="6">${esc(g.members)}</td></tr>
      <tr><th>활동 기간</th><td colspan="6">${esc(g.period)}</td></tr>
      <tr><th>활동 장소</th><td colspan="6">${esc(g.place)}</td></tr>
      <tr class="rcont"><th>활동 내용</th><td colspan="6" class="pre">${esc(g.lines.join('\n\n'))}</td></tr>
      ${photoTrs}
      <tr class="revs"><th>한줄평가<br>(잘된 점/<br>아쉬운 점)</th><td colspan="6">${g.evals.map(esc).join('<br>')}</td></tr>
      <tr><th>첨부 파일</th><td colspan="6">${(g.files || []).length ? g.files.map(esc).join('<br>') : '없음'}</td></tr>
    </table>
  </div>`;
  }).join('');
}
/* 쪽 여백(mm) [위, 오른쪽, 아래, 왼쪽]. 각 장이 A4 한 장을 넘으면 넘는 만큼 줄여서 무조건 한 장에 들어가게 한다.
   세 문서 모두 위는 15mm + 머리말 5mm = 20mm(한글 파일과 같게). 보고서 좌우 20mm·아래 10mm, 계획서 좌우·아래 10mm */
const REP_MARGIN = [20, 20, 10, 20];
const PLAN_MARGIN = [20, 10, 10, 10];
const mg = m => Array.isArray(m) ? m : [m, m, m, m];
const marginCss = m => mg(m).map(v => v + 'mm').join(' ');
function fitPages(pr, margin) {
  const [t, r, b, l] = mg(margin);
  const MM = 96 / 25.4, availH = (297 - t - b - 3) * MM;
  const keep = pr.getAttribute('style') || '';
  pr.style.cssText = `display:block;position:absolute;left:-10000px;top:0;width:${210 - l - r}mm;font-size:10.5pt;background:#fff`;
  pr.querySelectorAll('.pg').forEach(pg => {
    pg.style.zoom = ''; pg.style.paddingTop = '';
    let z = 1;
    for (let k = 0; k < 40 && pg.getBoundingClientRect().height > availH; k++) { z -= 0.02; pg.style.zoom = z.toFixed(2); }
  });
  pr.setAttribute('style', keep);
}
async function doPrint(kind) {
  await saveNow();
  const p = P();
  const pr = $('#print');
  pr.innerHTML = kind === 'plan' ? printPlan(p) : kind === 'records' ? printRecords(p) : printReport(p);
  const imgs = [...pr.querySelectorAll('img[data-photo]')];
  if (imgs.length) toast('사진을 불러오는 중…', 30000);
  await Promise.all(imgs.map(async img => { try { img.src = await getPhoto(img.dataset.photo); } catch (e) { } }));
  await Promise.all(imgs.map(img => img.complete ? 0 : new Promise(r => { img.onload = img.onerror = r; })));
  pr.classList.toggle('rep', kind !== 'plan');
  const margin = kind === 'plan' ? PLAN_MARGIN : REP_MARGIN;
  fitPages(pr, margin);
  const what = { plan: '봉사활동 계획서', records: '차시별 활동기록', report: '봉사활동 보고서' }[kind];
  toast(`${what} 인쇄 창을 엽니다. PDF로 저장할 수도 있어요.`);
  const old = document.title;
  document.title = `${what}_${p.plan.name || S.code}`;
  const ps = document.createElement('style');
  ps.textContent = `@media print{@page{size:A4;margin:${marginCss(margin)}}}`; document.head.appendChild(ps);
  window.print();
  ps.remove();
  document.title = old;
}

/* 선생님 화면: 계획서·보고서를 한글 파일(.hwpx)로 내려받기 — 결재 올리기 전에 고칠 수 있게 */
/* 차시별 운영 보고서(「운영 보고서 N차」 양식)에 넣을 내용 — 활동 기록 하나가 한 장. 사진은 id만.
   인쇄와 한글 파일이 같이 쓴다 */
function reportFormBase(p) {
  const pl = p.plan;
  const recs = (p.records || []).slice().sort((a, b) => (sessNo(p, a) || 99) - (sessNo(p, b) || 99) || String(a.date).localeCompare(String(b.date)));
  const st = students(p);
  const who = m => `${m.sid} ${m.name}${m.leader ? '(대표)' : ''}`;
  return {
    pages: recs.map((r, i) => {
      const att = st.filter(m => (r.attendees || []).includes(m.id));
      const ppl = att.length ? att : st;
      const end = r.dateEnd || r.date;
      return {
        title: `학생주도 프로젝트 봉사활동 운영 보고서 ${sessNo(p, r) || i + 1}차`,
        name: pl.name || '',
        members: ppl.map(who).join(', '),
        period: r.date ? `${korDate(r.date)}～ ${korDate(end)} ( ${dayCount(r.date, end)} )일간,  총 ( ${r.hours || ''} )시간` : `총 ( ${r.hours || ''} )시간`,
        place: r.place || '',
        lines: String(r.content || '').split('\n').map(l => l.trim()).filter(Boolean),   // 문단마다 한 줄, 문단 사이에는 빈 줄을 넣어 보여 준다
        photos: (r.photos || []).map(ph => ({ id: ph.id, caption: ph.caption || '' })),
        evals: ppl.map((m, k) => `${k + 1}. ${m.name} — ${String((r.evals || {})[m.id] || '').trim()}`),
        files: (r.files || []).map((fl, k) => `${k + 1}. ${fl.name} (${fsize(fl.size)})`),
      };
    }),
  };
}
/* 사진 칸 나누기: 1~3장은 한 줄, 4장은 2+2, 그 밖은 3장씩(마지막이 1장이면 2+2) */
function photoRows(n) {
  if (!n) return [3];
  if (n <= 3) return [n];
  if (n === 4) return [2, 2];
  const per = []; while (n > 0) { per.push(Math.min(3, n)); n -= 3; }
  if (per[per.length - 1] === 1) { per[per.length - 2] = 2; per[per.length - 1] = 2; }
  return per;
}
async function reportFormData(p) {
  const d = reportFormBase(p);
  for (const pg of d.pages) {
    const photos = [];
    for (const ph of pg.photos) {
      try {
        const src = await getPhoto(ph.id);
        const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
        photos.push({ src, w: im.naturalWidth, h: im.naturalHeight, caption: ph.caption });
      } catch (e) { }
    }
    pg.photos = photos;
  }
  return d;
}

/* 봉사활동 보고서(최종): 계획서 + 활동 기록 + 사진을 모으고, 학생은 활동평가만 새로 쓴다.
   인쇄와 한글 파일이 같이 쓴다. 사진은 id만(한글 파일은 finalReportData에서 불러온다). */
const ymd = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${+m[1]}.${+m[2]}.${+m[3]}.` : ''; };
function finalReportBase(p) {
  const pl = p.plan || {};
  const recs = (p.records || []).slice().sort((a, b) => (sessNo(p, a) || 99) - (sessNo(p, b) || 99) || String(a.date).localeCompare(String(b.date)));
  const st = students(p);
  const dates = recs.flatMap(r => [r.date, r.dateEnd]).filter(Boolean).sort();
  const s0 = dates[0] || pl.startDate, s1 = dates[dates.length - 1] || pl.endDate;
  const uniq = a => [...new Set(a.map(x => String(x || '').trim()).filter(Boolean))];
  const first = t => (String(t || '').split('\n').map(l => l.trim()).filter(Boolean)[0] || '');
  const label = r => { const n = sessNo(p, r); return n ? `${n}차시` : md(r.date) || '계획 외'; };
  return {
    title: '학생주도 프로젝트 봉사활동 보고서',
    topic: pl.topic || '', name: pl.name || '',
    goal: String(pl.motive || '').split('\n').map(l => l.trim()).filter(Boolean),
    period: s0 ? `${ymd(s0)} ~ ${ymd(s1 || s0)}` : '',
    count: recs.length,
    hours: coreRound(recs.reduce((a, r) => a + (+r.hours || 0), 0)),
    places: uniq(recs.map(r => r.place)).join(', ') || uniq((pl.sessions || []).map(x => x.place)).join(', '),
    people: `${p.type === '개인' ? '■ 개인  □ 모둠' : `□ 개인  ■ 모둠(${st.length}명)`}`,
    rows: recs.map(r => {
      const sess = (pl.sessions || []).find(x => x.id === r.sessionId);
      return {
        date: r.dateEnd && r.dateEnd !== r.date ? `${md(r.date)}~${md(r.dateEnd)}` : md(r.date),
        content: first(r.content) || (sess ? sess.content : ''),
        place: r.place || '',
        people: `${(r.attendees || []).filter(id => st.some(m => m.id === id)).length || st.length}명`,
        hours: r.hours ? `${r.hours}시간` : '',
      };
    }),
    eval: String((p.report || {}).summary || '').split('\n').map(l => l.trim()).filter(Boolean),
    photos: recs.flatMap(r => (r.photos || []).map(ph => ({ id: ph.id, caption: ph.caption || '', label: label(r) }))),
    files: recs.flatMap(r => (r.files || []).map(fl => `${fl.name} (${label(r)}, ${fsize(fl.size)})`)).map((x, k) => `${k + 1}. ${x}`),
  };
}
/* 사진은 한 줄에 두 장씩, 쪽마다 네 줄(8장)까지 */
function finalPhotoPages(photos) {
  const rows = [];
  for (let i = 0; i < Math.max(photos.length, 1); i += 2) rows.push([photos[i] || null, photos[i + 1] || null]);
  const pages = [];
  for (let i = 0; i < rows.length; i += 4) pages.push(rows.slice(i, i + 4));
  return pages;
}
/* 사진 설명 뒤에 어느 차시 사진인지 붙인다: '포스터 제작 (1차시)' */
function photoCap(ph) { return [ph.caption, ph.label ? `(${ph.label})` : ''].filter(Boolean).join(' '); }
function rowLabel(row) { return [...new Set(row.filter(Boolean).map(x => x.label))].join('\n'); }
function printReport(p) {
  const d = finalReportBase(p);
  const lines = a => a.map(esc).join('<br>');
  const page1 = `
  <div class="pg">
    <div class="rhead">${esc(d.title)}</div>
    <table class="pt rform rfin">
      <colgroup><col style="width:16%"><col style="width:13%"><col style="width:33%"><col style="width:15%"><col style="width:12%"><col style="width:11%"></colgroup>
      <tr><th>활동주제</th><td colspan="5" class="c">${esc(d.topic)}</td></tr>
      <tr><th>프로젝트명<br>(봉사활동명)</th><td colspan="5" class="c">${esc(d.name)}</td></tr>
      <tr><th>활동목표</th><td colspan="5">${d.goal.map(l => '• ' + esc(l)).join('<br>')}</td></tr>
      <tr><th>활동기간</th><td colspan="2" class="c">${esc(d.period)}</td><th>활동횟수</th><td colspan="2" class="c">${d.count}회</td></tr>
      <tr><th>봉사장소</th><td colspan="5" class="c">${esc(d.places)}</td></tr>
      <tr><th>봉사인원</th><td colspan="5" class="c">${esc(d.people)}</td></tr>
      <tr><th rowspan="${d.rows.length + 2}">세부<br>활동내용</th>
        <th class="sub">활동일정<br>(월/일)</th><th class="sub">활동 내용</th><th class="sub">활동 장소</th><th class="sub">활동인원<br>(실인원)</th><th class="sub">활동시간</th></tr>
      ${d.rows.map(r => `<tr class="in"><td class="c">${esc(r.date)}</td><td class="c">${esc(r.content)}</td><td class="c">${esc(r.place)}</td><td class="c">${esc(r.people)}</td><td class="c">${esc(r.hours)}</td></tr>`).join('')}
      <tr class="in"><td colspan="4" class="c"><b>합계</b></td><td class="c"><b>${d.hours}시간</b></td></tr>
      <tr class="rev"><th>활동평가</th><td colspan="5">${lines(d.eval)}</td></tr>
      <tr><th>첨부 파일</th><td colspan="5">${d.files.length ? lines(d.files) : '없음'}</td></tr>
    </table>
  </div>`;
  const pages2 = finalPhotoPages(d.photos).map((rows, pi) => `
  <div class="pg">
    <div class="rhead">활동사진${pi ? ` (${pi + 1})` : ''}</div>
    <table class="pt rform rphoto">
      <colgroup><col style="width:50%"><col style="width:50%"></colgroup>
      ${rows.map(row => `
      <tr class="phr">${row.map(ph => `<td class="c rph">${ph ? `<img data-photo="${esc(ph.id)}" alt="">` : ''}</td>`).join('')}</tr>
      <tr>${row.map(ph => `<td class="c">${ph ? esc(photoCap(ph)) : ''}</td>`).join('')}</tr>`).join('')}
    </table>
  </div>`).join('');
  return page1 + pages2;
}
async function finalReportData(p) {
  const d = finalReportBase(p);
  const photos = [];
  for (const ph of d.photos) {
    try {
      const src = await getPhoto(ph.id);
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
      photos.push({ ...ph, src, w: im.naturalWidth, h: im.naturalHeight });
    } catch (e) { }
  }
  d.photos = photos;
  d.photoPages = finalPhotoPages(photos).map(rows => rows.map(row => ({ label: rowLabel(row), items: row })));
  return d;
}

async function doHwpx(kind) {
  if (!window.htmlToHwpx) { toast('한글 파일 기능을 불러오지 못했어요. 새로고침해 주세요.'); return; }
  const p = P();
  if (kind === 'records' || kind === 'report') {
    toast('한글 파일을 만드는 중…', 30000);
    const blob = kind === 'records' ? reportFormHwpx(await reportFormData(p)) : finalReportHwpx(await finalReportData(p));
    const what = kind === 'records' ? '차시별 활동기록' : '봉사활동 보고서';
    const fname = `${what}_${(p.plan.name || S.code).replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 40)}.hwpx`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = fname;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    toast(`${fname} 파일을 내려받았어요. 한글에서 열어 고칠 수 있어요.`);
    return;
  }
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:-10000px;top:0;width:180mm';
  box.innerHTML = printPlan(p);
  document.body.appendChild(box);
  try {
    const imgs = [...box.querySelectorAll('img[data-photo]')];
    if (imgs.length) toast('사진을 불러오는 중…', 30000);
    await Promise.all(imgs.map(async img => { try { img.src = await getPhoto(img.dataset.photo); } catch (e) { img.remove(); } }));
    await Promise.all(imgs.map(img => img.complete ? 0 : new Promise(r => { img.onload = img.onerror = r; })));
    const what = kind === 'plan' ? '봉사활동 계획서' : '봉사활동 보고서';
    const blob = htmlToHwpx(box, `${what} - ${p.plan.name || S.code}`);
    const fname = `${what}_${(p.plan.name || S.code).replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 40)}.hwpx`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = fname;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    toast(`${fname} 파일을 내려받았어요. 한글에서 열어 고칠 수 있어요.`);
  } finally { box.remove(); }
}

/* 차시 수를 고르면 칸을 늘리거나 줄인다. 내용이 있는 칸을 지울 때는 묻는다. */
async function setSessionCount(n) {
  const pl = P().plan, ss = pl.sessions;
  if (n > ss.length) {
    while (ss.length < n) ss.push({ id: uid(), date: '', dateEnd: '', area: '', content: '', org: '(학교)' + SCHOOL, place: '교내', hours: '' });
  } else if (n < ss.length) {
    const cut = ss.slice(n);
    const filled = cut.filter(x => x.date || x.area || String(x.content || '').trim() || x.hours);
    if (filled.length && !(await ask('차시 줄이기', `${n + 1}차시부터 ${ss.length}차시까지 지워집니다. 그중 ${filled.length}개 차시에 적은 내용이 있어요. 지울까요?`, '지우기', 'bad'))) { rerenderTab(); return; }
    ss.splice(n);
  }
  markDirty(); rerenderTab();
}

/* =================== 동작 =================== */
async function busy(btn, fn) {
  if (btn) btn.disabled = true;
  try { await fn(); } catch (e) { alertBox('잠깐만요', esc(e.message)); } finally { if (btn && btn.isConnected) btn.disabled = false; }
}
async function enterProject(code, pin, project) {
  S.code = code; S.pin = pin; S.project = project; S.teacherView = false; S.view = 'project'; S.dirty = false; S.savedAt = null; S.photos = {};
  if (!S.tab || !TABS.some(t => t[0] === S.tab)) S.tab = 'plan';
  localStorage.setItem('pv-code', code);
  sessionStorage.setItem('pv-pin', JSON.stringify({ code, pin }));
  const fixed = fillSessionDefaults(project);
  render(); window.scrollTo(0, 0);
  if (fixed) markDirty();
}

/* 예전에 만든 차시의 빈 주관기관·장소를 기본값으로 채움(계획서를 고칠 수 있을 때만) */
function fillSessionDefaults(p) {
  if (!p || !PLAN_EDIT.includes(p.status) || IS_TEACHER) return false;
  let changed = false;
  (p.plan.sessions || []).forEach(x => {
    const o = String(x.org || '').trim();
    if (!o || o === '(학교)' || o === SCHOOL) { x.org = '(학교)' + SCHOOL; changed = true; }
    if (!String(x.place || '').trim()) { x.place = '교내'; changed = true; }
  });
  return changed;
}

async function onClick(e) {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'INPUT') return;
  const a = el.dataset.act, p = P();
  switch (a) {
    case 'go': S.view = el.dataset.v; if (S.view !== 'find') S.found = null; render(); break;
    case 'closeModal': closeModal(); break;
    case 'showConsent': modal(`<h3>개인정보 수집·이용 동의서</h3>${consentText()}<div class="acts"><button class="pri" data-act="closeModal">닫기</button></div>`); break;
    case 'mcHome': S.mc = null; S.view = 'home'; render(); break;
    case 'findCode': return busy(el, async () => {
      const sid = $('#fsid').value.trim(), name = $('#fname').value.trim(), pin = $('#fpin').value.trim();
      S.found = null;
      const r = await api('findCode', { sid, name, pin });
      S.found = r.found; render();
      $('#fsid').value = sid; $('#fname').value = name;
    });
    case 'useCode': localStorage.setItem('pv-code', el.dataset.code); S.found = null; S.view = 'open'; render(); break;
    case 'mcheck': return busy(el, async () => {
      const code = $('#mcode').value.trim().toUpperCase(), sid = $('#msid').value.trim(), name = $('#mname').value.trim();
      if (!code || !sid || !name) throw new Error('코드, 학번, 이름을 모두 적어 주세요.');
      S.mc = { code, sid, name };
      const r = await api('consentInfo', { code, sid, name });
      S.mc.info = r.info; render(); window.scrollTo(0, 0);
    });
    case 'mconsent': return busy(el, async () => {
      if (!$('#magree').checked) throw new Error('계획서와 동의서를 읽고 동의에 체크해 주세요.');
      const r = await api('consent', { code: S.mc.code, sid: S.mc.sid, name: S.mc.name });
      S.mc.info = r.info; render(); window.scrollTo(0, 0);
      toast(r.info.status === 'plan_consent' ? '동의했어요. 다른 팀원의 동의를 기다리고 있어요.' : '동의했어요. 팀원 모두 동의해서 선생님께 승인 요청이 올라갔어요.', 5000);
    });
    case 'create': return busy(el, async () => {
      const type = (document.querySelector('input[name=ntype]:checked') || {}).value;
      const sid = $('#nsid').value.trim(), name = $('#nname').value.trim(), pin = $('#npin').value.trim();
      if (!sid || !name) throw new Error('대표 학생의 학번과 이름을 적어 주세요.');
      if (!/^\d{4,6}$/.test(pin)) throw new Error('PIN은 숫자 4~6자리로 정해 주세요.');
      if (pin !== $('#npin2').value.trim()) throw new Error('PIN 두 개가 서로 다릅니다.');
      const r = await api('create', { pin, project: blankProject(type, { sid, name }) });
      S.code = r.code; S.pin = pin; S.project = r.project; S.tab = 'plan';
      localStorage.setItem('pv-code', r.code);
      sessionStorage.setItem('pv-pin', JSON.stringify({ code: r.code, pin }));
      S.view = 'created'; render();
    });
    case 'enter': enterProject(S.code, S.pin, S.project); break;
    case 'open': return busy(el, async () => {
      const code = $('#ocode').value.trim().toUpperCase(), pin = $('#opin').value.trim();
      if (!code || !pin) throw new Error('코드와 PIN을 모두 적어 주세요.');
      const r = await api('load', { code, pin });
      S.tab = 'plan';
      if (RUN_EDIT.includes(r.project.status) || r.project.status === 'report_submitted' || r.project.status === 'done') S.tab = 'records';
      enterProject(r.code, pin, r.project);
    });
    case 'exit':
      if (!(await saveNow())) { if (!(await ask('저장되지 않았어요', '마지막 수정이 저장되지 않았습니다. 그래도 나갈까요?', '나가기', 'bad'))) return; }
      sessionStorage.removeItem('pv-pin'); S.project = null; S.pin = ''; S.dirty = false; S.view = 'home'; render(); break;
    case 'tab': S.tab = el.dataset.tab; render(); break;
    case 'tabFromModal': closeModal(); S.tab = el.dataset.tab; render(); break;
    case 'addSession': p.plan.sessions.push({ id: uid(), date: '', dateEnd: '', area: '', content: '', org: '(학교)' + SCHOOL, place: '교내', hours: '' }); markDirty(); rerenderTab(); break;
    case 'delSession': p.plan.sessions.splice(+el.dataset.i, 1); markDirty(); rerenderTab(); break;
    case 'addMember': p.members.push({ id: uid(), role: el.dataset.role, name: el.dataset.role === '지도교사' ? (p.plan.teacher || '') : '', sid: '', org: SCHOOL, consent: false, leader: false }); markDirty(); rerenderTab(); break;
    case 'delMember': {
      const m = p.members[+el.dataset.i];
      if (!(await ask('참여자 삭제', `${esc(m.name || '이 참여자')}를 명단에서 뺄까요?`, '빼기', 'bad'))) return;
      p.members.splice(+el.dataset.i, 1);
      if (!students(p).some(x => x.leader) && students(p)[0]) students(p)[0].leader = true;
      markDirty(); rerenderTab(); break;
    }
    case 'addRecord': {
      const r = { id: uid(), sessionId: '', date: today(), dateEnd: '', start: '', end: '', hours: '', place: ((p.plan.sessions || [])[0] || {}).place || '교내', content: '', attendees: students(p).map(m => m.id), evals: {}, photos: [] };
      p.records.push(r); S.openRec.add(r.id); markDirty(); rerenderTab(); break;
    }
    case 'recSession': {
      const x = (p.plan.sessions || []).find(s => s.id === el.dataset.sid); if (!x) break;
      if ((p.records || []).some(r => r.sessionId === x.id)) break;
      const r = { id: uid(), sessionId: x.id, date: x.date || today(), dateEnd: '', start: '', end: '', hours: x.hours || '', place: x.place || '교내', content: x.content || '', attendees: students(p).map(m => m.id), evals: {}, photos: [] };
      p.records.push(r); S.openRec.add(r.id); markDirty(); rerenderTab();
      setTimeout(() => { const d = app.querySelector(`details[data-rid="${r.id}"]`); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
      break;
    }
    case 'openRec': {
      S.openRec.add(el.dataset.rid); rerenderTab();
      setTimeout(() => { const d = app.querySelector(`details[data-rid="${el.dataset.rid}"]`); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, 50);
      break;
    }
    case 'delRecord': {
      const r = p.records[+el.dataset.i];
      if (!(await ask('활동 기록 삭제', `${esc(md(r.date) || '이')} 기록을 지울까요? 올린 사진과 파일도 기록에서 빠집니다.`, '지우기', 'bad'))) return;
      p.records.splice(+el.dataset.i, 1); markDirty(); rerenderTab(); break;
    }
    case 'delFile': {
      const r = p.records[+el.dataset.i];
      const fl = (r.files || [])[+el.dataset.k];
      if (!fl || !(await ask('첨부 파일 빼기', `${esc(fl.name)} 파일을 이 기록에서 뺄까요?`, '빼기', 'bad'))) return;
      r.files.splice(+el.dataset.k, 1);
      S.openRec.add(r.id); markDirty(); rerenderTab(); break;
    }
    case 'getFile': return busy(el, async () => {
      const r = p.records[+el.dataset.i];
      await downloadFile(r.files[+el.dataset.k]);
    });
    case 'getPhoto': return busy(el, async () => {
      const r = p.records[+el.dataset.i], k = +el.dataset.k, ph = r.photos[k];
      const url = await getPhoto(ph.id);
      const base = `${(r.date || '').replace(/-/g, '')}_사진${k + 1}${ph.caption ? '_' + ph.caption : ''}`.replace(/[\\/:*?"<>|\n]/g, '_').slice(0, 80);
      const a = document.createElement('a'); a.href = url; a.download = base + '.jpg'; document.body.appendChild(a); a.click(); a.remove();
    });
    case 'delPhoto': {
      const r = p.records[+el.dataset.i];
      const ph = r.photos.splice(+el.dataset.k, 1)[0];
      if (ph && p.report && p.report.photoStage) delete p.report.photoStage[ph.id];
      S.openRec.add(r.id); markDirty(); rerenderTab(); break;
    }
    case 'submit': return busy(el, async () => {
      const stage = el.dataset.stage;
      if (!(await saveNow())) throw new Error('먼저 저장이 되어야 제출할 수 있어요. 잠시 후 다시 눌러 주세요.');
      const { e: errs, w } = stage === 'plan' ? checkPlan(p) : checkReport(p);
      const what = stage === 'plan' ? '계획서' : '결과 보고서';
      if (errs.length) { modal(`<h3>${what}를 제출하기 전에 채워 주세요 (${errs.length}개)</h3>${issueList(errs)}${w.length ? `<p class="muted">확인해 볼 것</p>${issueList(w)}` : ''}<div class="acts"><button class="pri" data-act="closeModal">확인</button></div>`); return; }
      const warn = w.length ? `<p>확인해 볼 것이 있어요.</p>${issueList(w)}` : '';
      let ok;
      if (stage === 'plan') {
        const lead = students(p).find(m => m.leader) || students(p)[0] || {};
        ok = await ask(solo(p) ? '계획서 제출' : '팀원 동의 받기', `${warn}
          <p><b>대표 ${esc(lead.name || '')}</b>의 개인정보 수집·이용 동의를 받습니다.</p>
          <div style="max-height:40vh;overflow:auto">${consentText()}</div>
          <label class="chk" style="font-weight:600;margin-top:8px"><input type="checkbox" id="lagree"> <span class="nw">위 동의서에 동의합니다. (필수)</span></label>
          <p class="muted">${solo(p) ? '동의하면 바로 선생님께 승인 요청이 올라가요.' : '이제부터 계획서와 명단을 고칠 수 없고, 팀원이 각자 동의하면 선생님께 승인 요청이 자동으로 올라가요.'}</p>`,
          solo(p) ? '동의하고 제출' : '동의하고 팀원 동의 받기', 'pri', () => {
            if ($('#lagree').checked) return true;
            const l = $('#lagree').closest('label'); l.style.color = 'var(--bad)'; l.scrollIntoView({ block: 'nearest' }); return false;
          });
      } else {
        ok = await ask(`${what} 제출`, `${warn}<p>제출하면 선생님이 검토하는 동안 활동 기록과 보고서를 고칠 수 없어요. 제출할까요?</p>`, '제출하기');
      }
      if (!ok) return;
      const r = await sapi('submit', { stage });
      S.project = r.project; render();
      toast(stage === 'report' ? '결과 보고서를 제출했어요.' : r.project.status === 'plan_consent' ? `팀원에게 코드 ${S.code}로 [팀원 동의하기]를 하라고 알려 주세요.` : '선생님께 계획서 승인 요청을 보냈어요.', 6000);
    });
    case 'unsubmit': return busy(el, async () => {
      if (!(await ask('제출 취소', p.status === 'plan_consent' || p.status === 'plan_submitted' ? '제출을 취소하고 다시 고칠까요? <b>지금까지 받은 개인정보 동의는 모두 초기화</b>되어, 고친 뒤 다시 동의를 받아야 합니다.' : '제출을 취소하고 다시 고칠까요? 고친 뒤 다시 제출해야 합니다.', '제출 취소'))) return;
      const r = await sapi('unsubmit'); S.project = r.project; render();
    });
    case 'print': return busy(el, () => doPrint(el.dataset.kind));
    case 'hwpx': return busy(el, () => doHwpx(el.dataset.kind));
    case 'reloadProject': return busy(el, async () => {
      if (!(await saveNow())) return;
      const r = await sapi('load'); S.project = r.project; S.dirty = false; render();
      toast(r.project.status === 'plan_consent' ? '아직 동의하지 않은 팀원이 있어요.' : '팀원 모두 동의해서 승인 요청이 올라갔어요.');
    });
    case 'conflictReload': return busy(el, async () => {
      closeModal(); const r = await sapi('load'); S.project = r.project; S.dirty = false; render(); toast('최신 내용을 불러왔어요.');
    });
    case 'conflictForce': closeModal(); S.dirty = true; saveNow(true); break;

    /* 선생님 */
    case 'tlogin': return busy(el, async () => {
      S.tpw = $('#tpw').value; const r = await tapi('tList');
      sessionStorage.setItem('pv-tpw', S.tpw); S.list = r.list; S.view = 'tlist'; render();
    });
    case 'tlogout': sessionStorage.removeItem('pv-tpw'); S.tpw = ''; S.list = []; S.view = 'tlogin'; render(); break;
    case 'trefresh': return busy(el, async () => { S.list = (await tapi('tList')).list; render(); toast('새로 불러왔어요.'); });
    case 'tstep': stepDetail(p, +el.dataset.i); break;
    case 'tstepgo': closeModal(); S.tab = el.dataset.tab; render(); break;
    case 'tfilter': S.filter = el.dataset.f; render(); break;
    case 'topen': return busy(null, async () => {
      const r = await tapi('tLoad', { code: el.dataset.code });
      S.code = r.code; S.project = r.project; S.teacherView = true; S.photos = {}; S.view = 'project';
      const st = r.project.status;
      S.tab = ['draft', 'plan_returned', 'plan_consent', 'plan_submitted'].includes(st) ? 'plan' : st === 'plan_approved' ? 'records' : 'report';
      render(); window.scrollTo(0, 0);
    });
    case 'tback': return busy(el, async () => { S.list = (await tapi('tList')).list; S.project = null; S.teacherView = false; S.view = 'tlist'; render(); });
    case 'treview': return busy(el, async () => {
      const stage = el.dataset.stage, d = el.dataset.d, comment = ($('#tcomment') || {}).value || '';
      if (d === 'return' && !comment.trim()) throw new Error('보완 요청에는 고칠 점을 적어 주세요.');
      const label = d === 'approve' ? (stage === 'plan' ? '계획서를 승인' : '실적을 인정') : '보완을 요청';
      if (!(await ask('확인', `이 프로젝트의 ${label}할까요?`, d === 'approve' ? '네' : '보완 요청', d === 'approve' ? 'ok' : 'bad'))) return;
      const r = await tapi('tReview', { code: S.code, stage, decision: d, comment });
      S.project = r.project; render(); toast('처리했어요.');
    });
    case 'tfeedback': return busy(el, async () => {
      const r = await tapi('tFeedback', { code: S.code, text: $('#tfb').value }); S.project = r.project; toast('피드백을 저장했어요.');
    });
    case 'tresetpin': {
      const ov = modal(`<h3>학생 PIN 재설정</h3><p>학생이 PIN을 잊었을 때 새 PIN을 정해 주세요(숫자 4~6자리).</p>
        <input id="newpin" inputmode="numeric" maxlength="6"><div class="acts"><button data-act="closeModal">취소</button><button class="pri" id="pinok">바꾸기</button></div>`);
      $('#newpin', ov).focus();
      $('#pinok', ov).addEventListener('click', () => busy($('#pinok', ov), async () => {
        await tapi('tResetPin', { code: S.code, newPin: $('#newpin', ov).value.trim() }); closeModal(); toast('PIN을 바꿨어요. 학생에게 알려 주세요.');
      }));
      break;
    }
  }
}
app.addEventListener('click', onClick);

app.addEventListener('toggle', e => {
  const d = e.target; if (!d.matches || !d.matches('details.rec')) return;
  if (d.open) S.openRec.add(d.dataset.rid); else S.openRec.delete(d.dataset.rid);
}, true);

app.addEventListener('input', e => {
  const el = e.target, p = P();
  if (el.id === 'tsearch') { S.search = el.value; const pos = el.selectionStart; render(); const n = $('#tsearch'); n.focus(); n.setSelectionRange(pos, pos); return; }
  if (!p) return;
  if (el.dataset.act === 'sessCount') { setSessionCount(+el.value); return; }
  if (el.dataset.act === 'leader') { students(p).forEach(m => m.leader = false); p.members[+el.dataset.i].leader = true; markDirty(); return; }
  if (el.dataset.act === 'att') {
    const r = p.records[+el.dataset.i]; const set = new Set(r.attendees || []);
    el.checked ? set.add(el.dataset.mid) : set.delete(el.dataset.mid);
    r.attendees = [...set]; markDirty(); const c = $('#hourChips'); if (c) c.innerHTML = hoursChips(p); return;
  }
  const path = el.dataset.b; if (!path) return;
  let v = el.type === 'checkbox' ? el.checked : el.value;
  if (el.dataset.num !== undefined) v = el.value === '' ? '' : +el.value;
  setPath(p, path, v);
  let m;
  if ((m = path.match(/^records\.(\d+)\.(start|end)$/))) {
    const r = p.records[+m[1]], h = hoursBetween(r.start, r.end);
    if (h !== '') { r.hours = h; const hi = app.querySelector(`[data-b="records.${m[1]}.hours"]`); if (hi) { hi.value = h; hi.classList.toggle('bad', h > 8); } }
  }
  if (/\.hours$/.test(path)) el.classList.toggle('bad', +el.value > 8);
  if (/^plan\.sessions\.\d+\.hours$/.test(path)) { const t = $('#planTotal'); if (t) t.textContent = `총 ${p.plan.sessions.length}차시 · ${coreRound(p.plan.sessions.reduce((s, x) => s + (+x.hours || 0), 0))}시간`; }
  if (path === 'plan.startDate' || path === 'plan.endDate' || /^plan\.sessions\.\d+\.hours$/.test(path)) { const d = $('#planDays'); if (d) d.textContent = periodText(p.plan); }
  if (path === 'plan.name') $('#ptitle').textContent = v || '프로젝트명을 정해 주세요';
  if (path === 'report.neis') { const c = $('#neisCnt'); c.textContent = `${v.length}/50자`; c.classList.toggle('over', v.length > 50); $('#neisWarn').innerHTML = neisWarn(v); }
  if (/^records\.\d+\.hours$/.test(path)) { const c = $('#hourChips'); if (c) c.innerHTML = hoursChips(p); }
  markDirty();
  if (path === 'type' || /^members\.\d+\.role$/.test(path)) rerenderTab();
});

app.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.act === 'upload' && el.files.length) { const files = [...el.files]; el.value = ''; uploadFiles(+el.dataset.i, files); }
  if (el.dataset.act === 'uploadAny' && el.files.length) { const files = [...el.files]; el.value = ''; uploadAnyFiles(+el.dataset.i, files); }
});

app.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  const btn = { opin: 'open', ocode: 'open', tpw: 'tlogin', npin2: 'create' }[e.target.id];
  if (btn) app.querySelector(`[data-act="${btn}"]`).click();
});

/* =================== 시작 =================== */
(async function start() {
  if (!API) {
    const bar = $('#demoBar'); bar.hidden = false;
    bar.innerHTML = '체험 모드: 서버 주소가 없어 <b>이 브라우저에만</b> 저장됩니다.' + (IS_TEACHER ? ' 선생님 비밀번호는 <b>demo</b>' : '');
  }
  if (IS_TEACHER) {
    // 선생님 페이지: 이 창에서 로그인했으면 새로고침해도 목록으로 바로
    if (S.tpw) {
      try { S.list = (await tapi('tList')).list; S.view = 'tlist'; return render(); }
      catch (e) { sessionStorage.removeItem('pv-tpw'); S.tpw = ''; }
    }
    S.view = 'tlogin'; return render();
  }
  const saved = JSON.parse(sessionStorage.getItem('pv-pin') || 'null');
  if (saved) {
    try { const r = await api('load', saved); S.tab = sessionStorage.getItem('pv-tab') || 'plan'; return enterProject(r.code, saved.pin, r.project); }
    catch (e) { sessionStorage.removeItem('pv-pin'); }
  }
  render();
})();
window.addEventListener('pagehide', () => { if (S.view === 'project' && !S.teacherView) sessionStorage.setItem('pv-tab', S.tab); });
