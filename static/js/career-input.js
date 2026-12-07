/* =========================================================
   훈련생 경력 및 자격증 입력
   - 여기서 선택한 "관련 직종"이 과정 승인 화면의 적합도
     (경력 및 자격증 10점) 자동 산출 기준으로 사용됩니다.
   ========================================================= */

/* 직종 분류 - approval.js의 JOB_CATEGORIES와 동일한 코드 체계 */
const CAREER_JOB_OPTIONS = [
    { code: 'sw-dev',           name: '소프트웨어 개발' },
    { code: 'ai-data',          name: 'AI/데이터' },
    { code: 'web-design',       name: '웹/퍼블리싱·디자인' },
    { code: 'network-security', name: '네트워크/보안' },
    { code: 'office-biz',       name: '사무/경영' },
    { code: 'etc',              name: '기타' }
];

/* 경력/자격증 행 추가 */
function addCareerRow(data) {
    const list = document.getElementById('careerList');
    if (!list) return;

    const item = data || { type: 'career', name: '', jobCode: '' };

    const jobOptions = CAREER_JOB_OPTIONS.map(j =>
        `<option value="${j.code}" ${item.jobCode === j.code ? 'selected' : ''}>${j.name}</option>`
    ).join('');

    const row = document.createElement('div');
    row.className = 'career-row';
    row.innerHTML = `
        <select class="career-type">
            <option value="career" ${item.type === 'career' ? 'selected' : ''}>경력</option>
            <option value="cert" ${item.type === 'cert' ? 'selected' : ''}>자격증</option>
        </select>
        <input type="text" class="career-name" placeholder="예) 정보처리기사 / SI 개발 1년 2개월" value="${item.name || ''}">
        <select class="career-job">
            <option value="">관련 직종 선택</option>
            ${jobOptions}
        </select>
        <button type="button" class="btn-career-del" onclick="removeCareerRow(this)" title="삭제">×</button>
    `;
    list.appendChild(row);
}

/* 경력/자격증 행 삭제 */
function removeCareerRow(btn) {
    const row = btn.closest('.career-row');
    if (row) row.remove();
}

/* 저장 시 사용할 입력값 수집 */
function getCareerData() {
    return Array.from(document.querySelectorAll('#careerList .career-row'))
        .map(row => ({
            type: row.querySelector('.career-type').value,
            name: row.querySelector('.career-name').value.trim(),
            jobCode: row.querySelector('.career-job').value
        }))
        .filter(item => item.name);
}

/* 초기 렌더링 - #careerList의 data-careers(JSON)를 읽어 기존 값 표시 */
document.addEventListener('DOMContentLoaded', function () {
    const list = document.getElementById('careerList');
    if (!list) return;

    let preset = [];
    try {
        preset = JSON.parse(list.dataset.careers || '[]');
    } catch (e) {
        preset = [];
    }

    if (preset.length) {
        preset.forEach(item => addCareerRow(item));
    } else {
        addCareerRow();
    }
});
