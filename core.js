/*
 * 프로젝트형 봉사활동 제출함 — 공통 규칙
 * 이 파일은 화면(app.js)과 구글 Apps Script 서버 양쪽에서 똑같이 씁니다.
 * 고친 뒤에는 apps-script/build.ps1로 Code.gs를 다시 만들어 Apps Script에 붙여 넣고 새 버전으로 배포하세요.
 */

var PLAN_EDIT = ['draft', 'plan_returned'];            // 계획서·명단을 고칠 수 있는 상태
var RUN_EDIT = ['plan_approved', 'report_returned'];    // 활동 기록·평가·보고서를 고칠 수 있는 상태

var STATUS_LABEL = {
  draft: '계획서 작성 중',
  plan_consent: '팀원 동의 대기',
  plan_submitted: '계획서 제출(검토 중)',
  plan_returned: '계획서 보완 요청',
  plan_approved: '계획 승인(활동 중)',
  report_submitted: '보고서 제출(검토 중)',
  report_returned: '보고서 보완 요청',
  done: '완료(실적 인정)'
};

function coreNow() { return new Date().toISOString(); }

function coreLog(d, who, what) {
  d.history = d.history || [];
  d.history.push({ at: coreNow(), who: who, what: what });
}

/* 학생이 저장할 때: 지금 상태에서 고칠 수 있는 부분만 받아들인다. 선생님이 쓴 칸은 그대로 둔다.
   editedAt은 학생 저장 때만 바뀐다. 다른 팀원이 먼저 저장했으면 CONFLICT(선생님 검토·피드백은 충돌 아님). */
function coreSave(old, nw, force) {
  if (!force && (nw.editedAt || null) !== (old.editedAt || null)) {
    throw new Error('CONFLICT');
  }
  var d = JSON.parse(JSON.stringify(old));
  if (PLAN_EDIT.indexOf(old.status) >= 0) {
    ['type', 'discovery', 'plan', 'members'].forEach(function (k) { if (nw[k] !== undefined) d[k] = nw[k]; });
  }
  if (RUN_EDIT.indexOf(old.status) >= 0) {
    ['records', 'evaluation', 'report'].forEach(function (k) { if (nw[k] !== undefined) d[k] = nw[k]; });
  }
  d.editedAt = coreNow();
  return d;
}

function coreStudents(d) { return (d.members || []).filter(function (m) { return m.role === '학생'; }); }

function coreResetConsent(d) {
  coreStudents(d).forEach(function (m) { m.consent = false; m.consentAt = ''; });
}

/* 학생 전원이 동의했으면 선생님께 승인 요청(계획서 제출)으로 넘긴다 */
function coreCheckAllConsent(d) {
  var st = coreStudents(d);
  if (d.status === 'plan_consent' && st.length && st.every(function (m) { return m.consent; })) {
    d.status = 'plan_submitted';
    d.review = d.review || {};
    d.review.plan = d.review.plan || {};
    d.review.plan.submittedAt = coreNow();
    coreLog(d, '학생', '팀원 전원 동의 → 계획서 승인 요청');
  }
  return d;
}

/* 계획서: 대표가 [팀원 동의 받기]를 누르면 동의를 새로 받기 시작(대표 동의는 이때 함께) */
function coreSubmit(d, stage) {
  d.review = d.review || {};
  if (stage === 'plan') {
    if (PLAN_EDIT.indexOf(d.status) < 0) throw new Error('지금은 계획서를 제출할 수 없는 상태입니다.');
    if (!d.plan || !d.plan.name) throw new Error('프로젝트명을 먼저 적어 주세요.');
    var st = coreStudents(d);
    var lead = st.filter(function (m) { return m.leader; })[0] || st[0];
    if (!lead) throw new Error('학생 참여자가 없습니다.');
    coreResetConsent(d);
    lead.consent = true;
    lead.consentAt = coreNow();
    d.status = 'plan_consent';
    d.review.plan = { consentRequestedAt: coreNow() };
    coreLog(d, '학생', '계획서 완성, 팀원 동의 요청 (대표 ' + (lead.name || '') + ' 동의)');
    coreCheckAllConsent(d);
  } else if (stage === 'report') {
    if (RUN_EDIT.indexOf(d.status) < 0) throw new Error('지금은 보고서를 제출할 수 없는 상태입니다.');
    if (!d.records || !d.records.length) throw new Error('활동 기록이 하나도 없습니다.');
    d.status = 'report_submitted';
    d.review.report = { submittedAt: coreNow() };
    coreLog(d, '학생', '결과 보고서 제출');
  } else throw new Error('잘못된 제출 단계입니다.');
  return d;
}

function coreUnsubmit(d) {
  if (d.status === 'plan_consent' || d.status === 'plan_submitted') {
    d.status = 'draft'; coreResetConsent(d);
    coreLog(d, '학생', '계획서 제출 취소(받은 동의 초기화)');
  }
  else if (d.status === 'report_submitted') { d.status = 'plan_approved'; coreLog(d, '학생', '보고서 제출 취소'); }
  else throw new Error('선생님이 이미 검토했거나 제출한 것이 없어 취소할 수 없습니다.');
  return d;
}

