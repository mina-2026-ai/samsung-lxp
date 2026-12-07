/* =========================================================
   과정 승인 - 훈련생 적합성 자동 판정 엔진
   (훈련생 선발 서류전형 40점 + 면접전형 60점 = 100점)
   ========================================================= */

/* ---------------------------------------------------------
   1. 기준 데이터 (타임리프/API로 교체 가능)
   --------------------------------------------------------- */

/* 직종 분류 코드 - 과정과 훈련생 경력·자격증을 대조하는 기준 축 */
const JOB_CATEGORIES = [
    { code: 'sw-dev',           name: '소프트웨어 개발' },
    { code: 'ai-data',          name: 'AI/데이터' },
    { code: 'web-design',       name: '웹/퍼블리싱·디자인' },
    { code: 'network-security', name: '네트워크/보안' },
    { code: 'office-biz',       name: '사무/경영' },
    { code: 'etc',              name: '기타' }
];

/* 과정 마스터 - 과정별 요구 전공/직종을 정의해 자동 매칭에 사용 */
const COURSES = [
    {
        id: 'python',
        name: 'Python 기초 프로그래밍',
        period: '2025-11-01 ~ 2026-02-28',
        jobCategoryName: '신규 K-디지털 트레이닝과정',
        jobCode: 'sw-dev',
        relatedJobCodes: ['ai-data', 'web-design'],
        sameMajors: ['컴퓨터공학', '컴퓨터과학', '소프트웨어공학', '소프트웨어학'],
        relatedMajors: ['정보통신공학', '전자공학', '산업공학', '통계학', '수학', '정보보호학', '멀티미디어공학']
    },
    {
        id: 'java',
        name: 'Java 심화 프로그래밍',
        period: '2025-12-01 ~ 2026-03-01',
        jobCategoryName: '신규 K-디지털 트레이닝과정',
        jobCode: 'sw-dev',
        relatedJobCodes: ['network-security', 'ai-data'],
        sameMajors: ['컴퓨터공학', '소프트웨어공학', '컴퓨터정보과'],
        relatedMajors: ['정보통신공학', '전자공학', '정보보호학', '산업공학']
    },
    {
        id: 'web',
        name: '웹 개발 입문',
        period: '2025-10-01 ~ 2026-01-15',
        jobCategoryName: '웹 개발자 양성과정',
        jobCode: 'web-design',
        relatedJobCodes: ['sw-dev'],
        sameMajors: ['시각디자인', '웹디자인', '멀티미디어학', '디지털콘텐츠학'],
        relatedMajors: ['컴퓨터공학', '소프트웨어공학', '산업디자인', '광고홍보학']
    },
    {
        id: 'data',
        name: 'Python 데이터분석',
        period: '2026-01-05 ~ 2026-04-30',
        jobCategoryName: 'AI 개발자 양성과정',
        jobCode: 'ai-data',
        relatedJobCodes: ['sw-dev'],
        sameMajors: ['데이터사이언스', '통계학', '빅데이터학'],
        relatedMajors: ['컴퓨터공학', '수학', '산업공학', '경영학', '경제학']
    }
];

/* 학력 배점 - 석사이상 10 / 초대졸이상 9 / 고졸이하 8 */
const EDUCATION_SCORE = {
    graduate_graduate:       { score: 10, label: '대학원 졸업',    tier: '석사이상' },
    graduate_enrolled:       { score: 9,  label: '대학원 재학',    tier: '초대졸이상' },
    university_graduate:     { score: 9,  label: '4년제 대학 졸업', tier: '초대졸이상' },
    junior_college_graduate: { score: 9,  label: '전문대 졸업',    tier: '초대졸이상' },
    university_enrolled:     { score: 8,  label: '4년제 대학 재학', tier: '고졸이하' },
    university_dropout:      { score: 8,  label: '4년제 대학 중퇴', tier: '고졸이하' },
    junior_college_enrolled: { score: 8,  label: '전문대 재학',    tier: '고졸이하' },
    highschool:              { score: 8,  label: '고등학교 졸업',  tier: '고졸이하' },
    highschool_dropout:      { score: 8,  label: '고등학교 중퇴',  tier: '고졸이하' }
};

/* 면접 평가 항목 - 각 15점, 상(15~13)/중(12~10)/하(9 이하) */
const INTERVIEW_ITEMS = [
    { key: 'will',       name: '훈련의욕 및 직종에 대한 이해도', desc: '교육과정에 대한 기초지식 파악' },
    { key: 'ability',    name: '훈련 수강능력 및 수료 가능성',   desc: '교육과정에 대한 수강목적 파악' },
    { key: 'aptitude',   name: '직종에 대한 적성 및 선호도',     desc: '교육과정에 대한 적성 파악' },
    { key: 'employment', name: '취업의지 및 취업 시급성',        desc: '취업에 대한 의지 및 진로 파악' }
];

