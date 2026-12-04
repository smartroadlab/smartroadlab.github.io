# 전남대학교 스마트도로연구실 홈페이지

주소 : https://smartroadlab.github.io

GitHub Pages 로 운영하는 연구실 홈페이지입니다. 학교 서버가 아니라서 어디서든 브라우저로 고칠 수 있고, 고친 기록이 모두 남습니다.


## 내용 고치는 법

⚠ 소개·연구분야·소식·구성원·모집·연락처 글은 모두 content.txt 한 파일에 있습니다. 평소에는 이 파일만 고치면 됩니다. 메뉴 이름과 칸 제목처럼 거의 바뀌지 않는 글만 index.html 에 있습니다.

1. GitHub 에 로그인해 이 저장소(smartroadlab/smartroadlab.github.io)를 엽니다.
2. content.txt 를 누르고, 오른쪽 위 연필 단추(Edit this file)를 누릅니다.
3. 고친 뒤 오른쪽 위 Commit changes 를 누릅니다. 무엇을 고쳤는지 한 줄 적으면 좋습니다.
4. 1~2분 뒤 홈페이지에 반영됩니다. 안 바뀌어 보이면 새로고침(Ctrl+F5)합니다.

자주 하는 일

| 하고 싶은 일 | content.txt 에서 할 일 |
|---|---|
| 학회 발표·논문 게재 소식 추가 | [소식] 칸에 `- 2026.12 \| 학술대회 \| 대한교통학회 "제목" 발표` 한 줄 추가 |
| 졸업 | [구성원] 칸의 그 사람 줄을 [졸업생] 칸으로 옮기고, [소식] 에 `- 2027.02 \| 졸업 \| 홍길동 석사 졸업` 추가 |
| 신입 연구원 | [구성원] 칸에 `- 홍길동 \| 연구원 \| 건축토목공학과 석사과정 \|` 한 줄 추가 |
| 모집 내용 변경 | [모집] 칸의 줄을 고침 |
| 교수님 사진 넣기 | 사진을 assets/img 에 올리고(Add file → Upload files) [지도교수] 칸에 `사진 = assets/img/파일이름.jpg` |

쓰는 꼴

- `[칸 이름]` : 칸의 시작입니다. 대괄호 안 글자는 바꾸지 않습니다.
- `항목 = 값` : 한 줄짜리 항목입니다. = 왼쪽은 바꾸지 않습니다.
- `- 가 | 나 | 다` : 목록 한 줄입니다. 칸은 `|` 로 나눕니다.
- `#` 로 시작하는 줄은 설명이라 화면에 나오지 않습니다.
- 날짜는 2026.12 또는 2026.12.03 처럼 씁니다. 소식은 화면에서 날짜순으로 정렬되므로 줄 순서는 상관없습니다.
- 한 줄을 잘못 써도 그 줄만 빠지고 나머지는 그대로 나옵니다.


## 올리면 안 되는 것

⛔ 이 저장소는 공개입니다. 누구나 파일을 내려받을 수 있습니다.

- 연구실 명단 엑셀, IP·MAC 주소 문서, 각종 신청서(hwp), 개인 휴대전화 번호는 올리지 않습니다.
- 구성원 이메일은 본인이 공개에 동의한 경우만 씁니다.
- 옛 홈페이지 자료는 연구실 NAS(Z:\연구실\7.연구실 운영\(연구실) ip 및 홈페이지 관련)에 둡니다.


## 처음 올리기 (한 번만)

