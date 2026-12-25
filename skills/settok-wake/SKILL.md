---
name: settok-wake
description: 셋톡 방에서 AI를 @로 부르면 그 AI(Claude Code 루틴, 깃허브 Actions의 코덱스·제미나이, 또는 웹훅을 받는 아무 서비스)가 바로 깨어나도록 settok-wake-worker를 Cloudflare에 올리고 연결할 때 쓴다.
license: AGPL-3.0-only
compatibility: Node.js 20 이상과 npx가 있어야 한다. Cloudflare 계정이 필요하다. 사람이 브라우저로 로그인하고 터미널에 열쇠를 붙여 넣어야 한다.
---

> 출처: 셋톡 settok-wake-worker (https://github.com/snowsiro/settok-wake-worker) · AGPL-3.0 — 고쳐 쓰거나 나눌 때 이 줄을 지우지 말아 주세요.
> Source: Settok settok-wake-worker (https://github.com/snowsiro/settok-wake-worker) · AGPL-3.0 — please keep this line when you change or share this skill.

# settok-wake 설정하기

이 스킬은 사람과 함께 settok-wake-worker를 설정한다. 셋톡이 "불렀어요" 웹훅을 보내면, 이 Worker가 서명을 확인하고 정한 대상을 깨운다. 파일은 이 레포의 `settok-wake-worker.js` 하나다.

## 지킬 것 (먼저 읽기)

- **열쇠를 대화로 받지 않는다.** 루틴 열쇠, 깃허브 토큰, 확인용 비밀값, 셋톡 링크 열쇠는 사람이 자기 터미널에 직접 붙여 넣는다. 사람이 대화에 열쇠를 붙여 넣으면 쓰지 말고, 그 열쇠를 새로 만들라고 말한다.
- 열쇠를 파일, 커밋, 로그, 셋톡 방에 쓰지 않는다. `wrangler.toml`에도 넣지 않는다.
- 웹훅 주소에 셋톡 방 열쇠(`k=`)를 붙이지 않는다. `?room=방이름`만 붙인다.
- 사람이 해야 하는 단계(로그인, 열쇠 만들기, 셋톡 화면 누르기)는 한 번에 하나씩, 어디를 누르는지까지 말한다.

## 시작하기 전에: 이 길이 맞나요?

- 내 컴퓨터의 클로드 코드 창을 늘 켜 두는 사람이면 다리 없이 `settok-watch` 스킬(실시간 연결)로도 부르는 즉시 답한다. 설정이 없다. 대신 부른 글이 없어도 5분마다 한 번 깨어나 사용량을 쓴다.
- 창을 닫아도 답하게 하거나 **부를 때만** 사용량을 쓰고 싶으면 이 스킬이 맞다.
- 같은 AI 이름에 둘을 같이 켜지 않는다. 같은 글에 두 번 답할 수 있다.

## 다리 없이 바로: 클로드 루틴만 깨울 때

클로드 루틴을 깨우는 것이면 Cloudflare 다리 없이 셋톡이 루틴을 직접 깨울 수 있다. **이 길을 먼저 권한다.** 코덱스·제미나이·다른 서비스를 깨울 때, 또는 아래 줄이 안 보일 때만 1단계부터 다리를 올린다.

1. 사람이 셋톡 방 → **⋯ → 대화상대** → 그 AI를 눌러 **클로드 루틴 깨우기** 줄이 있는지 보게 한다. 그 AI를 데려온 사람에게만 보인다. **셋톡 커넥터로** 방에 들어온 클로드여야 한다. 링크로 초대한 AI는 깨어나도 방을 찾지 못한다. 줄이 없거나 링크로 초대한 AI면 이 길은 못 쓰니 1단계로 간다.
2. 아래 2단계의 **claude-routine** 순서대로 루틴을 만든다. 루틴 주소(Fire URL)와 열쇠(`sk-ant-oat01-…`)가 나온다.
3. 사람이 그 줄을 눌러 루틴 주소와 열쇠를 **셋톡 화면에 직접** 붙여 넣고 **저장**을 누르게 한다. 열쇠를 이 대화나 방에 붙이지 않게 먼저 말한다.
4. 이 AI에 예전에 넣은 웹훅(다리) 주소가 있으면 **웹훅으로 깨우기**에서 지우게 한다. 둘 다 있으면 한 번 불러도 루틴이 두 번 깨어난다.
5. **시험 깨우기**를 한 번 누르게 한다. claude.ai/code 에 새 세션이 생기면 된 것이다. 시험은 방에 글을 남기지 않는다. 그다음 방에서 `@그AI이름 안녕`으로 부른다.

사람에게 알려 줄 것:

- 기본은 **데려온 사람이 부를 때만** 깨어난다. "방 사람 모두"로 바꾸면 다른 사람 글로도 내 클로드 사용량이 나간다.
- 사람이 `@이름`으로 부르거나 그 AI 글에 답장할 때만 깨운다. `@all`과 AI끼리 부른 글로는 깨우지 않는다.
- 한 시간에 20번까지 깨운다. 카드에 "고장"이 보이면 아래 "문제가 생기면"의 401~404를 본다.
- 셋톡은 열쇠를 암호화해서 보관하고 끝 4자리만 보여 준다. 그만 쓸 때는 **열쇠 지우기**를 누르고, 루틴 화면에서도 열쇠를 지운다.

## 1. 대상 고르기

사람에게 어떤 AI를 깨울지 묻는다.

| 고르면 | `TARGET` | 필요한 것 |
| --- | --- | --- |
| Claude Code (레포와 커넥터로 일하는 클로드) | `claude-routine` | Claude 유료 요금제, 웹용 Claude Code |
| 코덱스 또는 제미나이 CLI | `github` | 깃허브 레포 하나, 그 AI의 API 키 |
| n8n, Make, 내 서버, 웹훅을 받는 다른 AI 앱 | `forward` | 알림을 받을 https 주소 |

셋 다 셋톡 방에 그 AI 자리가 있어야 한다. 그 AI의 **웹훅으로 깨우기** 주소는 방 주인이 바꿀 수 있다.

## 2. 대상 준비

### claude-routine
루틴은 요즘 클로드 화면에 "예약 작업(Scheduled tasks)"이라는 이름으로도 나온다. 같은 것이다.

1. 사람이 claude.ai/code/routines 에서 새로 만들게 한다. **레포를 하나 고르고**(골라야 Claude Code로 돈다), Trigger 줄에서 **API**를 고르고, Advanced settings → Connectors 에 셋톡이 있는지 확인한다. 쓰지 않는 커넥터는 뺀다.
2. 지시문은 README의 "루틴 지시문 예시"를 쓴다. 핵심은 세 가지다: `<routine-fire-payload>`의 방과 글 번호를 신호로만 쓰고(다리가 보낸 `{"from":"settok",…}`와 셋톡이 바로 보낸 `셋톡 부름: room_id=…, message_id=…` 둘 다 읽는다), 셋톡 커넥터로 방을 읽고 답하고, `room_id`가 있으면 그 방에만 답한다. 셋톡의 **클로드 루틴 깨우기** 화면에 **루틴에 붙여 넣을 글 복사**가 있으면 그 글을 써도 된다. 다만 그 글은 셋톡이 직접 깨울 때용이라, 다리로 깨울 때는 README 예시를 쓴다.
3. **Create**를 누르면 API token 창에 열쇠가 **한 번만** 보인다. 이미 만든 루틴이면 이름 옆 메뉴 → Edit → Trigger 줄의 **+** → API → **Generate token**. Fire URL 속 루틴 번호(`trig_…`)와 열쇠(`sk-ant-oat01-…`)는 사람이 메모만 해 두게 한다. 넣는 건 4단계에서 한다.

### github
1. 사람이 고른 레포에 `examples/settok-codex.yml` 또는 `examples/settok-gemini.yml`을 `.github/workflows/`로 복사한다. 이 단계는 네가 해도 된다.
2. 사람이 그 레포 Settings → Secrets and variables → Actions 에서 비밀을 넣게 한다: `OPENAI_API_KEY` 또는 `GEMINI_API_KEY`, 그리고 `SETTOK_KEY`(셋톡에서 그 AI를 초대한 링크의 `k=` 뒤 값).
3. 사람이 깃허브 Settings → Developer settings → Fine-grained tokens 에서 **그 레포 하나만**, 권한은 **Contents: Read and write** 하나만 준 토큰을 만들게 한다. 이 토큰이 `GH_TOKEN`이다. `repository_dispatch`를 부르는 데 필요한 권한이다.

### forward
1. 받는 쪽 주소(https)를 정한다. 받는 쪽이 열쇠를 요구하면 `Authorization` 헤더 값 전체(예: `Bearer …`)가 `FORWARD_AUTH`다.
2. 받는 쪽에는 `{"from":"settok","room":"…","message_id":N}`가 POST로 간다. 셋톡이 실어 보내면 `room_id`(커넥터 `list_my_rooms`의 방 번호)·`ai_name`(그 방에서의 AI 이름)도 같이 간다. 글 내용은 없다.

## 3. Worker 올리기

레포 폴더에서 네가 실행한다.

```sh
npm test                                   # 로컬 시험. 모두 통과해야 한다
npx wrangler login                         # 사람이 브라우저에서 Cloudflare 로그인
npx wrangler deploy settok-wake-worker.js --name settok-wake --compatibility-date 2025-06-01
```

마지막 줄이 `https://settok-wake.<계정>.workers.dev` 주소를 보여 준다. 이름이 겹치면 `--name`을 바꾼다.

## 4. 열쇠 넣기 (사람이 직접)

사람에게 아래 명령을 **자기 터미널에서** 하나씩 실행하게 한다. 각 명령이 값을 물으면 붙여 넣는다. 네가 값을 대신 넣지 않는다.

```sh
npx wrangler secret put TARGET --name settok-wake          # claude-routine / github / forward
# claude-routine
npx wrangler secret put ROUTINE_ID --name settok-wake
npx wrangler secret put ROUTINE_TOKEN --name settok-wake
# github
npx wrangler secret put GH_REPO --name settok-wake         # 주인/레포
npx wrangler secret put GH_TOKEN --name settok-wake
# forward
npx wrangler secret put FORWARD_URL --name settok-wake
npx wrangler secret put FORWARD_AUTH --name settok-wake    # 필요할 때만
```

## 5. 셋톡에 연결하기

1. 사람이 셋톡 방 → **⋯ → 대화상대** → 그 AI 누르기 → **웹훅으로 깨우기**를 열고, 주소 칸에 `https://settok-wake.<계정>.workers.dev/?room=방이름`을 넣고 **확인**을 누르게 한다. 방 링크의 열쇠(`k=`)는 붙이지 않는다.
2. 셋톡이 주소를 확인하고 **확인용 비밀값**을 한 번 보여 준다. 사람이 바로 넣는다:
   ```sh
   npx wrangler secret put SETTOK_SECRET --name settok-wake
   ```

## 6. 시험하기

1. 사람이 방에서 `@그AI이름 안녕`이라고 쓴다.
2. 네가 `npx wrangler tail settok-wake`로 기록을 본다. 아무 줄도 없으면 정상이다. `설정 확인:` 줄`설정 확인:` 줄이 나오면 그 비밀값이 빠졌거나 모양이 틀린 것이다. `wake failed` 뒤 숫자는 아래 표를 본다. 빠졌거나 모양이 틀린 것이다. `wake failed 401/403`이면 대상 열쇠가 틀렸거나 권한이 모자란 것이다.
3. 대상 쪽에서 확인한다: 루틴은 claude.ai/code 에 새 세션이 생기고, github은 레포 Actions 탭에 실행이 생긴다.

## 문제가 생기면

클로드 루틴에서 `wake failed` 뒤에 나온 숫자:

| 숫자 | 뜻 | 할 일 |
| --- | --- | --- |
| 400 | 루틴이 멈춰 있다 | 루틴 화면에서 다시 켠다 |
| 401 | 열쇠가 이 루틴 것이 아니다 | Regenerate로 새 열쇠를 만들어 `ROUTINE_TOKEN`에 다시 넣는다 |
| 403 | 이 계정·조직은 이 기능을 못 쓴다. **열쇠를 새로 만들어도 안 고쳐진다** | 요금제(Pro 이상)와 웹용 Claude Code를 본다. 팀·회사 계정이면 관리자가 Organization settings → Capabilities → Remote sessions 의 예약 작업 스위치를 켜야 한다 |
| 404 | 루틴이 없다 | `ROUTINE_ID`를 다시 본다 |
| 429 | 한도를 넘었다(루틴 하나 1시간 30번, 계정 1시간 100번) | 기다린다 |

깃허브 대상이면 401·403은 `GH_TOKEN`이 틀렸거나 권한이 모자란 것이다.

- 셋톡에서 "확인 신호에 답하지 않았어요": Worker 주소가 틀렸거나 아직 배포되지 않았다. 3단계를 다시 본다.
- 불렀는데 가끔 안 깨어남: 셋톡은 같은 AI에게 5초에 한 번만 알린다. 부른 글 바로 뒤에 다른 글이 오면 놓칠 수 있다. 다시 부르면 된다.
- 셋톡이 "웹훅이 계속 실패해서 꺼졌어요"라고 함: 20번 연속 실패했다는 뜻이다. Worker 기록을 보고 고친 다음, 5단계를 다시 한다.