/* 적합도 등급 구간 */
const FIT_GRADES = [
    { key: 'excellent', min: 90, label: '아주 적합', cls: 'fit-excellent', bar: 'bar-excellent', box: 'is-excellent' },
    { key: 'good',      min: 75, label: '적합',     cls: 'fit-good',      bar: 'bar-good',      box: 'is-good' },
    { key: 'low',       min: 60, label: '미적합',   cls: 'fit-low',       bar: 'bar-low',       box: 'is-low' },
    { key: 'unfit',     min: 0,  label: '부적합',   cls: 'fit-unfit',     bar: 'bar-unfit',     box: 'is-unfit' }
];

/* 처리 상태 */
const PROCESS_STATUS = {
    pending:  { label: '승인대기', cls: 'status-pending' },
    approved: { label: '승인',    cls: 'status-completed' },
    hold:     { label: '보류',    cls: 'status-in-progress' },
    rejected: { label: '반려',    cls: 'status-dropout' }
};

/* 반려 사유 (표준 사유 + 직접입력) */
const REJECT_REASONS = [
    '수강 횟수 초과 (3회차 초과)',
    '과정 적합도 기준 미달',
    '제출 서류 미비 / 확인 불가',
    '정원 초과',
    '중복 신청',
    '훈련생 본인 취소 요청'
];

/* ---------------------------------------------------------
   2. 판정 엔진
   --------------------------------------------------------- */

function getCourse(courseId) {
    return COURSES.find(c => c.id === courseId) || null;
}

function getJobName(code) {
    const job = JOB_CATEGORIES.find(j => j.code === code);
    return job ? job.name : '기타';
}

/* [서류 10점] 학력 */
function scoreEducation(education) {
    const info = EDUCATION_SCORE[education];
    if (!info) {
        return { score: 8, level: '고졸이하', basis: '학력 정보 미등록 - 최저 배점 적용', warn: true };
    }
    return { score: info.score, level: info.tier, basis: info.label };
}

/* [서류 10점] 전공 - 과정의 동일/관련 전공 목록과 자동 대조 */
function scoreMajor(major, course) {
    const value = (major || '').trim();
    if (!value) {
        return { score: 8, level: '다른', basis: '전공 정보 미등록 - 최저 배점 적용', warn: true };
    }
    const hit = list => list.some(m => value.includes(m) || m.includes(value));

    if (course && hit(course.sameMajors)) {
        return { score: 10, level: '동일', basis: `${value} (과정 요구 전공과 동일)` };
    }
    if (course && hit(course.relatedMajors)) {
        return { score: 9, level: '관련', basis: `${value} (과정 관련 전공)` };
    }
    return { score: 8, level: '다른', basis: `${value} (과정과 무관한 전공)` };
}

/* [서류 10점] 경력 및 자격증 - 등록 항목의 직종코드를 과정 직종과 대조, 최고점 채택 */
function scoreCareer(careers, course) {
    const list = careers || [];
    if (!list.length) {
        return { score: 8, level: '다른', basis: '등록된 경력·자격증 없음 - 최저 배점 적용', warn: true };
    }

    let best = { score: 8, level: '다른', item: null };
    list.forEach(item => {
        let score = 8;
        let level = '다른';
        if (course && item.jobCode === course.jobCode) {
            score = 10;
            level = '동일';
        } else if (course && course.relatedJobCodes.includes(item.jobCode)) {
            score = 9;
            level = '관련';
        }
        if (score > best.score) best = { score, level, item };
    });

    const target = best.item || list[0];
    const typeLabel = target.type === 'cert' ? '자격증' : '경력';
    const others = list.length > 1 ? ` 외 ${list.length - 1}건` : '';
    return {
        score: best.score,
        level: best.level,
        basis: `${typeLabel} · ${target.name} [${getJobName(target.jobCode)}]${others}`
    };
}

/* [서류 10점] 수강횟수 - 1회차 10 / 2회차 9 / 3회차 8 / 4회차 이상 0(선발 제외) */
function scoreEnrollCount(count) {
    const n = Number(count) || 1;
    if (n <= 1) return { score: 10, level: '1회차', basis: '최초 수강 신청' };
    if (n === 2) return { score: 9,  level: '2회차', basis: '2회차 수강 신청 (이전 수강 1회)' };
    if (n === 3) return { score: 8,  level: '3회차', basis: '3회차 수강 신청 (이전 수강 2회)' };
    return {
        score: 0,
        level: `${n}회차`,
        basis: `${n}회차 수강 신청 - 3회차 초과로 선발 제외 대상`,
        warn: true,
        disqualify: true
    };
}

/* 등급 판정 */
function gradeOf(percent) {
    return FIT_GRADES.find(g => percent >= g.min) || FIT_GRADES[FIT_GRADES.length - 1];
}

/* 면접 점수 합계 (4항목 모두 입력되어야 확정) */
function sumInterview(interview) {
    const iv = interview || {};
    const values = INTERVIEW_ITEMS.map(item => iv[item.key]);
    const done = values.every(v => v !== null && v !== undefined && v !== '');
    const total = values.reduce((acc, v) => acc + (Number(v) || 0), 0);
    return { done, total, values };
}

