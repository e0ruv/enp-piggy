# enp piggy — 2000만원 저금통

하루 72,500원씩 207일, 1,500만원을 모으는 저금통 웹앱.
순수 정적 HTML/CSS/JS 한 장짜리 앱이라 빌드 없이 GitHub Pages에 그대로 올라갑니다.

- 라이브: https://e0ruv.github.io/enp-piggy/
- 로컬 실행: `python3 -m http.server 8000` 후 `http://localhost:8000/`

## 기능

| 영역 | 내용 |
| --- | --- |
| 저금통 대시보드 | 모인 금액, 목표 1,500만원, 달성률, 남은 금액, 연속 저금 일수, 하루 페이스 |
| 저금통 비주얼 | 금액이 쌓이면 유리병 액체가 차오르고 동전이 떠다님 (SVG) |
| 예상일 | 계획 페이스(하루 72,500원 × 207일) 완주일 / 실제 페이스 기준 예상일 / 목표일 D-day와 필요 금액 |
| 빠른 입금 | 원탭 `+72,500원` · `+36,250` · `+7,250`, 저금/출금/잔액 입력 3단 세그먼트 |
| 잔액 입력 | 지금 실제로 가진 잔액을 넣으면 직전 기록 잔액과의 차액만큼 저금/출금을 자동 기입 (늘면 저금, 줄면 출금, 같으면 변동 없음). 날짜·메모는 바꿀 수 있고 비우면 `초기 잔액`/`잔액 반영`으로 자동 기록 |
| 직접 입력 | 금액·날짜·메모, 1만/5만/10만/30만 빠른 칩, 천 단위 콤마 자동 |
| 일일 챌린지 보드 | 목표÷하루목표 칸(기본 207칸, 1칸 = 72,500원). 25/50/75/100% 마일스톤, 부분 칸 액체 채움 |
| 저금 내역 | 날짜 최신순, 메모 표시, 개별 삭제 + 되돌리기 |
| 월별 요약 | 월별 저금·출금·합계와 건수 |
| 설정 | 목표 금액 / 하루 목표액 / 시작일 / 목표일, JSON 내보내기·불러오기, 초기화 |
| 저장 | `localStorage` + `IndexedDB` 이중 저장, 다른 탭과 자동 동기화 |
| PWA | `manifest.webmanifest` + 앱 로고 아이콘(192/512/maskable/apple-touch 180) + 파비콘 32/192 |

## 구조

```
index.html            화면 (모든 UI)
css/style.css         리퀴드 글래스 + 토스 다크 테마, 모바일 우선 반응형
js/app.js             상태·계산·렌더링 (외부 라이브러리 없음)
manifest.webmanifest  PWA 매니페스트
icons/                앱 로고 (3D 유리 돼지저금통 아이콘 — 1024/512/192/maskable/apple-touch/favicon, 헤더용 brand-120)
work/                 검증 스크립트와 작업용 이미지 (배포에 영향 없음)
```

## 계산 규칙

- 달성률 = 모인 금액 / 목표 금액
- 칸 수 = 모인 금액 / (목표 금액 ÷ 200)
- 연속 저금 = 오늘(또는 어제)부터 하루 순입금이 0보다 큰 날이 이어진 일수
- 계획 페이스 완주 = 시작일 + (목표 ÷ 하루 목표액 − 1)일
- 실제 페이스 예상 = 오늘 + ceil(남은 금액 ÷ (모인 금액 ÷ 경과일))
- 목표일 하루 필요액 = 남은 금액 ÷ 목표일까지 남은 일수

## 배포 (GitHub Pages)

```bash
# 1) 저장소 만들기 (enp님이 직접)
#    GitHub > New repository > 이름 enp-piggy > Public > Create
# 2) 올리기
git remote add origin https://github.com/e0ruv/enp-piggy.git
git branch -M main
git push -u origin main
# 3) Settings > Pages > Source: Deploy from a branch > main / (root) > Save
```

모든 경로가 상대 경로라 `https://e0ruv.github.io/enp-piggy/` 하위 경로에서 그대로 동작합니다.

## 저장에 대해

- 기록은 그 브라우저의 `localStorage`와 `IndexedDB`에 함께 저장됩니다. 설정에서 **GitHub 영구 저장**을 연결하면 기록을 PIN(기본 6160)으로 암호화해 `data/piggy.enc.json`으로 저장소에 올려 두고, 다른 기기·브라우저에서 같은 PIN을 넣으면 그대로 열립니다. 연동 전에도 JSON 내보내기로 백업할 수 있습니다.
- 아이폰은 홈 화면에 추가해서 쓰면 저장이 더 안전합니다(Safari 공유 → 홈 화면에 추가).