function coreReview(d, stage, decision, comment) {
  d.review = d.review || {};
  var prev = d.review[stage] || {};
  if (stage === 'plan') {
    if (['plan_submitted', 'plan_approved'].indexOf(d.status) < 0) throw new Error('검토할 계획서가 없습니다.');
    if (decision === 'approve' && d.status !== 'plan_submitted') throw new Error('이미 승인된 계획서입니다.');
    d.status = decision === 'approve' ? 'plan_approved' : 'plan_returned';
  } else if (stage === 'report') {
    if (['report_submitted', 'done'].indexOf(d.status) < 0) throw new Error('검토할 보고서가 없습니다.');
    if (decision === 'approve' && d.status !== 'report_submitted') throw new Error('이미 인정된 보고서입니다.');
    d.status = decision === 'approve' ? 'done' : 'report_returned';
  } else throw new Error('잘못된 검토 단계입니다.');
  d.review[stage] = { submittedAt: prev.submittedAt || '', decision: decision, comment: comment || '', at: coreNow() };
  coreLog(d, '교사', (stage === 'plan' ? '계획서 ' : '보고서 ') + (decision === 'approve' ? (stage === 'plan' ? '승인' : '실적 인정') : '보완 요청'));
  return d;
}

/* 팀원 본인 확인: 명단의 학생 중 학번·이름이 같은 사람 */
function coreFindMember(d, sid, name) {
  var n = function (s) { return String(s || '').replace(/\s/g, ''); };
  sid = n(sid); name = n(name);
  if (!sid || !name) throw new Error('학번과 이름을 모두 적어 주세요.');
  var m = coreStudents(d).filter(function (x) { return n(x.sid) === sid && n(x.name) === name; })[0];
  if (!m) throw new Error('이 프로젝트의 참여자 명단에서 그 학번·이름을 찾을 수 없습니다. 대표 학생에게 명단을 확인해 달라고 하세요.');
  return m;
}

/* 팀원 동의 화면에 보여 줄 계획서 요약(PIN 없이 보이므로 필요한 것만) */
function coreConsentInfo(d, sid, name) {
  var me = coreFindMember(d, sid, name);
  var pl = d.plan || {};
  return {
    status: d.status, me: { name: me.name, sid: me.sid, consent: !!me.consent, consentAt: me.consentAt || '' },
    type: d.type, topic: pl.topic || '', name: pl.name || '', motive: pl.motive || '', startDate: pl.startDate || '', endDate: pl.endDate || '',
    place: pl.place || '', target: pl.target || '', activities: pl.activities || '', teacher: pl.teacher || '',
    sessions: (pl.sessions || []).map(function (s) { return { date: s.date, dateEnd: s.dateEnd, content: s.content, place: s.place, hours: s.hours }; }),
    students: coreStudents(d).map(function (m) { return { name: m.name, leader: !!m.leader, consent: !!m.consent }; })
  };
}

function coreConsent(d, sid, name) {
  var me = coreFindMember(d, sid, name);
  if (d.status !== 'plan_consent') {
    if (me.consent) return d;
    throw new Error('지금은 동의를 받는 단계가 아닙니다. 대표 학생이 계획서를 완성해 [팀원 동의 받기]를 눌러야 합니다.');
  }
  if (!me.consent) {
    me.consent = true;
    me.consentAt = coreNow();
    coreLog(d, '학생', (me.name || '') + ' 개인정보 수집·이용 동의');
  }
  return coreCheckAllConsent(d);
}

function coreRound(n) { return Math.round((+n || 0) * 10) / 10; }

/* 학생별 참여 횟수·시간 (활동 기록의 참여자 체크 기준) */
function coreStudentHours(p) {
  var recs = p.records || [];
  return (p.members || []).filter(function (m) { return m.role === '학생'; }).map(function (m) {
    var mine = recs.filter(function (r) { return (r.attendees || []).indexOf(m.id) >= 0; });
    var dates = mine.map(function (r) { return r.date; }).filter(Boolean).sort();
    var h = mine.reduce(function (s, r) { return s + (+r.hours || 0); }, 0);
    return { id: m.id, name: m.name || '', sid: m.sid || '', count: mine.length, hours: coreRound(h), start: dates[0] || '', end: dates[dates.length - 1] || '' };
  });
}

/* 목록·시트에 보여 줄 요약 */
function coreSummary(p) {
  var members = p.members || [];
  var students = members.filter(function (m) { return m.role === '학생'; });
  var lead = students.filter(function (m) { return m.leader; })[0] || students[0] || {};
  var plan = p.plan || {};
  var planHours = (plan.sessions || []).reduce(function (s, x) { return s + (+x.hours || 0); }, 0);
  var recs = p.records || [];
  var recHours = recs.reduce(function (s, x) { return s + (+x.hours || 0); }, 0);
  return {
    name: plan.name || '', type: p.type || '', status: p.status,
    leadSid: lead.sid || '', leadName: lead.name || '',
    students: students.map(function (m) { return (m.sid ? m.sid + ' ' : '') + (m.name || ''); }).join(', '),
    studentCount: students.length,
    teacher: plan.teacher || ((p.members || []).filter(function (m) { return m.role === '지도교사' && m.name; }).map(function (m) { return m.name; }).join(', ')),
    planHours: coreRound(planHours), recHours: coreRound(recHours), recCount: recs.length,
    updatedAt: p.updatedAt || '', createdAt: p.createdAt || ''
  };
}

/* 나이스 입력용: 학생 한 명당 한 줄 */
function coreExportRows(code, p) {
  var s = coreSummary(p);
  return coreStudentHours(p).map(function (h) {
    return {
      code: code, status: STATUS_LABEL[p.status] || p.status, project: s.name,
      sid: h.sid, name: h.name, count: h.count, hours: h.hours, start: h.start, end: h.end,
      org: '(학교)', neis: (p.report && p.report.neis) || ''
    };
  });
}