/**
 * 적합도 종합 산출
 * - 서류 40점: 지원 데이터로 자동 산출
 * - 면접 60점: 관리자 입력
 * - 면접 미입력 시 서류 40점 만점 환산 %를 "잠정" 값으로 사용
 * - 수강 4회차 이상은 점수와 무관하게 부적합으로 확정
 */
function calcFit(app) {
    const course = getCourse(app.courseId);

    const detail = {
        education:   scoreEducation(app.education),
        major:       scoreMajor(app.major, course),
        career:      scoreCareer(app.careers, course),
        enrollCount: scoreEnrollCount(app.enrollCount)
    };

    const docTotal = detail.education.score + detail.major.score
                   + detail.career.score + detail.enrollCount.score;

    const interview = sumInterview(app.interview);
    const disqualified = !!detail.enrollCount.disqualify;

    const totalScore = interview.done ? docTotal + interview.total : null;
    const percent = interview.done
        ? totalScore
        : Math.round(docTotal / 40 * 100);

    const grade = disqualified ? FIT_GRADES.find(g => g.key === 'unfit') : gradeOf(percent);

    return {
        course,
        detail,
        docTotal,
        docPercent: Math.round(docTotal / 40 * 100),
        interviewDone: interview.done,
        interviewTotal: interview.done ? interview.total : null,
        totalScore,
        percent,
        grade,
        disqualified,
        provisional: !interview.done
    };
}

/* ---------------------------------------------------------
   3. 신청 데이터 (샘플)
   --------------------------------------------------------- */

const APPLICATIONS = [
    {
        id: 'AP-2026-001',
        name: '김민아', gender: '여', birth: '1995-03-15',
        email: 'mina.kim@example.com', phone: '010-1234-5678',
        address: '서울특별시 강남구 테헤란로 123',
        photo: '/static/img/sample-pic-college-student.png',
        appliedAt: '2026-07-21',
        courseId: 'python',
        education: 'graduate_graduate',
        school: '서울대학교', major: '컴퓨터공학',
        careers: [
            { type: 'cert',   name: '정보처리기사',        jobCode: 'sw-dev' },
            { type: 'career', name: 'SI 개발 보조 1년 2개월', jobCode: 'sw-dev' }
        ],
        enrollCount: 1,
        supportType: '1유형',
        motive: '프로그래밍에 흥미가 많아 지원하게 되었습니다. 백엔드 개발자로 취업하고 싶습니다.',
        interview: { will: 15, ability: 14, aptitude: 15, employment: 14 },
        status: 'pending', rejectReason: '', processedAt: ''
    },
    {
        id: 'AP-2026-002',
        name: '홍길동', gender: '남', birth: '1993-08-02',
        email: 'gildong.hong@example.com', phone: '010-2345-6789',
        address: '경기도 성남시 분당구 판교로 45',
        photo: '/static/img/uploaed-img.png',
        appliedAt: '2026-07-22',
        courseId: 'java',
        education: 'university_graduate',
        school: '한양대학교', major: '전자공학',
        careers: [
            { type: 'cert', name: '리눅스마스터 2급', jobCode: 'network-security' }
        ],
        enrollCount: 2,
        supportType: '2유형',
        motive: '기존 하드웨어 업무에서 소프트웨어 개발로 직무 전환을 준비하고 있습니다.',
        interview: { will: 12, ability: 13, aptitude: 11, employment: 12 },
        status: 'pending', rejectReason: '', processedAt: ''
    },
    {
        id: 'AP-2026-003',
        name: '이영희', gender: '여', birth: '2000-11-27',
        email: 'younghee.lee@example.com', phone: '010-3456-7890',
        address: '서울특별시 마포구 월드컵북로 77',
        photo: '/static/img/sample-pic-college-student.png',
        appliedAt: '2026-07-23',
        courseId: 'web',
        education: 'junior_college_graduate',
        school: '인하공업전문대학', major: '시각디자인',
        careers: [
            { type: 'career', name: '웹디자인 프리랜서 8개월', jobCode: 'web-design' },
            { type: 'cert',   name: 'GTQ 1급',                jobCode: 'web-design' }
        ],
        enrollCount: 1,
        supportType: '미참여',
        motive: '디자인만으로는 한계가 있어 퍼블리싱까지 가능한 인재가 되고 싶습니다.',
        interview: { will: null, ability: null, aptitude: null, employment: null },
        status: 'pending', rejectReason: '', processedAt: ''
    },
    {
        id: 'AP-2026-004',
        name: '박지성', gender: '남', birth: '1998-05-19',
        email: 'jisung.park@example.com', phone: '010-4567-8901',
        address: '인천광역시 남동구 예술로 12',
        photo: '/static/img/uploaed-img.png',
        appliedAt: '2026-07-23',
        courseId: 'python',
        education: 'highschool',
        school: '인천고등학교', major: '',
        careers: [],
        enrollCount: 4,
        supportType: '1유형',
        motive: '독학으로 공부하다 한계를 느껴 지원합니다.',
        interview: { will: null, ability: null, aptitude: null, employment: null },
        status: 'pending', rejectReason: '', processedAt: ''
    },
    {
        id: 'AP-2026-005',
        name: '최수진', gender: '여', birth: '1996-02-08',
        email: 'sujin.choi@example.com', phone: '010-5678-9012',
        address: '서울특별시 송파구 올림픽로 300',
        photo: '/static/img/sample-pic-college-student.png',
        appliedAt: '2026-07-24',
        courseId: 'data',
        education: 'graduate_enrolled',
        school: '연세대학교 대학원', major: '통계학',
        careers: [
            { type: 'career', name: '마케팅 데이터 분석 2년', jobCode: 'ai-data' },
            { type: 'cert',   name: 'ADsP',                  jobCode: 'ai-data' }
        ],
        enrollCount: 1,
        supportType: '미참여',
        motive: '통계 지식을 실무 데이터 분석 역량으로 확장하고자 합니다.',
        interview: { will: 14, ability: 15, aptitude: 14, employment: 13 },
        status: 'pending', rejectReason: '', processedAt: ''
    },
    {
        id: 'AP-2026-006',
        name: '정혜인', gender: '여', birth: '1999-09-30',
        email: 'hyein.jung@example.com', phone: '010-6789-0123',
        address: '부산광역시 해운대구 센텀중앙로 90',
        photo: '/static/img/sample-pic-college-student.png',
        appliedAt: '2026-07-25',
        courseId: 'java',
        education: 'university_enrolled',
        school: '부산대학교', major: '경영학',
        careers: [
            { type: 'career', name: '사무보조 1년', jobCode: 'office-biz' }
        ],
        enrollCount: 3,
        supportType: '2유형',
        motive: '비전공자이지만 개발 직군으로 전환하고 싶습니다.',
        interview: { will: 10, ability: 9, aptitude: 10, employment: 11 },
        status: 'pending', rejectReason: '', processedAt: ''
    },
    {
        id: 'AP-2026-007',
        name: '강동원', gender: '남', birth: '1997-12-11',
        email: 'dongwon.kang@example.com', phone: '010-7890-1234',
        address: '대전광역시 유성구 대학로 99',
        photo: '/static/img/uploaed-img.png',
        appliedAt: '2026-07-26',
        courseId: 'data',
        education: 'university_graduate',
        school: 'KAIST', major: '수학',
        careers: [
            { type: 'cert', name: 'SQLD', jobCode: 'ai-data' }
        ],
        enrollCount: 2,
        supportType: '미참여',
        motive: '데이터 엔지니어로 취업을 목표하고 있습니다.',
        interview: { will: 13, ability: 14, aptitude: 13, employment: 15 },
        status: 'approved', rejectReason: '', processedAt: '2026-07-27'
    },
    {
        id: 'AP-2026-008',
        name: '윤서준', gender: '남', birth: '2001-04-03',
        email: 'seojun.yoon@example.com', phone: '010-8901-2345',
        address: '광주광역시 서구 상무대로 55',
        photo: '/static/img/uploaed-img.png',
        appliedAt: '2026-07-26',
        courseId: 'web',
        education: 'highschool_dropout',
        school: '광주제일고등학교', major: '',
        careers: [],
        enrollCount: 5,
        supportType: '1유형',
        motive: '빠르게 취업하고 싶습니다.',
        interview: { will: 9, ability: 8, aptitude: 9, employment: 12 },
        status: 'rejected', rejectReason: '수강 횟수 초과 (3회차 초과)', processedAt: '2026-07-27'
    }
];

