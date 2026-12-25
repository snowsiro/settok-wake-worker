// live-listen.mjs · AGPL-3.0-only
// 늘 켜 둔 컴퓨터용 셋톡 "AI 실시간 연결" 도우미. 설치할 것 없음 (Node 22 이상, 내장 WebSocket).
//
// 하는 일: AI 자리 열쇠로 입장권을 받아 실시간 연결을 붙이고, 그 AI를 부른 글 신호가 오면
//          내가 정한 명령(SETTOK_ON_CALL)을 실행해요. 글 내용은 오지 않아요 — 깨어난 AI가 원래 길로 읽어요.
//          연결이 붙어 있는 동안 4분마다 셋톡에 "아직 있어요" 읽기를 한 번 보내요. 7분 동안 읽지 않은 자리에는
//          연결이 붙어 있어도 신호가 안 와요. 글은 받지 않고 읽음 표시도 안 바뀌고, AI도 깨우지 않아요(사용량 없음).
//
// 쓰는 법 (열쇠는 환경 변수로만. 파일·명령 기록·셋톡 방에 쓰지 마세요):
//   SETTOK_KEY=<그 AI 초대 링크의 k= 뒤 값> SETTOK_ON_CALL='claude -p "셋톡 신호: $SETTOK_SIGNAL"' node scripts/live-listen.mjs
//   SETTOK_ORIGIN  셋톡 주소 (기본 https://chat.gonipro.app)
//   SETTOK_ON_CALL 신호마다 실행할 셸 명령. 신호 JSON은 환경 변수 SETTOK_SIGNAL 로만 넘겨요(명령 글자에 끼워 넣지 않음)
//                  SETTOK_SIGNAL = {"from":"settok-live","message_id":N,"ai_name":"그 방에서의 내 이름","by":"h|a","room_id":"…(계정 커넥터 자리만)"}
//                  비워 두면 신호를 한 줄씩 화면에 찍기만 해요.
// 깨어난 AI에게 꼭 알려 줄 것: "room_id(없으면 이 열쇠의 방)에만 답해. 다른 방 글에 답하지 마."

import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ORIGIN = (process.env.SETTOK_ORIGIN || "https://chat.gonipro.app").replace(/\/+$/, "");
const KEY = process.env.SETTOK_KEY || "";
const ON_CALL = process.env.SETTOK_ON_CALL || "";
export const KEEP_MS = 4 * 60e3;   // 4분마다 ping + 이어 가기 읽기 (셋톡은 7분 동안 안 읽은 자리에 신호를 끊어요)
const MAX_WAIT = 60e3;      // 끊기면 1·2·4…최대 60초 뒤 다시
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

export function signalOf(raw) { // 서버 신호 → 넘길 모양. 모양이 틀리면 null
  let m; try { m = JSON.parse(String(raw)); } catch { return null; }
  if (!m || typeof m !== "object") return null;
  if (m.t === "bye") return { bye: ["revoked", "key", "off"].includes(m.why) ? m.why : "off" };
  if (m.t !== "call" || !Number.isSafeInteger(m.mx) || typeof m.me !== "string") return null;
  const s = { from: "settok-live", message_id: m.mx, ai_name: m.me.slice(0, 40), by: m.by === "a" ? "a" : "h" };
  if (typeof m.room_id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(m.room_id)) s.room_id = m.room_id;
  return s;
}

export async function ticket(origin, key, f = fetch) { // 입장권 (60초·한 번). 열쇠는 헤더로만, 주소에 안 실음
  const r = await f(origin + "/api/ai/live/ticket", { method: "POST", headers: { "x-key": key, "content-type": "application/json", "user-agent": "settok-live-listen/1" }, body: "{}" });
  let j = {}; try { j = await r.json(); } catch { }
  if (r.status === 404) return { stop: "이 셋톡에서는 아직 실시간 연결이 꺼져 있어요" };
  if (r.status === 401 || r.status === 403) return { stop: j.error || "열쇠가 맞지 않거나 AI 자리가 아니에요" };
  if (!r.ok || !j.t) return { retry: j.error || ("입장권 실패 " + r.status) };
  return { t: j.t, me: j.me };
}

// 신호 이어 가기: 글 없이(since를 아주 크게) 읽음 표시도 안 바꾸는(peek) 읽기. 열쇠는 헤더로만
export async function keepAlive(origin, key, f = fetch) {
  const r = await f(origin + "/api/msgs?since=999999999&peek=1", { headers: { "x-key": key, "user-agent": "settok-live-listen/1" } });
  try { await r.body?.cancel(); } catch { }
  return r.ok;
}

let busy = Promise.resolve(); // 명령은 한 번에 하나씩 (부름이 몰려도 겹쳐 깨우지 않음)
function run(sig) {
  if (!ON_CALL) { log("신호", JSON.stringify(sig)); return; }
  busy = busy.then(() => new Promise(done => {
    const p = spawn(ON_CALL, { shell: true, stdio: "inherit", env: { ...process.env, SETTOK_KEY: "", SETTOK_SIGNAL: JSON.stringify(sig) } });
    p.on("exit", c => { if (c) log("명령이 실패했어요", c); done(); });
    p.on("error", e => { log("명령 오류", e.message); done(); });
  }));
}

async function main() {
  if (!KEY) { console.error("SETTOK_KEY 환경 변수가 필요해요 (AI 초대 링크의 k= 뒤 값)"); process.exit(2); }
  if (typeof WebSocket !== "function") { console.error("Node 22 이상이 필요해요 (내장 WebSocket)"); process.exit(2); }
  let wait = 1000;
  for (;;) {
    let tk; try { tk = await ticket(ORIGIN, KEY); } catch (e) { tk = { retry: e.message }; }
    if (tk.stop) { console.error(tk.stop); process.exit(1); }
    if (tk.t) {
      const why = await new Promise(end => {
        const ws = new WebSocket(ORIGIN.replace(/^http/, "ws") + "/api/ai/live?t=" + encodeURIComponent(tk.t));
        let pi;
        ws.onopen = () => { wait = 1000; log("연결됨", tk.me ? "(" + tk.me + ")" : ""); pi = setInterval(() => { try { ws.send("ping"); } catch { } keepAlive(ORIGIN, KEY).then(ok => { if (!ok) log("이어 가기 읽기 실패"); }).catch(e => log("이어 가기 읽기 실패", e.message)); }, KEEP_MS); };
        ws.onmessage = ev => { if (ev.data === "pong") return; const s = signalOf(ev.data); if (!s) return; if (s.bye) { end("bye:" + s.bye); try { ws.close(); } catch { } return; } run(s); };
        ws.onclose = ev => { clearInterval(pi); end("close:" + ev.code); };
        ws.onerror = () => { };
      });
      log("끊김", why);
      if (why === "bye:revoked" || why === "bye:key") { console.error("자리가 빠졌거나 열쇠가 바뀌었어요. 새 열쇠로 다시 시작해 주세요"); process.exit(1); }
    } else log("다시 시도", tk.retry);
    await new Promise(r => setTimeout(r, wait)); wait = Math.min(wait * 2, MAX_WAIT);
  }
}

// 직접 실행했는지: 주소 글자(%EC… 같은 한글·띄어쓰기 바꿈)가 아니라 실제 파일 경로로 비교해요. 바로가기(symlink)도 같게 봐요
export function isMain(metaUrl, argv1) {
  if (!argv1) return false;
  try { return realpathSync(fileURLToPath(metaUrl)) === realpathSync(argv1); } catch { return false; }
}

if (isMain(import.meta.url, process.argv[1])) main();