1. 각자 개인 GitHub 계정으로 로그인합니다(없으면 github.com 에서 무료로 만듭니다).
2. 오른쪽 위 + → New organization → Free 를 고르고, 조직 이름을 smartroadlab 으로 만듭니다.
3. 조직 안에서 New repository 를 누르고, 저장소 이름을 smartroadlab.github.io 로, 공개(Public)로 만듭니다.
4. 저장소에서 Add file → Upload files 를 누르고, 이 폴더의 파일과 assets 폴더를 통째로 끌어다 놓은 뒤 Commit changes 를 누릅니다.
5. 저장소 Settings → Pages 에서 Source 를 Deploy from a branch, Branch 를 main / (root) 로 두고 Save 합니다.
6. 1~2분 뒤 https://smartroadlab.github.io 가 열리는지 확인합니다.
7. 조직 People → Invite member 로 교수님 GitHub 계정을 초대하고 역할(Role)을 Owner 로 줍니다. 교수님은 초대 메일에서 수락만 누르시면 됩니다.

⚠ 조직 이름을 다르게 만들면 주소도 달라집니다. 그때는 저장소 이름을 「조직이름.github.io」로 맞추고 index.html 의 og:url·og:image 주소도 같이 고칩니다.


## 학교 주소로 열리게 하려면 (선택)

옛 주소 smartroadlab.jnu.ac.kr 로 이 홈페이지가 열리게 하려면 학교 정보화본부의 도움이 필요합니다.

1. 먼저 저장소 Settings → Pages → Custom domain 에 smartroadlab.jnu.ac.kr 을 넣고 Save 합니다.
2. 정보화본부에 「smartroadlab.jnu.ac.kr 의 CNAME 을 smartroadlab.github.io 로 바꿔 달라」고 요청합니다.
3. 연결되면 같은 화면의 Enforce HTTPS 를 켭니다(연결 직후에는 잠시 회색으로 눌리지 않습니다).
4. 조직 Settings → Pages → Add a domain 에서 도메인 인증을 하면 남이 이 주소를 가로채는 것을 막을 수 있습니다. 화면에 나오는 TXT 값을 정보화본부에 함께 넘깁니다.

학교가 외부 호스팅 연결을 허용하지 않으면 https://smartroadlab.github.io 를 그대로 쓰고, 학과 홈페이지의 연구실 링크만 이 주소로 바꿔 달라고 요청합니다.


## 졸업·인계할 때

- 조직 소유자(Owner)는 늘 두 명 이상 둡니다. 교수님과 지금 관리하는 사람입니다.
- 졸업하기 전에 다음 관리자를 People → Invite member 로 Owner 초대하고, 그 뒤 본인을 빼면 됩니다.
- 주소와 내용은 그대로 남습니다. 계정이 사람에게 묶여 있지 않아서입니다.


## 고치기 전에 미리 보기 (선택)

GitHub 에서 고치면 1~2분 뒤 홈페이지에서 바로 확인할 수 있으므로 보통은 필요 없습니다.
내 PC 에서 먼저 보고 싶으면 폴더의 미리보기.bat 을 더블클릭합니다(Python 필요).
index.html 을 더블클릭하면 브라우저 보안 때문에 내용이 비어 보입니다.


## 파일 구성

| 파일 | 하는 일 | 고칠 일 |
|---|---|---|
| content.txt | 소개·연구분야·소식·구성원·모집·연락처 글 | 자주 |
| assets/img/ | 그림(첫 화면 배경, 학교 문양, 지도, 링크 미리보기 그림) | 가끔 |
| index.html | 화면 뼈대, 메뉴 이름·칸 제목, 검색·링크 미리보기 문구 | 거의 없음 |
| assets/css/site.css | 색·글꼴·배치 | 거의 없음 |
| assets/js/content.js | content.txt 읽개 | 없음 |
| assets/js/site.js | 읽은 내용을 화면에 그림 | 없음 |
| .nojekyll | GitHub 가 파일을 손대지 않고 그대로 내보내게 하는 표시 | 없음 |
| .gitattributes | 미리보기.bat 줄바꿈을 지키는 표시 | 없음 |
| 미리보기.bat | 내 PC 에서 미리 보기 | 없음 |

첫 화면 배경·지도 그림은 2021~2023년 옛 홈페이지(smartroadlab.jnu.ac.kr)에서 쓰던 것을 가볍게 다시 저장한 것입니다.