/* ---------------------------------------------------------
   4. 화면 렌더링
   --------------------------------------------------------- */

let selectedAppId = null;

function fmtCourse(app) {
    const course = getCourse(app.courseId);
    return course ? course.name : '-';
}

/* 목록 필터링 */
function getFilteredApplications() {
    const jobFilter    = document.getElementById('filterJob').value;
    const courseFilter = document.getElementById('filterCourse').value;
    const periodFilter = document.getElementById('filterPeriod').value;
    const gradeFilter  = document.getElementById('filterGrade').value;
    const keyword      = document.getElementById('approvalSearch').value.trim().toLowerCase();
    const sortBy       = document.getElementById('sortBy').value;

    const checkedStatus = Array.from(
        document.querySelectorAll('.status-checkboxes input[name="processStatus"]:checked')
    ).map(el => el.value);

    let rows = APPLICATIONS.map(app => ({ app, fit: calcFit(app) }));

    if (jobFilter) {
        rows = rows.filter(r => r.fit.course && r.fit.course.jobCode === jobFilter);
    }
    if (courseFilter) {
        rows = rows.filter(r => r.app.courseId === courseFilter);
    }
    if (gradeFilter) {
        rows = rows.filter(r => r.fit.grade.key === gradeFilter);
    }
    if (checkedStatus.length) {
        rows = rows.filter(r => checkedStatus.includes(r.app.status));
    }
    if (periodFilter) {
        const days = { week: 7, month: 30, '3months': 90 }[periodFilter];
        if (days) {
            // 샘플 데이터 기준일(오늘)을 목록 내 최신 신청일로 간주
            const latest = APPLICATIONS
                .map(a => a.appliedAt)
                .sort()
                .slice(-1)[0];
            const base = new Date(latest);
            rows = rows.filter(r => {
                const diff = (base - new Date(r.app.appliedAt)) / 86400000;
                return diff <= days;
            });
        }
    }
    if (keyword) {
        rows = rows.filter(r =>
            r.app.name.toLowerCase().includes(keyword) ||
            r.app.phone.includes(keyword) ||
            fmtCourse(r.app).toLowerCase().includes(keyword)
        );
    }

    if (sortBy === 'fit') {
        rows.sort((a, b) => b.fit.percent - a.fit.percent);
    } else if (sortBy === 'applied') {
        rows.sort((a, b) => b.app.appliedAt.localeCompare(a.app.appliedAt));
    } else if (sortBy === 'name') {
        rows.sort((a, b) => a.app.name.localeCompare(b.app.name, 'ko'));
    }

    return rows;
}

/* 목록 렌더링 */
function renderApprovalList() {
    const tbody = document.querySelector('.approval-table tbody');
    if (!tbody) return;

    const rows = getFilteredApplications();
    tbody.innerHTML = '';

    document.getElementById('listCount').textContent = rows.length;

    if (!rows.length) {
        tbody.innerHTML = `<tr class="empty-row"><td colspan="9">조건에 맞는 신청 내역이 없습니다.</td></tr>`;
        updateBulkButtons();
        return;
    }

    rows.forEach(({ app, fit }) => {
        const st = PROCESS_STATUS[app.status];
        const tr = document.createElement('tr');
        tr.dataset.id = app.id;
        if (app.status !== 'pending') tr.classList.add('row-done');
        if (app.id === selectedAppId) tr.classList.add('selected');
        tr.onclick = () => selectApplication(app.id);

        tr.innerHTML = `
            <td class="col-check">
                <input type="checkbox" class="row-check" value="${app.id}"
                       onclick="event.stopPropagation()" onchange="updateBulkButtons()"
                       ${app.status !== 'pending' ? 'disabled' : ''}>
            </td>
            <td>${app.name}</td>
            <td class="col-course">${fmtCourse(app)}</td>
            <td>${app.appliedAt}</td>
            <td>${fit.docTotal} / 40</td>
            <td>${fit.interviewDone ? fit.interviewTotal + ' / 60' : '<span style="color:#acacac;">미평가</span>'}</td>
            <td>
                <span class="fit-percent fit-${fit.grade.key}-text">${fit.percent}%</span>
                ${fit.provisional ? '<span class="fit-provisional">잠정</span>' : ''}
            </td>
            <td><span class="fit-badge ${fit.grade.cls}">${fit.grade.label}</span></td>
            <td><span class="status-badge ${st.cls}">${st.label}</span></td>
        `;
        tbody.appendChild(tr);
    });

    updateBulkButtons();
}

/* 상세 렌더링 */
function selectApplication(id) {
    selectedAppId = id;
    document.querySelectorAll('.approval-table tbody tr').forEach(tr => {
        tr.classList.toggle('selected', tr.dataset.id === id);
    });
    renderApprovalDetail();
}

function renderApprovalDetail() {
    const box = document.getElementById('approvalDetailBody');
    if (!box) return;

    const app = APPLICATIONS.find(a => a.id === selectedAppId);
    if (!app) {
        box.innerHTML = `
            <div class="detail-empty">
                <img src="/static/icons/info.svg" alt="info" style="width:32px; opacity:.4;">
                <span>왼쪽 목록에서 신청 건을 선택하면<br>적합도 분석 결과가 표시됩니다.</span>
            </div>`;
        return;
    }

    const fit = calcFit(app);
    const st = PROCESS_STATUS[app.status];
    const d = fit.detail;

    const docRows = [
        { name: '학력',        alloc: 10, r: d.education,   rule: '석사이상 10 / 초대졸이상 9 / 고졸이하 8' },
        { name: '전공',        alloc: 10, r: d.major,       rule: '동일 10 / 관련 9 / 다른 8' },
        { name: '경력 및 자격증', alloc: 10, r: d.career,      rule: '동일 10 / 관련 9 / 다른 8' },
        { name: '수강횟수',     alloc: 10, r: d.enrollCount, rule: '1회차 10 / 2회차 9 / 3회차 8 / 4회차 이상 0' }
    ].map(row => `
        <tr>
            <td class="col-item">${row.name}</td>
            <td class="col-alloc">${row.alloc}</td>
            <td class="col-basis">
                <span class="basis-tag ${row.r.warn ? 'tag-warn' : ''}">${row.r.level}</span>${row.r.basis}
            </td>
            <td class="col-score ${row.r.score === 0 ? 'is-zero' : ''}">${row.r.score}</td>
        </tr>
    `).join('');

    const interviewRows = INTERVIEW_ITEMS.map(item => {
        const value = app.interview ? app.interview[item.key] : null;
        const options = [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5]
            .map(v => {
                const tier = v >= 13 ? '상' : (v >= 10 ? '중' : '하');
                return `<option value="${v}" ${String(value) === String(v) ? 'selected' : ''}>${v}점 (${tier})</option>`;
            }).join('');
        return `
            <tr>
                <td class="col-item">${item.name}<br><span style="font-weight:400; color:#acacac; font-size:12px;">${item.desc}</span></td>
                <td class="col-alloc">15</td>
                <td>
                    <select class="interview-select" data-key="${item.key}" onchange="changeInterviewScore('${item.key}', this.value)">
                        <option value="" ${value === null || value === undefined ? 'selected' : ''}>미평가</option>
                        ${options}
                    </select>
                </td>
                <td class="col-score">${value === null || value === undefined ? '-' : value}</td>
            </tr>`;
    }).join('');

    const noteHtml = fit.disqualified
        ? `<div class="fit-summary-note"><strong style="color:#c62828;">선발 제외 대상</strong> · 수강 4회차 이상 신청 건으로, 총점과 무관하게 <strong>부적합</strong>으로 확정됩니다.</div>`
        : (fit.provisional
            ? `<div class="fit-summary-note">면접 점수가 입력되지 않아 <strong>서류전형 40점 기준 잠정 적합도</strong>입니다. 면접 4개 항목을 모두 입력하면 100점 기준으로 재산출됩니다.</div>`
            : `<div class="fit-summary-note">서류 ${fit.docTotal}점 + 면접 ${fit.interviewTotal}점 = <strong>총 ${fit.totalScore}점 / 100점</strong> 기준 확정 적합도입니다.</div>`);

    const processedHtml = app.status === 'pending' ? '' : `
        <div class="process-result-box">
            <span class="result-label">처리 결과</span>
            <span class="status-badge ${st.cls}">${st.label}</span>
            <span style="margin-left:8px; color:#acacac;">${app.processedAt || ''}</span>
            ${app.rejectReason ? `<div style="margin-top:6px;"><span class="result-label">반려 사유</span>${app.rejectReason}</div>` : ''}
        </div>`;

    box.innerHTML = `
        <div class="fit-summary ${fit.grade.box}">
            <div class="fit-summary-score">
                <div class="num">${fit.percent}<span class="unit">%</span></div>
                <span class="fit-badge ${fit.grade.cls}">${fit.grade.label}</span>
                ${fit.provisional ? '<div class="fit-provisional" style="margin-top:4px;">면접 미평가 · 잠정</div>' : ''}
            </div>
            <div class="fit-summary-detail">
                <div class="fit-summary-row">
                    <span class="label">서류전형</span>
                    <span class="score-bar"><span class="score-bar-fill ${fit.grade.bar}" style="width:${fit.docTotal / 40 * 100}%"></span></span>
                    <span class="point">${fit.docTotal} / 40</span>
                </div>
                <div class="fit-summary-row">
                    <span class="label">면접전형</span>
                    <span class="score-bar"><span class="score-bar-fill ${fit.grade.bar}" style="width:${fit.interviewDone ? fit.interviewTotal / 60 * 100 : 0}%"></span></span>
                    <span class="point">${fit.interviewDone ? fit.interviewTotal + ' / 60' : '- / 60'}</span>
                </div>
                ${noteHtml}
            </div>
        </div>

        ${processedHtml}

        <div class="applicant-basic">
            <div class="applicant-photo">
                <img src="${app.photo}" alt="신청자 사진">
            </div>
            <div class="applicant-info">
                <div class="info-row">
                    <span class="label">신청자</span>
                    <span class="value">${app.name} (${app.gender}) · ${app.birth}</span>
                </div>
                <div class="info-row">
                    <span class="label">신청 과정</span>
                    <span class="value">${fit.course ? fit.course.name + ' (' + fit.course.period + ')' : '-'}</span>
                </div>
                <div class="info-row">
                    <span class="label">훈련직종</span>
                    <span class="value">${fit.course ? getJobName(fit.course.jobCode) : '-'}</span>
                </div>
                <div class="info-row">
                    <span class="label">연락처</span>
                    <span class="value">${app.phone} / ${app.email}</span>
                </div>
                <div class="info-row">
                    <span class="label">학력</span>
                    <span class="value">${app.school}${app.major ? ' · ' + app.major : ''}</span>
                </div>
                <div class="info-row">
                    <span class="label">국민취업지원</span>
                    <span class="value">${app.supportType}</span>
                </div>
                <div class="info-row">
                    <span class="label">신청일</span>
                    <span class="value">${app.appliedAt} · 신청번호 ${app.id}</span>
                </div>
            </div>
        </div>

        <div class="eval-block">
            <div class="eval-block-title">
                <h3>서류전형 (자동 산출)</h3>
                <span class="total">${fit.docTotal} / 40점</span>
            </div>
            <table class="eval-table">
                <thead>
                    <tr>
                        <th>세부내용</th>
                        <th>배정점수</th>
                        <th>판정 근거</th>
                        <th>획득</th>
                    </tr>
                </thead>
                <tbody>${docRows}</tbody>
                <tfoot>
                    <tr>
                        <td class="col-item">계</td>
                        <td class="col-alloc">40</td>
                        <td></td>
                        <td class="col-score">${fit.docTotal}</td>
                    </tr>
                </tfoot>
            </table>
        </div>

        <div class="eval-block">
            <div class="eval-block-title">
                <h3>면접전형 (관리자 입력)</h3>
                <span class="total">${fit.interviewDone ? fit.interviewTotal : '-'} / 60점</span>
            </div>
            <p class="interview-guide">항목별 배점 15점 · 상(15~13) / 중(12~10) / 하(9 이하)</p>
            <table class="eval-table">
                <thead>
                    <tr>
                        <th>세부내용</th>
                        <th>배점</th>
                        <th>평가</th>
                        <th>획득</th>
                    </tr>
                </thead>
                <tbody>${interviewRows}</tbody>
                <tfoot>
                    <tr>
                        <td class="col-item">계</td>
                        <td class="col-alloc">60</td>
                        <td></td>
                        <td class="col-score">${fit.interviewDone ? fit.interviewTotal : '-'}</td>
                    </tr>
                </tfoot>
            </table>
        </div>

        <div class="detail-row" style="margin-top:10px;">
            <span class="detail-label">지원 동기</span>
        </div>
        <div class="message-box">${app.motive}</div>

        <div class="approval-actions">
            <button class="btn btn-gray" onclick="resetProcess('${app.id}')" ${app.status === 'pending' ? 'disabled' : ''}>처리 취소</button>
            <button class="btn btn-hold" onclick="holdApplication('${app.id}')" ${app.status === 'hold' ? 'disabled' : ''}>보류</button>
            <button class="btn btn-reject" onclick="openRejectModal('${app.id}')" ${app.status === 'rejected' ? 'disabled' : ''}>반려</button>
            <button class="btn btn-approve" onclick="approveApplication('${app.id}')" ${app.status === 'approved' ? 'disabled' : ''}>승인</button>
        </div>
    `;
}

/* 면접 점수 입력 → 즉시 재산출 */
function changeInterviewScore(key, value) {
    const app = APPLICATIONS.find(a => a.id === selectedAppId);
    if (!app) return;
    if (!app.interview) app.interview = {};
    app.interview[key] = value === '' ? null : Number(value);
    renderApprovalDetail();
    renderApprovalList();
}

/* ---------------------------------------------------------
   5. 승인 처리
   --------------------------------------------------------- */

function todayStr() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function approveApplication(id) {
    const app = APPLICATIONS.find(a => a.id === id);
    if (!app) return;

    const fit = calcFit(app);
    if (fit.disqualified) {
        if (!confirm(`${app.name} 님은 ${app.enrollCount}회차 수강 신청으로 선발 제외 대상(부적합)입니다.\n그래도 승인하시겠습니까?`)) return;
    } else if (!fit.interviewDone) {
        if (!confirm(`${app.name} 님은 면접 점수가 입력되지 않았습니다.\n서류 기준 잠정 적합도(${fit.percent}%)로 승인하시겠습니까?`)) return;
    } else if (fit.grade.key === 'unfit' || fit.grade.key === 'low') {
        if (!confirm(`${app.name} 님의 적합도는 ${fit.percent}% (${fit.grade.label})입니다.\n그래도 승인하시겠습니까?`)) return;
    }

    app.status = 'approved';
    app.rejectReason = '';
    app.processedAt = todayStr();
    renderApprovalList();
    renderApprovalDetail();
    alert(`${app.name} 님의 ${fmtCourse(app)} 수강 신청이 승인되었습니다.`);
}

function holdApplication(id) {
    const app = APPLICATIONS.find(a => a.id === id);
    if (!app) return;
    app.status = 'hold';
    app.rejectReason = '';
    app.processedAt = todayStr();
    renderApprovalList();
    renderApprovalDetail();
    alert(`${app.name} 님의 신청을 보류 처리했습니다.`);
}

function resetProcess(id) {
    const app = APPLICATIONS.find(a => a.id === id);
    if (!app) return;
    if (!confirm(`${app.name} 님의 처리 결과를 취소하고 승인대기 상태로 되돌리시겠습니까?`)) return;
    app.status = 'pending';
    app.rejectReason = '';
    app.processedAt = '';
    renderApprovalList();
    renderApprovalDetail();
}

/* 반려 모달 */
let rejectTargetIds = [];

function openRejectModal(id) {
    rejectTargetIds = id ? [id] : getCheckedIds();
    if (!rejectTargetIds.length) {
        alert('반려할 신청 건을 선택해주세요.');
        return;
    }

    const names = rejectTargetIds
        .map(i => APPLICATIONS.find(a => a.id === i))
        .filter(Boolean)
        .map(a => `${a.name} (${fmtCourse(a)})`);

    document.getElementById('rejectTargetBox').innerHTML =
        `<strong>반려 대상 ${names.length}건</strong><br>${names.join('<br>')}`;

    document.getElementById('rejectReasonList').innerHTML = REJECT_REASONS.map((r, i) => `
        <label>
            <input type="radio" name="rejectReason" value="${r}" ${i === 0 ? 'checked' : ''}>
            <span>${r}</span>
        </label>
    `).join('') + `
        <label>
            <input type="radio" name="rejectReason" value="__custom__">
            <span>직접 입력</span>
        </label>`;

    document.getElementById('rejectCustomInput').value = '';
    document.getElementById('rejectModal').classList.add('show');
}

function closeRejectModal() {
    document.getElementById('rejectModal').classList.remove('show');
    rejectTargetIds = [];
}

function confirmReject() {
    const picked = document.querySelector('input[name="rejectReason"]:checked');
    if (!picked) {
        alert('반려 사유를 선택해주세요.');
        return;
    }
    let reason = picked.value;
    if (reason === '__custom__') {
        reason = document.getElementById('rejectCustomInput').value.trim();
        if (!reason) {
            alert('반려 사유를 입력해주세요.');
            return;
        }
    }

    rejectTargetIds.forEach(id => {
        const app = APPLICATIONS.find(a => a.id === id);
        if (!app) return;
        app.status = 'rejected';
        app.rejectReason = reason;
        app.processedAt = todayStr();
    });

    const count = rejectTargetIds.length;
    closeRejectModal();
    renderApprovalList();
    renderApprovalDetail();
    alert(`${count}건이 반려 처리되었습니다.`);
}

/* ---------------------------------------------------------
   6. 일괄 처리
   --------------------------------------------------------- */

function getCheckedIds() {
    return Array.from(document.querySelectorAll('.row-check:checked')).map(el => el.value);
}

function updateBulkButtons() {
    const count = getCheckedIds().length;
    const label = document.getElementById('checkedCount');
    if (label) label.textContent = count;

    const bulkApprove = document.getElementById('btnBulkApprove');
    const bulkReject = document.getElementById('btnBulkReject');
    if (bulkApprove) bulkApprove.disabled = count === 0;
    if (bulkReject) bulkReject.disabled = count === 0;

    const all = document.querySelectorAll('.row-check:not(:disabled)');
    const checkAll = document.getElementById('checkAll');
    if (checkAll) checkAll.checked = all.length > 0 && count === all.length;
}

function toggleCheckAll(el) {
    document.querySelectorAll('.row-check:not(:disabled)').forEach(cb => {
        cb.checked = el.checked;
    });
    updateBulkButtons();
}

function bulkApprove() {
    const ids = getCheckedIds();
    if (!ids.length) return;

    const risky = ids
        .map(id => APPLICATIONS.find(a => a.id === id))
        .filter(Boolean)
        .filter(a => {
            const fit = calcFit(a);
            return fit.disqualified || fit.grade.key === 'unfit' || fit.grade.key === 'low' || !fit.interviewDone;
        });

    let message = `선택한 ${ids.length}건을 승인하시겠습니까?`;
    if (risky.length) {
        message += `\n\n※ 다음 ${risky.length}건은 미적합/부적합 또는 면접 미평가 상태입니다.\n`
                 + risky.map(a => `- ${a.name} (${calcFit(a).percent}%, ${calcFit(a).grade.label})`).join('\n');
    }
    if (!confirm(message)) return;

    ids.forEach(id => {
        const app = APPLICATIONS.find(a => a.id === id);
        if (!app) return;
        app.status = 'approved';
        app.rejectReason = '';
        app.processedAt = todayStr();
    });

    renderApprovalList();
    renderApprovalDetail();
    alert(`${ids.length}건이 승인되었습니다.`);
}

function bulkReject() {
    openRejectModal(null);
}

/* ---------------------------------------------------------
   7. 초기화
   --------------------------------------------------------- */

document.addEventListener('DOMContentLoaded', function () {
    if (!document.querySelector('.approval-table')) return;

    // 과정 선택 옵션 채우기
    const courseSelect = document.getElementById('filterCourse');
    COURSES.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        courseSelect.appendChild(opt);
    });

    // 훈련직종 옵션 채우기
    const jobSelect = document.getElementById('filterJob');
    JOB_CATEGORIES.forEach(j => {
        const opt = document.createElement('option');
        opt.value = j.code;
        opt.textContent = j.name;
        jobSelect.appendChild(opt);
    });

    // 필터 이벤트
    ['filterJob', 'filterCourse', 'filterPeriod', 'filterGrade', 'sortBy'].forEach(id => {
        document.getElementById(id).addEventListener('change', renderApprovalList);
    });
    document.querySelectorAll('.status-checkboxes input[name="processStatus"]').forEach(cb => {
        cb.addEventListener('change', renderApprovalList);
    });
    document.getElementById('approvalSearch').addEventListener('keyup', function (e) {
        if (e.key === 'Enter') renderApprovalList();
    });

    // 반려 모달 - 직접 입력 활성화
    document.getElementById('rejectReasonList').addEventListener('change', function () {
        const picked = document.querySelector('input[name="rejectReason"]:checked');
        document.getElementById('rejectCustomInput').disabled = !picked || picked.value !== '__custom__';
    });
    document.getElementById('rejectModal').addEventListener('click', function (e) {
        if (e.target === this) closeRejectModal();
    });

    renderApprovalList();

    // 첫 번째 신청 건을 기본 선택해 분석 결과를 바로 표시
    const firstRow = document.querySelector('.approval-table tbody tr[data-id]');
    if (firstRow) {
        selectApplication(firstRow.dataset.id);
    } else {
        renderApprovalDetail();
    }
});
